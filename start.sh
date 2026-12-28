#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

backend() {
  exec backend/.venv/bin/python backend/run.py
}

frontend() {
  cd frontend
  if [[ ! -f node_modules/vite/bin/vite.js ]]; then
    echo '前端依赖尚未安装，请使用 Node 20+ 在 frontend 目录执行 npm ci。' >&2
    exit 1
  fi
  exec node node_modules/vite/bin/vite.js --host "${FRONTEND_HOST:-127.0.0.1}" --port 5173
}

stop() {
  kill "$backend_pid" "$frontend_pid" 2>/dev/null || true
  wait "$backend_pid" "$frontend_pid" 2>/dev/null || true
}

case "${1:-all}" in
  backend) backend ;;
  frontend) frontend ;;
  all)
    backend & backend_pid=$!
    frontend & frontend_pid=$!
    trap stop EXIT
    trap 'exit 130' INT TERM
    while kill -0 "$backend_pid" 2>/dev/null && kill -0 "$frontend_pid" 2>/dev/null; do
      sleep 1
    done
    exit 1
    ;;
  *) echo '用法 ./start.sh [all|backend|frontend]' >&2; exit 2 ;;
esac
