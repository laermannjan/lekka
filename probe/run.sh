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
for v in old:7a5cf3f new:0877966; do
	n=${v%%:*}
	git worktree add -q --detach ../$n ${v##*:}
	ln -sfn $ROOT/node_modules ../$n/node_modules
	(cd ../$n && npx svelte-kit sync >/dev/null 2>&1; npx vite build 2>&1 | tail -1)
done
serve() { [ -n "$S" ] && kill $S; sleep 1; pushd ../$1 >/dev/null; PORT=5001 node build & S=$!; popd >/dev/null; sleep 2; }
say() { echo "=== $1"; }
shot() { xcrun simctl io $U screenshot probe/$1.png >/dev/null 2>&1; sips -Z 700 -s format jpeg -s formatOptions 45 probe/$1.png --out probe/$1.jpg >/dev/null; echo "SHOT $1 $(base64 < probe/$1.jpg | tr -d '\n')"; }

U=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const r=Object.keys(d).filter(k=>/iOS/.test(k)&&d[k].some(x=>/^iPhone/.test(x.name))).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).pop();const x=d[r].find(x=>/^iPhone/.test(x.name));console.error(r,x.name);console.log(x.udid)')
xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null
SAFARI=com.apple.mobilesafari
node probe/proxy.mjs & P=$!
serve old
say "old version, opened for the first time"
xcrun simctl openurl $U http://localhost:5000/recipe/Erdkruste; sleep 30; shot first
say "old version, app closed and opened"
xcrun simctl terminate $U $SAFARI; sleep 2; xcrun simctl launch $U $SAFARI; sleep 15
say "UPDATE. App in the background and back"
serve new
xcrun simctl launch $U com.apple.Preferences; sleep 5; xcrun simctl launch $U $SAFARI; sleep 15; shot back
for i in 1 2 3 4; do
	say "app closed and opened, $i"
	xcrun simctl terminate $U $SAFARI; sleep 3; xcrun simctl launch $U $SAFARI; sleep 18
done
shot opened
sleep 60; shot pictures
kill $P $S
