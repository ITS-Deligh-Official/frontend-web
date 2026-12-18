#!/usr/bin/env bash
# Reuse the accepted FR15 ARM64 runtime; never modify existing containers.
set -Eeuo pipefail
umask 077
test "$(hostname)" = instance-20261108-2104
d(){ sudo -n docker "$@"; }
old=deligh-campus-m2-fr15-candidate
name=deligh-campus-m2-fr19-candidate
net=deligh-campus-staging_campus_private
port=12753
test "$(d inspect -f '{{.State.Running}}' "$old")" = true
if d inspect "$name" >/dev/null 2>&1; then echo 'Candidate exists; refusing replacement'; exit 1; fi
test -z "$(ss -H -ltn "sport = :$port")"
image=$(d inspect -f '{{.Image}}' "$old")
test "$(d image inspect -f '{{.Architecture}}' "$image")" = arm64
# Copy through Docker to avoid inaccessible host ancestors and preserve original.
work=$(mktemp -d /var/tmp/campus-m2-runtime.XXXXXXXX)
chmod 755 "$work"
mkdir "$work/app"
d cp "$old:/app/." "$work/app/"
sudo -n chmod -R a+rX "$work/app"
sudo -n chmod 755 "$work/app"
sudo -n test -f "$work/app/server.js"
secret=$(openssl rand -hex 32)
created=
ok=0
cleanup(){
 if [ "$ok" = 0 ] && [ -n "$created" ]; then
   d inspect -f '{{json .State}}' "$created" || true
   d logs --tail 50 "$created" 2>&1 || true
   d rm -f "$created" >/dev/null || true
 fi
}
trap cleanup EXIT
# Verify actual access using the same user and security restrictions.
d run --rm --network none --user 1000:1000 --cap-drop ALL --security-opt no-new-privileges --mount "type=bind,source=$work/app,target=/app,readonly" -w /app "$image" node -e 'const fs=require("fs");fs.accessSync("/app/server.js",fs.constants.R_OK);require("sharp");console.log("PASS: entrypoint and ARM64 sharp")'
created=$(d run -d --name "$name" --network "$net" --user 1000:1000 --cap-drop ALL --security-opt no-new-privileges --memory 768m --cpus 1 --restart no --mount "type=bind,source=$work/app,target=/app,readonly" --tmpfs /tmp:rw,nosuid,size=64m -w /app -p "127.0.0.1:$port:3000" -e NODE_ENV=production -e HOSTNAME=0.0.0.0 -e PORT=3000 -e NODE_OPTIONS=--max-old-space-size=512 -e NEXT_TELEMETRY_DISABLED=1 -e BACKEND_API_URL=http://api:8080/api -e FRONTEND_ORIGIN=https://delighcampus.itsdeligh.com -e INTERNAL_FRONTEND_ORIGIN=http://127.0.0.1:3000 -e ROLE_COOKIE_SECRET="$secret" -e DELIGH_GOOGLE_LINK_ENABLED=false "$image" node /app/server.js)
unset secret
ready=0
for i in $(seq 1 30); do
 test "$(d inspect -f '{{.State.Running}}' "$created")" = true
 code=$(curl -s --max-time 3 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/login" || true)
 if [ "$code" = 200 ]; then ready=1; break; fi
 sleep 2
done
test "$ready" = 1
test "$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/auth/session")" = 401
d exec "$created" node -e 'fetch("http://api:8080/actuator/health",{signal:AbortSignal.timeout(10000)}).then(async r=>{if(!r.ok||(await r.json()).status!=="UP")process.exit(1);console.log("PASS: backend health")}).catch(()=>process.exit(1))'
ok=1
echo "PASS: candidate runtime at 127.0.0.1:$port"
echo "Authenticated acceptance and proxy cutover pending; no public deployment performed."
