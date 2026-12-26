#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

node --check extension.js
version=$(node -p 'require("./package.json").version')

rm -rf "$HOME/.vscode-server/extensions/local.bitloom-"*
dest="$HOME/.vscode-server/extensions/local.bitloom-$version"
mkdir -p "$dest"
cp package.json extension.js preview.css README.md "$dest/"

echo "Установлено в $dest"