#!/bin/zsh
# 체험단 매니저 실행: 로컬 서버(8787) + 웹앱(5173)
# 아이폰에서 쓰려면 다른 터미널에서 한 번: tailscale serve --bg 5173
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
# 로컬 서버가 DB 비밀 키(SUPABASE_SECRET_KEY)를 받는다 (브라우저에는 전달되지 않음)
infisical run --env=dev --silent -- \
  "$ROOT/local-server/.venv/bin/python" -m uvicorn --app-dir "$ROOT/local-server" app.server:app --host 127.0.0.1 --port 8787 &
SERVER_PID=$!
trap "kill $SERVER_PID 2>/dev/null" EXIT
until [ -f "$HOME/.trial-automation/local-token" ] && curl -s http://127.0.0.1:8787/health >/dev/null; do sleep 0.5; done
infisical run --env=dev --silent -- npx vite
