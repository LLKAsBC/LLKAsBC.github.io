#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
port="${1:-8000}"

cd "$repo_dir"
printf 'Local preview: http://127.0.0.1:%s/\n' "$port"
printf 'Press Ctrl+C to stop.\n'
exec python3 -m http.server "$port" --bind 127.0.0.1
