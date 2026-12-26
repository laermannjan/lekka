#!/bin/bash
# Lekka in Safari on a simulated iPhone: old version, update, closing and opening the app
cd "$(dirname "$0")/.."
ROOT=$PWD
export RECIPES=$ROOT/probe/rec BODY_SIZE_LIMIT=50M
mkdir -p $RECIPES && cp tests/recipes/* $RECIPES/
sips -z 3024 4032 tests/recipes/Erdkruste.jpg --out probe/p12.jpg >/dev/null
sips -z 6048 8064 tests/recipes/Erdkruste.jpg --out probe/p48.jpg >/dev/null
sips -s format heic probe/p12.jpg --out probe/p12.heic >/dev/null
printf 'p12.jpg\np48.jpg\np12.heic\n' > probe/list.jpg
ls -la probe
for v in v106:7a5cf3f v107:0877966 fixed:HEAD; do
	n=${v%%:*}
	git worktree add -q --detach ../$n ${v##*:}
	ln -sfn $ROOT/node_modules ../$n/node_modules
	(cd ../$n && npx svelte-kit sync >/dev/null 2>&1; npx vite build 2>&1 | tail -1)
done
# run <version> <port>: Lekka itself. watch <name> <port> <target port>: what Safari talks to
run() { pushd ../$1 >/dev/null; PORT=$2 node build >/dev/null & RUNNING=$!; popd >/dev/null; sleep 2; }
watch() { NAME=$1 LISTEN=$2 TARGET=$3 node probe/proxy.mjs & sleep 1; }
say() { echo "=== $1"; }
shot() { xcrun simctl io $U screenshot probe/$1.png >/dev/null 2>&1; sips -Z 700 -s format jpeg -s formatOptions 45 probe/$1.png --out probe/$1.jpg >/dev/null; echo "SHOT $1 $(base64 < probe/$1.jpg | tr -d '\n')"; }

U=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const r=Object.keys(d).filter(k=>/iOS/.test(k)&&d[k].some(x=>/^iPhone/.test(x.name))).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).pop();const x=d[r].find(x=>/^iPhone/.test(x.name));console.error(r,x.name);console.log(x.udid)')
xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null
SAFARI=com.apple.mobilesafari
open() { xcrun simctl openurl $U http://localhost:$1/recipe/Erdkruste; sleep $2; }
again() { say "app closed and opened"; xcrun simctl terminate $U $SAFARI; sleep 3; xcrun simctl launch $U $SAFARI >/dev/null; sleep $1; }

say "#107, never opened before"
run v107 5011; watch v107 5010 5011
open 5010 30; shot v107
again 15; again 15; again 15

say "with the fix, never opened before"
run fixed 5021; watch fixed 5020 5021
open 5020 90; shot fixed

say "#106 is there"
run v106 5001; OLD=$RUNNING; watch update 5000 5001
open 5000 15; again 15; again 15
say "UPDATE to the fix"
kill $OLD; sleep 1; run fixed 5001
again 20; again 20; again 90; shot updated
kill $(jobs -p)
