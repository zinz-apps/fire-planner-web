#!/bin/zsh
# Writes tests/golden.json: the results of the Mac app for a set of trial plans.
# Run it again whenever the maths of the Mac app changes.
set -e
cd "$(dirname "$0")"
MAC_APP="${MAC_APP:-/Users/zinz/Dev/FIRE APP}"
ln -sfn "$MAC_APP/Sources/FIRECore" FIRECore
swift build -c release 2>&1 | tail -20
"$(swift build -c release --show-bin-path)/Golden" > golden.tmp
mv golden.tmp ../../tests/golden.json
echo "tests/golden.json aggiornato"
