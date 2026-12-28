#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for script in web/*.js; do node --check "$script"; done
for suite in test-*.cjs; do node "$suite"; done
