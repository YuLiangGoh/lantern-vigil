#!/bin/sh
# One kind of night on every map, each in its own process. Usage: scripts/modes-all.sh <trial|endless|daily> [runs] [toughness ...]
cd "$(dirname "$0")/.." || exit 1
mode=${1:-trial} runs=${2:-3}
[ $# -ge 2 ] && shift 2
out=$(mktemp -d)
for id in $(node --experimental-strip-types --no-warnings -e "import('./src/data/levels/index.ts').then((m) => console.log(m.LEVELS.map((l) => l.id).join(' ')))"); do echo "$id"; done |
  xargs -P 8 -I{} sh -c "node --experimental-strip-types --no-warnings scripts/modes.ts $mode {} $runs $* > $out/{}.txt"
cat "$out"/*.txt | sort -n -s -k1,1
rm -r "$out"
