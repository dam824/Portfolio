#!/usr/bin/env bash
# Only a newly created, anonymous volume and a randomly assigned loopback port.
set -euo pipefail
tag=${TEST_IMAGE:-portfolio:ci}
test "$(docker image inspect "$tag" --format '{{.Architecture}}')" = arm64
test "$(docker run --rm --entrypoint id "$tag" -u)" = 1001
export SMOKE_PASSWORD CV_ADMIN_PASSWORD_HASH SMOKE_PORT
SMOKE_PASSWORD=$(openssl rand -hex 32)
CV_ADMIN_PASSWORD_HASH=$(node --input-type=module -e "import {hashAdminPassword} from './lib/admin-password.mjs'; console.log(await hashAdminPassword(process.env.SMOKE_PASSWORD))")
id=$(docker run -d --read-only --user 1001:1001 --security-opt=no-new-privileges --cap-drop=ALL \
  --pids-limit 160 --memory 768m --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --tmpfs /app/.next/cache:uid=1001,gid=1001,size=128m -v /data/cv \
  -e CV_ADMIN_PASSWORD_HASH -e PORTFOLIO_DEPLOYMENT=1234 -p 127.0.0.1::3000 "$tag")
trap 'docker rm -fv "$id" >/dev/null' EXIT
ready() {
  for _ in {1..60}; do
    test "$(docker inspect -f '{{.State.Running}}' "$id")" = true
    if test "$(docker inspect -f '{{.State.Health.Status}}' "$id")" = healthy; then
      SMOKE_PORT=$(docker port "$id" 3000/tcp | cut -d: -f2)
      base=http://127.0.0.1:$SMOKE_PORT
      return
    fi
    sleep 2
  done
  exit 1
}
ready
for path in / /api/sitemap /robots.txt /contact.vcf /admin /cv /cv/pdf.worker.mjs /api/cv/fullstack; do
  test "$(curl -sS -o /dev/null -w '%{http_code}' "$base$path")" = 200
done
test "$(curl -fsS "$base/api/version")" = "{\"revision\":\"$GITHUB_SHA\",\"deployment\":\"1234\"}"
test "$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
  -d '{"email":"ci@example.com","subject":"ci","message":"ci"}' "$base/api/send")" = 500
node tests/smoke-admin.mjs
docker restart "$id" >/dev/null
ready
curl -fsS "$base/api/cv/wordpress" | cmp - public/CV/Damien.pdf
curl -fsS "$base/" | grep 'Portfolio CI 123' >/dev/null
echo "Données conservées après redémarrage."
