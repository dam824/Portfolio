#!/bin/sh
# Local installation after review. Never starts a service or changes a container.
set -eu
umask 077
cd "$(dirname "$0")"
target=/opt/portfolio-cd
fail() { printf '%s\n' "$1" >&2; exit 1; }
[ "$(id -u)" = 0 ] || fail "Installation locale en administrateur requise."
[ "$#" = 2 ] || fail "Arguments attendus : dossier du projet existant et chemin absolu de la clé publique."
[ ! -e "$target" ] && [ ! -L "$target" ] || fail "Installation existante. Aucune modification."
[ -x /usr/bin/python3 ] && [ -S /var/run/docker.sock ] || fail "Python système ou Docker indisponible."
command -v ssh-keygen >/dev/null || fail "OpenSSH requis."
[ -f "$2" ] || fail "Clé publique absente."
grep -Eq '^ssh-ed25519 [A-Za-z0-9+/=]+( |$)' "$2" || fail "Clé publique Ed25519 attendue."
ssh-keygen -l -f "$2" >/dev/null
/usr/bin/python3 -EsB agent.py check
install -d -m 0700 "$target"
for file in agent.py release.py runtime.py compose.yaml portfolio-cd.service portfolio-cd.timer; do
  install -m 0600 "$file" "$target/$file"
done
awk 'NR == 1 {print "portfolio", $1, $2}' "$2" > "$target/allowed_signers"
/usr/bin/python3 -EsB "$target/agent.py" prepare --project-dir "$1"
printf '%s\n' "Prêt. Planification et déploiement toujours désactivés."
