"""Manually installed NAS agent. Only the local administrator can change this code."""
import argparse
import fcntl
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import runtime
from release import API, CHANNEL, is_current, request, verify
from runtime import ROOT, log, require

STATE = ROOT / "state.json"
TRUST = ROOT / "allowed_signers"


def save(state):
    tmp = STATE.with_suffix(".tmp")
    with tmp.open("w") as file:
        json.dump(state, file, sort_keys=True)
        file.flush()
        os.fsync(file.fileno())
    tmp.replace(STATE)
    directory = os.open(ROOT, os.O_DIRECTORY)
    try:
        os.fsync(directory)
    finally:
        os.close(directory)


def recover(state):
    # A crash while copying can leave the stopped originals intact.
    phase = state["pending"]
    if phase == "blocked":
        raise RuntimeError("reprise manuelle nécessaire")
    log("Restauration", state["active"]["image"])
    try:
        if phase == "copy" and not (ROOT / "data").exists():
            runtime.original_start()
            runtime.validate_pair(state["project"])
        else:
            state["initial"] = False
            runtime.activate(state, state["active"])
    except Exception:
        state["pending"] = "blocked"
        state["failed_phase"] = phase
        save(state)
        raise
    state["pending"] = None
    save(state)
    log("Restauration terminée")


def switch(state, candidate, serial):
    runtime.check_running(state)
    runtime.check_local(state, candidate)
    state["serial"] = serial
    state["pending"] = "copy" if state["initial"] else "switch"
    save(state)
    try:
        if state["initial"]:
            runtime.migrate()
            state["initial"] = False
            state["pending"] = "switch"
            save(state)
        runtime.activate(state, candidate)
    except Exception:
        log("Échec du changement")
        recover(state)
        raise
    state.update(active=candidate, previous=state["active"], pending=None)
    save(state)
    log("Version validée", candidate["image"])


def latest():
    records = request(API + "/deployments?environment=" + CHANNEL + "&per_page=1")
    return records[0] if records else None


def poll(state):
    if state["pending"]:
        recover(state)
        return
    record = latest()
    if not record:
        return
    claim = verify(record, TRUST)
    serial = [claim["run"], claim["attempt"]]
    if serial <= state["serial"] or claim["issued"] <= state["prepared"] or not is_current(claim):
        return
    log("Demande vérifiée", record["id"], claim["revision"])
    if request(API + "/git/ref/heads/main")["object"]["sha"] != claim["revision"]:
        log("Demande dépassée")
        return
    candidate = runtime.download(claim, record["id"])
    if (not is_current(claim) or request(API + "/git/ref/heads/main")["object"]["sha"] != claim["revision"]
            or (latest() or {}).get("id") != record["id"]):
        log("Demande expirée ou remplacée")
        return
    switch(state, candidate, serial)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["check", "prepare", "poll", "rollback", "recover", "status"])
    parser.add_argument("--project-dir", type=Path)
    args = parser.parse_args()
    require(sys.version_info >= (3, 9), "Python 3.9 minimum")
    require(os.geteuid() == 0, "droits locaux Docker requis")
    if args.action == "check":
        runtime.discover()
        return
    for path in [ROOT, ROOT / "agent.py", ROOT / "runtime.py", ROOT / "release.py",
                 ROOT / "compose.yaml", TRUST]:
        require(path.stat().st_uid == 0 and not path.stat().st_mode & 0o022 and not path.is_symlink(),
                "propriétaire ou droits non sûrs")
    with (ROOT / "agent.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.action == "prepare":
            require(not STATE.exists(), "installation déjà préparée")
            state = runtime.discover()
            require(args.project_dir and args.project_dir.resolve() == Path(state["source"]),
                    "dossier du projet à confirmer")
            require(TRUST.read_text().startswith("portfolio ssh-ed25519 ") and
                    len(TRUST.read_text().splitlines()) == 1, "clé publique incorrecte")
            runtime.prepare(state)
            # Ignore all releases submitted before local approval.
            state["prepared"] = int(time.time())
            save(state)
            log("Images initiales conservées. Aucun service redémarré.")
            return
        state = json.loads(STATE.read_text())
        if args.action == "status":
            for key in ["active", "previous", "pending", "serial", "initial"]:
                log(key, state[key])
        elif args.action == "poll":
            poll(state)
        elif args.action == "recover":
            require(state["pending"], "aucune reprise nécessaire")
            if state["pending"] == "blocked":
                state["pending"] = state.pop("failed_phase")
            recover(state)
        else:
            require(state["previous"] and not state["pending"], "retour indisponible")
            switch(state, state["previous"], state["serial"])


if __name__ == "__main__":
    os.umask(0o077)
    try:
        main()
    except Exception as exc:
        # Never echo HTTP responses, commands, environment variables or container logs.
        details = str(exc) if isinstance(exc, RuntimeError) else ""
        if isinstance(exc, subprocess.CalledProcessError):
            details = "commande locale, code " + str(exc.returncode)
        log("Échec", type(exc).__name__, details, getattr(exc, "code", ""))
        sys.exit(1)
