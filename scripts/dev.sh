#!/bin/zsh
# 체험단 매니저 실행: 로컬 서버(8787) + 웹앱(5173)
# 아이폰에서 쓰려면 다른 터미널에서 한 번: tailscale serve --bg 5173
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/local-server"
.venv/bin/uvicorn app.server:app --host 127.0.0.1 --port 8787 &
SERVER_PID=$!
trap "kill $SERVER_PID 2>/dev/null" EXIT
sleep 1
cd "$ROOT"
infisical run --env=dev --silent -- npx vite
