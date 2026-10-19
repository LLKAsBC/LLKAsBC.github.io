#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
unit_dir="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"

if ! command -v systemctl >/dev/null 2>&1; then
  printf 'systemctl is not available on this system.\n' >&2
  exit 1
fi

install -Dm644 "$repo_dir/deploy/llkabc-pages-publish.service" "$unit_dir/llkabc-pages-publish.service"
install -Dm644 "$repo_dir/deploy/llkabc-pages-publish.timer" "$unit_dir/llkabc-pages-publish.timer"

systemctl --user daemon-reload
systemctl --user enable --now llkabc-pages-publish.timer

printf 'Auto-publish timer installed.\n'
printf 'Check status: systemctl --user status llkabc-pages-publish.timer\n'
printf 'Run now: systemctl --user start llkabc-pages-publish.service\n'
printf 'Logs: journalctl --user -u llkabc-pages-publish.service -n 80\n'
