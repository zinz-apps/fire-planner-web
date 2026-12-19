#!/bin/zsh
# Checks the web maths against the Mac app's results. No installation needed:
# it uses the JavaScript engine that comes with macOS (the same one Safari uses).
cd "$(dirname "$0")/.."
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/run-jsc.js && python3 tools/make-offline.py --check
