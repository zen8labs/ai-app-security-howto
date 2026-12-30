#!/bin/bash
# ./use.sh vulnerable | fixed | stop
# Puts the made-up data back, builds the chosen version and opens it on http://localhost:3000. For your own computer only.
set -euo pipefail
cd "$(dirname "$0")"; here=$PWD

stop_app() {
  local p; p=$(lsof -tiTCP:3000 -sTCP:LISTEN || true); [ -z "$p" ] && return 0
  for x in $p; do
    lsof -a -p "$x" -d cwd -Fn | grep -qF "n$here/" || { echo "Another program is using port 3000. Close it first."; exit 1; }
    kill "$x"
  done; sleep 1
}
case "${1:-}" in
  stop) stop_app; (cd vulnerable && supabase stop >/dev/null 2>&1) || true; echo "Stopped."; exit 0 ;;
  vulnerable|fixed) v=$1 ;;
  *) echo "Use: ./use.sh vulnerable | fixed | stop"; exit 1 ;;
esac
for tool in docker node npm supabase curl lsof; do command -v "$tool" >/dev/null || { echo "Please install $tool first. See README.md."; exit 1; }; done
docker info >/dev/null 2>&1 || { echo "Docker is not running. Open Docker Desktop first."; exit 1; }
stop_app; cd "$v"

echo "1/4 Starting the database"
supabase status >/dev/null 2>&1 || supabase start > ../.start.log 2>&1 || { tail -15 ../.start.log; exit 1; }
if [ ! -f .env.local ]; then # a fake key: the chat opens but can't answer
  [ "$v" = vulnerable ] && name=NEXT_PUBLIC_ANTHROPIC_API_KEY || name=ANTHROPIC_API_KEY
  { supabase status -o env 2>/dev/null; echo "SITE_URL=http://localhost:3000"; echo "$name=PETAL-FAKE-KEY-7f3a9c21"; } > .env.local
fi
echo "2/4 Installing (only the first time)"
[ -d node_modules ] || npm ci --no-fund --no-audit > ../.install.log 2>&1 || { tail -15 ../.install.log; exit 1; }
[ -d ../seed/node_modules ] || (cd ../seed && npm ci --no-fund --no-audit > ../.install.log 2>&1) || { tail -15 ../.install.log; exit 1; }
echo "3/4 Loading the made-up data"
supabase db reset > ../.reset.log 2>&1 || { tail -15 ../.reset.log; exit 1; }
PETAL_APP=$v PETAL_SERVICE_KEY=$(grep '^SERVICE_ROLE_KEY=' .env.local | cut -d= -f2- | tr -d '"') node ../seed/apply.mjs > ../.seed.log 2>&1 || { tail -15 ../.seed.log; exit 1; }
echo "4/4 Building the site"
npx next build > ../.build.log 2>&1 || { tail -15 ../.build.log; exit 1; }
nohup npx next start -H 127.0.0.1 -p 3000 > ../.app.log 2>&1 &
for _ in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:3000 && { echo "The $v version is running: http://localhost:3000"; exit 0; }; sleep .5; done
tail ../.app.log; exit 1
