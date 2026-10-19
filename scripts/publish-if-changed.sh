#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
branch="${PAGES_BRANCH:-main}"
remote="${PAGES_REMOTE:-origin}"

cd "$repo_dir"

if [ ! -d .git ]; then
  printf 'Not a git repository: %s\n' "$repo_dir" >&2
  exit 1
fi

exec 9>"$repo_dir/.git/publish.lock"
if command -v flock >/dev/null 2>&1 && ! flock -n 9; then
  printf 'Another publish run is active; skipping.\n'
  exit 0
fi

python3 "$repo_dir/scripts/validate-content.py"

if [ -z "$(git status --porcelain)" ]; then
  printf 'No local changes; nothing to publish.\n'
  exit 0
fi

git add -A
git commit -m "${PAGES_COMMIT_MESSAGE:-chore: publish site $(date '+%F %H:%M')}"
git pull --rebase "$remote" "$branch"
git push "$remote" "HEAD:$branch"

printf 'Published %s to %s/%s.\n' "$(git rev-parse --short HEAD)" "$remote" "$branch"
