#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
echo "Starting Google AI NetDoctor Local Studio on http://127.0.0.1:18900 ..."
if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "http://127.0.0.1:18900") &
elif command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "http://127.0.0.1:18900") &
fi
node "$DIR/server.js"
