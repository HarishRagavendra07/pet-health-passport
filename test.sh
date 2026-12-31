#!/usr/bin/env bash
# Installs what the tests need and runs every automatic test.
set -euo pipefail
cd "$(dirname "$0")"
npm ci
npx playwright install chromium
npm test
