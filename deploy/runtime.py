"""Fixed local Docker operations. Never run a command supplied by a release."""
import io
import ipaddress
import json
import os
import re
import shutil
import subprocess
import tarfile
import tempfile
import time
from pathlib import Path

from release import IMAGE, public_check

ROOT = Path(__file__).resolve().parent
APP = "portfolio"
TUNNEL = "portfolio-cloudflared"
BASE = "portfolio-local:initial"
PIN = "portfolio-local:tunnel"
ENV = {"PATH": "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin", "HOME": str(ROOT)}
ID = re.compile(r"sha256:[0-9a-f]{64}")


def log(*args):
    print(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), *args, flush=True)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def docker(*args, env=None, timeout=90):
    # No inherited DOCKER_HOST, COMPOSE_FILE or shell. Never echo Docker output.
    result = subprocess.run(["docker", "--host", "unix:///var/run/docker.sock", *args],
                            cwd=ROOT, env=env or ENV, check=True, capture_output=True, timeout=timeout)
    return result.stdout.decode().strip()


def inspect(name, expression, kind="container"):
    result = docker(kind, "inspect", "--format", "{{json " + expression + "}}", name)
    return json.loads(result)


def label(name, key):
    return inspect(name, '(index .Config.Labels "com.docker.compose.' + key + '")')


def validate_pair(project):
    names = docker("ps", "-a", "--filter", "label=com.docker.compose.project=" + project,
                   "--format", "{{.Names}}").splitlines()
    require(sorted(names) == [APP, TUNNEL], "services inattendus dans le projet")
    for name, service in [(APP, "portfolio"), (TUNNEL, "cloudflared")]:
        require(label(name, "service") == service and label(name, "project") == project,
                "service ou projet différent")
        require(inspect(name, ".State.Running"), "service arrêté")
        require(not inspect(name, ".HostConfig.Privileged"), "service privilégié")
    require(inspect(APP, ".State.Health.Status") == "healthy", "portfolio non sain")
    require(inspect(TUNNEL, ".HostConfig.NetworkMode") == "container:" + inspect(APP, ".Id"),
            "namespace réseau du tunnel différent")


def discover():
    project = label(APP, "project")
    require(re.fullmatch(r"[a-z0-9][a-z0-9_-]*", project), "nom de projet invalide")
    validate_pair(project)
    source = Path(label(APP, "project.working_dir"))
    require(source.is_absolute() and source.resolve() == source, "chemin du projet à vérifier")
    require(label(TUNNEL, "project.working_dir") == str(source), "dossiers différents")
    require(not inspect(APP, ".Mounts") and not inspect(TUNNEL, ".Mounts"),
            "montage existant détecté, migration manuelle requise")
    require(inspect(TUNNEL, ".Config.Cmd") == ["tunnel", "--no-autoupdate", "--protocol", "http2", "run"],
            "commande du tunnel différente")
    ports = inspect(APP, ".HostConfig.PortBindings")
    require(list(ports) == ["3000/tcp"] and len(ports["3000/tcp"]) == 1, "ports différents")
    port = ports["3000/tcp"][0]
    ip = ipaddress.IPv4Address(port["HostIp"])
    require(port["HostPort"] == "3000" and any(ip in ipaddress.ip_network(net)
            for net in ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]), "adresse non LAN")
    require(docker("compose", "version", "--short").lstrip("v").split(".")[0] in ("2", "5"),
            "Docker Compose v2 ou v5 requis")
    for file in ("app/.env.local", "cloudflare.env"):
        path = source / file
        require(path.is_file() and path.resolve() == path, "fichier local absent ou lien symbolique")
    app, tunnel = inspect(APP, ".Image"), inspect(TUNNEL, ".Image")
    require(ID.fullmatch(app) and ID.fullmatch(tunnel), "identifiant image")
    require(inspect(app, ".Architecture", "image") == "arm64", "architecture différente")
    require(inspect(APP, ".Config.Image").startswith(IMAGE + ":") and
            inspect(TUNNEL, ".Config.Image").startswith("cloudflare/cloudflared:"),
            "images d’origine différentes")
    log("Projet détecté localement", project, source, label(APP, "project.config_files"))
    log("Deux services actifs, tunnel HTTP/2, aucun volume, port LAN et ARM64 vérifiés.")
    return dict(project=project, source=str(source), ip=str(ip), tunnel=tunnel,
                active=dict(image=BASE, id=app, revision=None, deployment=0),
                serial=[0, 0], previous=None, pending=None, initial=True)


def compose(state, release, *args):
    env = dict(ENV, SOURCE_DIR=state["source"], LAN_IP=state["ip"], TUNNEL_IMAGE=PIN,
               APP_IMAGE=release["image"], DEPLOYMENT_ID=str(release["deployment"]))
    docker("compose", "--env-file", "/dev/null", "--project-name", state["project"],
           "-f", str(ROOT / "compose.yaml"), *args, env=env)


def prepare(state):
    for image, name in [(state["active"]["id"], BASE), (state["tunnel"], PIN)]:
        existing = docker("image", "ls", "--no-trunc", "--format", "{{.ID}}", name)
        require(not existing or existing == image, "alias local déjà utilisé")
        docker("tag", image, name)
    compose(state, state["active"], "config", "-q")
    require(not (ROOT / "data").exists(), "dossier data déjà présent")


def check_local(state, release):
    require(inspect(release["image"], ".Id", "image") == release["id"], "image locale modifiée")
    require(inspect(PIN, ".Id", "image") == state["tunnel"], "image du tunnel modifiée")
    compose(state, release, "config", "-q")


def check_running(state):
    validate_pair(state["project"])
    require(inspect(APP, ".Image") == state["active"]["id"] and
            inspect(TUNNEL, ".Image") == state["tunnel"], "image active inattendue")
    mounts = inspect(APP, ".Mounts")
    require(not inspect(TUNNEL, ".Mounts"), "montage inattendu sur le tunnel")
    if state["initial"]:
        require(not mounts, "nouveau montage à préserver")
    else:
        require([(v["Source"], v["Destination"]) for v in mounts if v["Type"] != "tmpfs"]
                == [(str(ROOT / "data"), "/data/cv")], "répertoire persistant différent")
    check_local(state, state["active"])


def download(claim, deployment):
    digest = claim["digest"]
    require(ID.fullmatch(digest), "digest incorrect")
    ref = IMAGE + "@" + digest
    log("Téléchargement", ref)
    docker("pull", "--platform", "linux/arm64", ref, timeout=240)
    require(inspect(ref, ".Os", "image") == "linux" and
            inspect(ref, ".Architecture", "image") == "arm64", "plateforme incorrecte")
    require(not inspect(ref, ".Config.Volumes", "image"), "volumes image interdits")
    revision = inspect(ref, '(index .Config.Labels "org.opencontainers.image.revision")', "image")
    require(revision == claim["revision"], "révision OCI incorrecte")
    return dict(image=ref, id=inspect(ref, ".Id", "image"), revision=revision, deployment=deployment)


def copy_snapshot(archive, target):
    # Only ordinary top-level files. Never unpack links, paths, devices or tar permissions.
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as tar:
        for member in tar:
            if member.isdir() and member.name in (".", "./", "cv"):
                continue
            name = member.name.removeprefix("./").removeprefix("cv/")
            require(member.isfile() and re.fullmatch(
                r"fullstack\.pdf|wordpress\.pdf|wording\.json|analytics\.sqlite(?:-shm|-wal|-journal)?", name)
                and 0 <= member.size <= 64 * 1024**2, "fichier inattendu dans /data/cv")
            with tar.extractfile(member) as src, (target / name).open("xb") as dst:
                shutil.copyfileobj(src, dst)
                dst.flush()
                os.fsync(dst.fileno())
                os.fchown(dst.fileno(), 1001, 1001)


def migrate():
    log("Première migration, arrêt et copie de /data/cv")
    docker("stop", TUNNEL)
    docker("stop", APP)
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        target = Path(temp) / "snapshot"
        target.mkdir(mode=0o700)
        proc = subprocess.Popen(["docker", "--host", "unix:///var/run/docker.sock", "cp",
                                 APP + ":/data/cv/.", "-"], env=ENV, stdout=subprocess.PIPE,
                                stderr=subprocess.DEVNULL)
        try:
            limit = 128 * 1024**2
            data = proc.stdout.read(limit + 1)
            require(len(data) <= limit and proc.wait(timeout=30) == 0, "copie des données impossible")
            copy_snapshot(data, target)
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
        os.chown(target, 1001, 1001)
        require(not (ROOT / "data").exists(), "dossier data déjà présent")
        target.rename(ROOT / "data")


def original_start():
    docker("start", APP)
    docker("start", TUNNEL)


def activate(state, release):
    check_local(state, release)
    log("Recréation", release["revision"] or "initial", release["deployment"])
    # Compose's shared network namespace follows a container ID, not its name.
    compose(state, release, "rm", "--stop", "--force", "cloudflared")
    for service in ("portfolio", "cloudflared"):
        compose(state, release, "up", "-d", "--no-deps", "--force-recreate", "--pull", "never", service)
    deadline = time.monotonic() + 150
    while True:
        try:
            validate_pair(state["project"])
            require(inspect(APP, ".Image") == release["id"] and
                    inspect(TUNNEL, ".Image") == state["tunnel"], "images inattendues")
            public_check(release["revision"], release["deployment"])
            log("Santé Docker, tunnel et HTTP public vérifiés")
            return
        except Exception as error:
            if time.monotonic() >= deadline:
                raise RuntimeError("contrôle Docker ou HTTP en échec") from error
            log("Attente Docker ou HTTP", type(error).__name__,
                str(error) if isinstance(error, RuntimeError) else getattr(error, "code", ""))
            time.sleep(6)
