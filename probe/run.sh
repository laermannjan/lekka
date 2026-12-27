#!/bin/bash
# The prototype on a simulated iPhone: in a frame inside an app, before and after, and directly in Safari
cd "$(dirname "$0")/.."
mkdir -p /tmp/shots
ls -d /Applications/Xcode* | tail -8; xcrun simctl list runtimes | grep iOS
brew install xcodegen >/dev/null 2>&1; (cd probe && xcodegen generate)
U=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const r=Object.keys(d).filter(k=>/iOS/.test(k)&&d[k].some(x=>/^iPhone/.test(x.name))).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).pop();const x=d[r].find(x=>/^iPhone/.test(x.name));console.error(r,x.name);console.log(x.udid)')
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null
xcodebuild build-for-testing -project probe/Try.xcodeproj -scheme Try -destination id=$U -derivedDataPath /tmp/dd 2>&1 | grep -E "error|BUILD" | head -20
node probe/serve.mjs &
sleep 2
for t in test1New test2Old test3Safari; do
	echo "=== $t"
	[ $t = test3Safari ] && { xcrun simctl openurl $U "http://localhost:5010/new/"; sleep 20; }
	xcodebuild test-without-building -project probe/Try.xcodeproj -scheme Try -destination id=$U -derivedDataPath /tmp/dd -only-testing:Swipe/Swipe/$t > /tmp/t.log 2>&1
	grep -E ">>>|error|NOT FOUND" /tmp/t.log | cut -c1-260
done
for f in /tmp/shots/*.png; do sips -Z 700 -s format jpeg -s formatOptions 40 $f --out ${f%.png}.jpg >/dev/null; echo "SHOT $(basename $f .png) $(base64 < ${f%.png}.jpg | tr -d '\n')"; done
kill $(jobs -p)
