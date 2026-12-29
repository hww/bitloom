#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

node --check extension.js
version=$(node -p 'require("./package.json").version')

# все прежние варианты, под обоими именами, в WSL и в Windows
for dir in "$HOME/.vscode-server/extensions" "$HOME/.vscode/extensions" /mnt/c/Users/*/.vscode/extensions; do
    rm -rf "$dir"/local.buildex* "$dir"/local.bitloom*
done

dest="$HOME/.vscode-server/extensions/local.bitloom-$version"
mkdir -p "$dest"
cp package.json extension.js preview.css katex.min.css README.md "$dest/"
echo "Установлено в $dest"