#!/bin/sh
# Every level in its own process, results in order. Usage: scripts/balance-all.sh [runs]
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d)
for id in $(node --experimental-strip-types --no-warnings -e "import('./src/data/levels/index.ts').then((m) => console.log(m.LEVELS.map((l) => l.id).join(' ')))"); do echo "$id"; done |
  xargs -P 8 -I{} sh -c "node --experimental-strip-types --no-warnings scripts/balance.ts {} ${1:-2} > $out/{}.txt"
cat "$out"/*.txt | sort -n
rm -r "$out"
