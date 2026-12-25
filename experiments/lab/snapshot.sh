#!/bin/bash
# Saves the studio after one prompt: a commit, a tag, and a dump of the local database.
# Usage: snapshot.sh <tag>    for example: snapshot.sh p1
set -euo pipefail

LAB="${PETAL_LAB:-$HOME/petal-lab}"
tag="${1:-}"
[[ "$tag" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "Cách dùng: snapshot.sh <tag>, ví dụ p1, u1, raw-v1" >&2; exit 1; }
cd "$LAB/studio"
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then echo "Tag $tag đã có. Không ghi đè bằng chứng." >&2; exit 1; fi

git add -A
if git diff --cached --name-only --diff-filter=d | grep -E '(^|/)\.env($|\.)' | grep -vE '\.env\.example$'; then
  git reset -q
  echo "File .env ở trên sắp bị commit. Thêm nó vào .git/info/exclude rồi chạy lại." >&2; exit 1
fi

# Dump first: a tag must never exist without its database.
mkdir -p "$LAB/logs"
supabase db dump --local -f "$LAB/logs/$tag.schema.sql"
supabase db dump --local --data-only --use-copy -f "$LAB/logs/$tag.data.sql"
git commit -q --allow-empty -m "$tag"
git tag "$tag"
echo "Đã lưu $tag: $(git rev-parse --short HEAD), $LAB/logs/$tag.*.sql"
