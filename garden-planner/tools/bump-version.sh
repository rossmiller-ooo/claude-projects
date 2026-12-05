#!/usr/bin/env bash
# Stamps a new version on every script and stylesheet URL so browsers fetch fresh copies
# after a deploy (GitHub Pages lets browsers cache files for 10 minutes).
# Run from anywhere before committing a change: garden-planner/tools/bump-version.sh
set -euo pipefail
cd "$(dirname "$0")/.."
v=$(date -u +%Y%m%d%H%M)
sed -i -E "s#(href=\"css/style\.css)(\?v=[0-9]+)?\"#\1?v=$v\"#; s#(src=\"js/app\.js)(\?v=[0-9]+)?\"#\1?v=$v\"#" index.html
sed -i -E "s#(from \"\.{1,2}/[a-z/-]+\.js)(\?v=[0-9]+)?\"#\1?v=$v\"#" js/*.js
sed -i -E "s#^export const APP_VERSION = \"[0-9]*\";#export const APP_VERSION = \"$v\";#" js/app.js
printf '{"version":"%s"}\n' "$v" > version.json  # the app polls this to notice new deploys
echo "version $v"
