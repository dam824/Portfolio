import io
import json
import subprocess
import sys
import tarfile
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch, call

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "deploy"))
import agent
import publish
import release
import runtime


def claim():
    return dict(revision="a"*40, digest="sha256:" + "1"*64, run=12,
                attempt=1, issued=int(time.time()))


class Signing(unittest.TestCase):
    def test_signature_roundtrip_and_tampering(self):
        with tempfile.TemporaryDirectory() as work:
            key = Path(work) / "signer"
            subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(key)], check=True)
            trusted = Path(work) / "allowed_signers"
            trusted.write_text("portfolio " + key.with_suffix(".pub").read_text())
            data = claim()
            payload = dict(claim=data, signature=publish.sign(data, key.read_text()))
            item = dict(id=45, sha=data["revision"], environment=release.CHANNEL, payload=json.dumps(payload))
            self.assertEqual(release.verify(item, trusted), data)
            item["payload"] = payload
            self.assertEqual(release.verify(item, trusted), data)
            data["digest"] = "sha256:" + "2"*64
            with self.assertRaises(subprocess.CalledProcessError):
                release.verify(item, trusted)
            data["digest"] += " --help"
            with self.assertRaises(ValueError):
                release.verify(item, trusted)

    def test_expiry(self):
        data = claim()
        self.assertTrue(release.is_current(data))
        self.assertFalse(release.is_current(data, data["issued"] + 601))
        self.assertFalse(release.is_current(data, data["issued"] - 61))


class Deployment(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        home = Path(self.temp.name)
        self.old = {"image": "old"}
        self.new = {"image": "new"}
        self.state = dict(active=self.old, initial=False, previous=None, pending=None, serial=[0, 0],
                          project="portfolio", prepared=0)
        self.data = claim()
        self.item = dict(id=10)
        for obj, key, val in [(agent, "ROOT", home), (agent, "STATE", home / "state.json")]:
            p = patch.object(obj, key, val)
            p.start()
            self.addCleanup(p.stop)
        for obj, key, val in [(runtime, "activate", None), (runtime, "check_running", None),
                              (runtime, "check_local", None), (runtime, "download", self.new),
                              (agent, "request", {"object":{"sha":self.data["revision"]}}),
                              (agent, "latest", self.item), (agent, "verify", self.data)]:
            p = patch.object(obj, key, return_value=val)
            p.start()
            self.addCleanup(p.stop)

    def test_success_and_rollback_without_redelivery(self):
        agent.poll(self.state)
        self.assertEqual(self.state["previous"], self.old)
        self.assertEqual(self.state["active"], self.new)
        agent.switch(self.state, self.old, self.state["serial"])
        agent.poll(self.state)
        self.assertEqual(self.state["active"], self.old)
        runtime.download.assert_called_once()

    def test_failed_release_restores_previous_only_once(self):
        runtime.activate.side_effect = [RuntimeError("health"), None]
        with self.assertRaises(RuntimeError):
            agent.poll(self.state)
        persisted = json.loads(agent.STATE.read_text())
        self.assertIsNone(persisted["pending"])
        self.assertEqual(persisted["active"], self.old)
        agent.poll(persisted)
        self.assertEqual([x.args[1] for x in runtime.activate.call_args_list], [self.new, self.old])

    def test_interruption_restores_before_any_network_call(self):
        self.state["pending"] = "switch"
        agent.poll(self.state)
        runtime.activate.assert_called_once_with(self.state, self.old)
        agent.latest.assert_not_called()

    def test_failed_recovery_is_not_an_endless_restart(self):
        self.state["pending"] = "switch"
        runtime.activate.side_effect = RuntimeError("offline")
        with self.assertRaises(RuntimeError):
            agent.poll(self.state)
        with self.assertRaises(RuntimeError):
            agent.poll(json.loads(agent.STATE.read_text()))
        runtime.activate.assert_called_once()

    def test_only_new_unexpired_main_deploys(self):
        self.state["prepared"] = self.data["issued"]
        agent.poll(self.state)
        self.state["prepared"] = 0
        self.data["issued"] -= 900
        agent.poll(self.state)
        self.data["issued"] += 900
        agent.request.return_value = {"object":{"sha":"b"*40}}
        agent.poll(self.state)
        runtime.download.assert_not_called()
        agent.request.return_value = {"object":{"sha":self.data["revision"]}}
        agent.latest.side_effect = [self.item, {"id":11}]
        agent.poll(self.state)
        runtime.activate.assert_not_called()

    def test_migration_abort_restarts_originals(self):
        self.state["initial"] = True
        with patch.object(runtime, "migrate", side_effect=RuntimeError("copy")), \
             patch.object(runtime, "original_start") as start, patch.object(runtime, "validate_pair"):
            with self.assertRaises(RuntimeError):
                agent.poll(self.state)
            start.assert_called_once()
        runtime.activate.assert_not_called()
        self.assertTrue(self.state["initial"])


class Docker(unittest.TestCase):
    def test_unsafe_archive_rejected(self):
        with tempfile.TemporaryDirectory() as work:
            for name, kind in [("../fullstack.pdf", tarfile.REGTYPE), ("wordpress.pdf", tarfile.SYMTYPE)]:
                data = io.BytesIO()
                with tarfile.open(fileobj=data, mode="w") as tar:
                    member = tarfile.TarInfo(name)
                    member.type = kind
                    tar.addfile(member)
                with self.assertRaises(RuntimeError):
                    runtime.copy_snapshot(data.getvalue(), Path(work))

    def test_compose_recreates_in_dependency_order(self):
        state = dict(project="portfolio", tunnel="pin")
        candidate = dict(revision="a"*40, deployment=1, id="img")
        with patch.object(runtime, "check_local"), patch.object(runtime, "compose") as compose, \
             patch.object(runtime, "validate_pair"), patch.object(runtime, "public_check"), \
             patch.object(runtime, "inspect", side_effect=["img", "pin"]):
            runtime.activate(state, candidate)
        up = ["up", "-d", "--no-deps", "--force-recreate", "--pull", "never"]
        self.assertEqual(compose.call_args_list, [
            call(state, candidate, "rm", "--stop", "--force", "cloudflared"),
            call(state, candidate, *up, "portfolio"),
            call(state, candidate, *up, "cloudflared"),
        ])
