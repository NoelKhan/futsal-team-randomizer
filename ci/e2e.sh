#!/usr/bin/env bash
# End to end: run the CLI on every example and check the output against the
# committed golden file, so any change to how teams are split shows up in review.
# Usage: ci/e2e.sh [node] [outdir]      UPDATE=1 ci/e2e.sh  rewrites the golden file
set -euo pipefail
cd "$(dirname "$0")/.."
NODE="${1:-node}"
OUT="${2:-.data/e2e}"
mkdir -p "$OUT"
actual="$OUT/examples.out"
for f in examples/*.csv examples/*.json examples/*.txt; do
  [ "$f" = examples/expected-output.txt ] && continue
  for k in 2 3; do
    printf '### %s --teams %s --seed e2e\n' "$f" "$k"
    "$NODE" bin/split.js "$f" --teams "$k" --seed e2e
    printf '\n'
  done
done >"$actual"
# The CLI must fail cleanly on bad input.
if "$NODE" bin/split.js examples/names-only.txt --teams 11 >/dev/null 2>"$OUT/err.txt"; then
  echo "expected an error for 11 teams of 10 players"; exit 1
fi
grep -q 'Need at least 11 players' "$OUT/err.txt"
golden=examples/expected-output.txt
if [ "${UPDATE:-0}" = 1 ]; then cp "$actual" "$golden"; echo "updated $golden"; fi
diff -u "$golden" "$actual"
echo "e2e: $(grep -c '^###' "$actual") example splits match $golden"
