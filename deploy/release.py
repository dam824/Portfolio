"""Signed release format and fixed, outbound-only endpoints. Python 3.9+."""
import json
import re
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path

API = "https://api.github.com/repos/dam824/Portfolio"
SITE = "https://damiendagory.fr"
IMAGE = "ghcr.io/dam824/portfolio"
CHANNEL = "portfolio-nas"
NAMESPACE = "portfolio-release"
MAX_AGE = 600


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, data=None, token=None, page=False):
    headers = {"User-Agent": "portfolio-deploy", "Cache-Control": "no-cache"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if data is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(data).encode()
    opener = urllib.request.build_opener(NoRedirect)
    with opener.open(urllib.request.Request(url, data, headers), timeout=8) as response:
        if page:
            if response.status != 200 or response.headers.get_content_type() != "text/html" or not response.read(64):
                raise ValueError("page")
            return
        return json.loads(response.read(256 * 1024))


def public_check(revision, deployment):
    query = "?check=" + str(time.time_ns())
    if revision:
        version = request(SITE + "/api/version" + query)
        if version != {"revision": revision, "deployment": str(deployment)}:
            raise ValueError("version")
    request(SITE + "/" + query, page=True)
    if revision:
        request(SITE + "/cv" + query, page=True)


def canonical(claim):
    if set(claim) != {"revision", "digest", "run", "attempt", "issued"}:
        raise ValueError("fields")
    if not re.fullmatch(r"[a-f0-9]{40}", claim["revision"]):
        raise ValueError("revision")
    if not re.fullmatch(r"sha256:[a-f0-9]{64}", claim["digest"]):
        raise ValueError("digest")
    for key in ("run", "attempt", "issued"):
        if type(claim[key]) is not int or not 0 < claim[key] < 10**20:
            raise ValueError(key)
    return b"dam824/portfolio:main:v1\n" + json.dumps(
        claim, sort_keys=True, separators=(",", ":")).encode("ascii")


def verify(record, allowed_signers):
    if record["environment"] != CHANNEL or type(record["id"]) is not int or not 0 < record["id"] < 10**20:
        raise ValueError("deployment")
    payload = record["payload"]
    if isinstance(payload, str):
        payload = json.loads(payload)
    claim = payload["claim"]
    signed = canonical(claim)
    if record["sha"] != claim["revision"] or len(payload["signature"]) > 1024:
        raise ValueError("payload")
    with tempfile.TemporaryDirectory() as tmp:
        sig = Path(tmp) / "signature"
        sig.write_bytes(payload["signature"].encode("ascii"))
        subprocess.run(["ssh-keygen", "-Y", "verify", "-I", "portfolio", "-n", NAMESPACE,
                        "-f", str(allowed_signers), "-s", str(sig)],
                       input=signed, capture_output=True, check=True, timeout=10)
    return claim


def is_current(claim, now=None):
    age = (time.time() if now is None else now) - claim["issued"]
    return -60 <= age <= MAX_AGE
