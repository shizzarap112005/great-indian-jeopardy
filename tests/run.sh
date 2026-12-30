#!/bin/sh
# Checks the question bank and the game rules.
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
if command -v node >/dev/null; then cat js/questions.js js/engine.js tests/tests.js | node; else "$JSC" js/questions.js js/engine.js tests/tests.js; fi
