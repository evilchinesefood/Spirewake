#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
port=${PORT:-4178}
url="http://127.0.0.1:$port"
if curl -fsS --max-time 1 "$url/health" 2>/dev/null | grep -q twin-spire-ctf; then
  open "$url/"
  exit 0
fi
if ! command -v node >/dev/null; then
  echo "Twin Spire CTF needs Node.js 22 or newer."
  read -r "?Press Return to close."
  exit 1
fi
node server.js "$@" &
game_pid=$!
trap 'kill "$game_pid" 2>/dev/null || true' EXIT INT TERM
for attempt in {1..50}; do
  if curl -fsS --max-time 1 "$url/health" 2>/dev/null | grep -q twin-spire-ctf; then
    open "$url/"
    echo "Keep this window open while playing. Press Control-C to stop the server."
    wait "$game_pid"
    exit 0
  fi
  kill -0 "$game_pid" 2>/dev/null || break
  sleep 0.1
done
echo "The server could not start on port $port."
read -r "?Press Return to close."
exit 1
