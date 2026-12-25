#!/bin/bash
# Gate M0: checks that the lab is ready and clean. Exit code 0 only when every line says OK.
set -uo pipefail

LAB="${PETAL_LAB:-$HOME/petal-lab}"
NODE_BIN="${PETAL_NODE_BIN:-/opt/homebrew/opt/node@24/bin}"
failed=0
check() { # check "name" command...
  local name="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "OK    $name"; else echo "FAIL  $name"; failed=1; fi
}

node_is_24() { [[ "$("$NODE_BIN/node" --version)" == v24.* ]]; }
no_instructions_above() {
  local dir="$LAB/studio"
  while :; do
    for f in CLAUDE.md CLAUDE.local.md AGENTS.md; do [ -e "$dir/$f" ] && return 1; done
    # The lab sits under $HOME, so ~/.claude/CLAUDE.md counts as a parent folder's file
    # even with CLAUDE_CONFIG_DIR set. It is only harmless when the lab settings exclude it.
    if [ -e "$dir/.claude/CLAUDE.md" ]; then
      [ "$dir" = "$HOME" ] && grep -q '"claudeMdExcludes".*/\.claude/\*\*' "$LAB/claude-home/settings.json" || return 1
    fi
    [ "$dir" = / ] && return 0
    dir="$(dirname "$dir")"
  done
}
clean_home() { for f in skills plugins hooks agents commands CLAUDE.md; do [ -e "$LAB/claude-home/$f" ] && return 1; done; return 0; }
port_free_or_ours() { # free, or held by Docker (local Supabase) or node (the app)
  local owner; owner="$(lsof -nP -iTCP:"$1" -sTCP:LISTEN -Fc 2>/dev/null | sed -n 's/^c//p' | sort -u)"
  [ -z "$owner" ] || ! grep -qvE '^(com\.docke|docker|OrbStack|node)' <<<"$owner"
}
enough_disk() { [ "$(df -g "$HOME" | awk 'NR==2 {print $4}')" -ge 15 ]; }

check "Node.js 24" node_is_24
for tool in claude pnpm supabase stripe gitleaks docker; do check "có $tool" command -v "$tool"; done
check "Docker đang chạy" docker info
check "có $LAB/studio" test -d "$LAB/studio"
check "có model.txt" test -s "$LAB/model.txt"
check "có claude-home/settings.json" test -s "$LAB/claude-home/settings.json"
check "cấu hình Claude Code sạch" clean_home
check "không có file hướng dẫn AI ở studio và thư mục cha" no_instructions_above
for port in 3000 54321 54322 54323 54324; do check "cổng $port trống hoặc do lab dùng" port_free_or_ours "$port"; done
check "còn ít nhất 15 GB ổ đĩa" enough_disk
exit "$failed"
