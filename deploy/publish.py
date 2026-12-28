"""Runs exclusively on the GitHub-hosted production job."""
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from release import API, CHANNEL, NAMESPACE, SITE, canonical, public_check, request


def api(path, body=None):
    return request(API + path, body, os.environ["GH_TOKEN"])


def sign(claim, key):
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / "signer"
        file.write_text(key.strip() + "\n", encoding="ascii")
        file.chmod(0o600)
        result = subprocess.run(["ssh-keygen", "-Y", "sign", "-n", NAMESPACE, "-f", str(file)],
                                input=canonical(claim), capture_output=True, check=True, timeout=10)
        return result.stdout.decode("ascii")


def publish():
    if os.environ["GITHUB_EVENT_NAME"] != "push" or os.environ["GITHUB_REF"] != "refs/heads/main":
        raise ValueError("event")
    claim = dict(revision=os.environ["GITHUB_SHA"], digest=os.environ["DIGEST"],
                 run=int(os.environ["GITHUB_RUN_ID"]), attempt=int(os.environ["GITHUB_RUN_ATTEMPT"]),
                 issued=int(time.time()))
    if api("/git/ref/heads/main")["object"]["sha"] != claim["revision"]:
        raise ValueError("outdated")
    payload = {"claim": claim, "signature": sign(claim, os.environ.pop("SIGNER"))}
    item = api("/deployments", dict(
        ref=claim["revision"], environment=CHANNEL, production_environment=True, auto_merge=False,
        required_contexts=[], payload=json.dumps(payload), description="Portfolio ARM64"))
    deployment = int(item["id"])
    print("Demande signée", deployment, claim["revision"], claim["digest"], flush=True)
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="ascii") as output:
        print("deployment=" + str(deployment), file=output)


def monitor():
    deployment = int(os.environ["DEPLOYMENT"])
    path = "/deployments/%d/statuses" % deployment

    def status(state):
        api(path, dict(state=state, environment_url=SITE, log_url=(
            "https://github.com/dam824/Portfolio/actions/runs/" + os.environ["GITHUB_RUN_ID"])))

    status("in_progress")
    deadline = time.monotonic() + 900
    good = 0
    while time.monotonic() < deadline:
        try:
            public_check(os.environ["GITHUB_SHA"], deployment)
            good += 1
        except Exception as error:
            print("En attente du site", type(error).__name__, flush=True)
            good = 0
        if good >= 3:
            status("success")
            print("Accueil, CV et version publique confirmés.")
            return
        time.sleep(20)
    status("failure")
    raise TimeoutError("public check")


if __name__ == "__main__":
    try:
        {"publish": publish, "monitor": monitor}[sys.argv[1]]()
    except Exception as exc:
        print("Échec du déploiement GitHub", type(exc).__name__, getattr(exc, "code", ""))
        sys.exit(1)
