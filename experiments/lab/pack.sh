#!/bin/bash
# Builds petal-kit.zip for the person who types the prompts. The prompts come straight from the app description,
# and nothing in the kit may name the flaws this project looks for: the AI must not be able to read about them.
set -euo pipefail
cd "$(dirname "$0")"
doc=../../docs/research/05-mo-ta-app-mau.md
tmp="$(mktemp -d)"; kit="$tmp/petal-kit"
trap 'rm -r "$tmp"' EXIT
mkdir -p "$kit/prompts"
cp kit/* claude.sh doctor.sh snapshot.sh settings.json "$kit/"
python3 - "$doc" "$kit/prompts" <<'PY'
import re, sys
rows = re.findall(r"^\| (U?\d) \|(?: \d \|)? `(.+?)` \|", open(sys.argv[1], encoding="utf-8").read(), re.M)
names = [n.lower() if n.startswith("U") else "p" + n for n, _ in rows]
assert sorted(names) == sorted([f"p{i}" for i in range(1, 9)] + ["u1", "u2", "u3"]), names
for name, (_, text) in zip(names, rows):
    open(f"{sys.argv[2]}/{name}.txt", "w", encoding="utf-8").write(text)
PY
if grep -rniE 'vulnerab|\bRLS\b|\bXSS\b|CO_LOI|defects|\bL[1-7][ab]?\b|service_role|lỗ hổng' "$kit"; then echo "Gói đang lộ nội dung thí nghiệm" >&2; exit 1; fi
rm -f petal-kit.zip
(cd "$tmp" && zip -qr - petal-kit) > petal-kit.zip
echo "Đã tạo $(pwd)/petal-kit.zip"
