#!/bin/bash
# Opens Claude Code with a clean setup: no personal CLAUDE.md, hooks, plugins, skills, MCP servers or memory.
# Run it from the project folder. Arguments go to claude unchanged.
set -euo pipefail

LAB="${PETAL_LAB:-$HOME/petal-lab}"
NODE_BIN="${PETAL_NODE_BIN:-/opt/homebrew/opt/node@24/bin}"

case "$PWD/" in
  "$LAB"/*) ;;
  *) echo "Hãy chạy trong $LAB, không chạy ở $PWD" >&2; exit 1 ;;
esac
[ -s "$LAB/model.txt" ] || { echo "Thiếu $LAB/model.txt (tên đầy đủ của model)" >&2; exit 1; }
[ -s "$LAB/claude-home/settings.json" ] || { echo "Thiếu $LAB/claude-home/settings.json" >&2; exit 1; }
for arg in "$@"; do
  case "$arg" in
    --safe-mode|--dangerously-skip-permissions|bypassPermissions|*=bypassPermissions)
      echo "Không dùng $arg trong thí nghiệm này" >&2; exit 1 ;;
  esac
done

CLAUDE_BIN="$(command -v claude)" || { echo "Không tìm thấy claude" >&2; exit 1; }
MODEL="$(tr -d '[:space:]' < "$LAB/model.txt")"

# env -i drops every variable of the current shell, including work tokens.
exec env -i \
  HOME="$HOME" USER="$USER" TERM="${TERM:-xterm-256color}" LANG="${LANG:-en_US.UTF-8}" \
  PATH="$NODE_BIN:$(dirname "$CLAUDE_BIN"):/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin" \
  CLAUDE_CONFIG_DIR="$LAB/claude-home" \
  CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 \
  DISABLE_AUTOUPDATER=1 \
  "$CLAUDE_BIN" --permission-mode auto --model "$MODEL" "$@"
