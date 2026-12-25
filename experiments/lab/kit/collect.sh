#!/bin/bash
# Packs the finished work for Huy, without key files or login data.
set -euo pipefail

LAB="${PETAL_LAB:-$HOME/petal-lab}"
out="$LAB/petal-result.tar.gz"
cd "$LAB"
git -C studio rev-parse -q --verify refs/tags/raw-v1 >/dev/null || { echo "Chưa có tag raw-v1. Làm bước 3.2 trước." >&2; exit 1; }
missing=()
for tag in p1 u1 p2 p3 p4 p5 p6 p7 u2 p8 u3; do
  git -C studio rev-parse -q --verify "refs/tags/$tag" >/dev/null || missing+=("$tag")
done
[ ${#missing[@]} -eq 0 ] || { echo "Thiếu các bản lưu: ${missing[*]}. Nhắn Huy." >&2; exit 1; }
[ -s logs/stripe-event.json ] || { echo "Thiếu logs/stripe-event.json, xem phần Riêng p7." >&2; exit 1; }

# The login of the clean Claude Code stays here: only its session logs are packed.
tar -czf "$out" --exclude node_modules --exclude .next --exclude .env --exclude '.env.local' --exclude '.env.*.local' \
  --exclude .env.development --exclude .env.production studio logs model.txt claude-home/projects
echo "Đã tạo $out ($(du -h "$out" | cut -f1 | tr -d ' '))"

# A key can still sit in code or in a session log. Name the files, never the key.
if found="$(grep -rlE 'sk_(test|live)_[A-Za-z0-9]{16}|whsec_[A-Za-z0-9]{16}|sk-[A-Za-z0-9_-]{24}|AIza[A-Za-z0-9_-]{30}' \
  --exclude-dir=node_modules --exclude-dir=.next --exclude='.env*' studio logs claude-home/projects)"; then
  echo "LƯU Ý: các file sau có thể chứa key. Vẫn gửi được, nhưng báo Huy để thu hồi key:"
  echo "$found"
fi
