#!/usr/bin/env bash
# Copy the content pack contract from a TeachMeBetter checkout and check this repo against it.
#   scripts/sync-teachmebetter.sh ../teachmebetter
# See contracts/README.md (and INTEGRATION.md in teachmebetter) for when to run it.
set -euo pipefail
src="${1:-../teachmebetter}"
here="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$src/contracts/upsc-content-pack.schema.json" ] || { echo "No contracts/ in $src (is it a TeachMeBetter checkout?)" >&2; exit 1; }
cp "$src"/contracts/upsc-content-pack.schema.json "$src"/contracts/sample-pack.json "$src"/contracts/upsc-lesson-pack.schema.json "$src"/contracts/sample-lesson.json "$src"/contracts/upsc-enrich-pack.schema.json "$src"/contracts/sample-enrich.json "$src"/contracts/upsc-news-note.schema.json "$src"/contracts/sample-news.json "$src"/contracts/upsc-topic-tree.schema.json "$src"/contracts/sample-tree.json "$src"/contracts/CHANGELOG.md "$here/contracts/teachmebetter/"
echo "Copied the contract from $src"
python3 "$here/scripts/check_contract.py" --engine "$src"
