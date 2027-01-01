#!/usr/bin/env bash
# Makes the online demo in site/. It works at any address, such as name.github.io/pet-health-passport/.
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci
npx vite build --base=./ --outDir=site --emptyOutDir
