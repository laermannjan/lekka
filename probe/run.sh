#!/bin/bash
# Taps beside a button in the prototype, before and after
cd "$(dirname "$0")/.."
mkdir -p /tmp/shots
ls -d /Applications/Xcode* | tail -8; xcrun simctl list runtimes | grep iOS
brew install xcodegen >/dev/null 2>&1; (cd probe && xcodegen generate)
U=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const r=Object.keys(d).filter(k=>/iOS/.test(k)&&d[k].some(x=>/^iPhone/.test(x.name))).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).pop();const x=d[r].find(x=>/^iPhone/.test(x.name));console.error(r,x.name);console.log(x.udid)')
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null
xcodebuild build-for-testing -project probe/Try.xcodeproj -scheme Try -destination id=$U -derivedDataPath /tmp/dd 2>&1 | grep -E "error|BUILD" | head -20
for v in old new; do (cd app-$v && npm ci --no-audit --no-fund >/dev/null 2>&1 && npx vite build 2>&1 | tail -1); cp -R app-$v/tests/recipes /tmp/recipes-$v; done
(cd app-old && PORT=4190 RECIPES=/tmp/recipes-old node build) &
(cd app-new && PORT=4191 RECIPES=/tmp/recipes-new node build) &
node probe/serve.mjs &
sleep 2
mkdir -p /tmp/burst
for t in test0Warm:5010/recipe/Pfannkuchen test1Old:5010/recipe/Pfannkuchen test2New:5011/recipe/Pfannkuchen; do
	echo "=== $t"
	case $t in *:*) xcrun simctl terminate $U com.apple.mobilesafari; sleep 2; xcrun simctl openurl $U "http://localhost:${t#*:}"; sleep 20;; esac
	n=${t%%:*}; rm -f /tmp/on
	case $n in *Edges*) touch /tmp/on; (sleep 25; while [ -f /tmp/on ]; do xcrun simctl io $U screenshot /tmp/burst/$n-$(date +%H%M%S)-$RANDOM.png >/dev/null 2>&1; done) & ;; esac
	xcodebuild test-without-building -project probe/Try.xcodeproj -scheme Try -destination id=$U -derivedDataPath /tmp/dd -only-testing:Swipe/Swipe/$n > /tmp/t.log 2>&1
	rm -f /tmp/on
	grep -E ">>>|error|NOT FOUND|NO KEY" /tmp/t.log | cut -c1-260
done
for f in /tmp/burst/*.png; do sips -Z 340 -s format jpeg -s formatOptions 35 $f --out ${f%.png}.jpg >/dev/null; echo "BURST $(basename $f .png) $(base64 < ${f%.png}.jpg | tr -d '\n')"; done
for f in /tmp/shots/*.png; do sips -Z 700 -s format jpeg -s formatOptions 40 $f --out ${f%.png}.jpg >/dev/null; echo "SHOT $(basename $f .png) $(base64 < ${f%.png}.jpg | tr -d '\n')"; done
kill $(jobs -p)
