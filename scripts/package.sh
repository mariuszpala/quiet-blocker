#!/bin/sh
# Builds the zip to upload to the Chrome Web Store: dist/quiet-blocker-<version>.zip
# Only the files the extension needs; store assets, scripts and docs stay out.
set -eu
cd "$(dirname "$0")/.."

version=$(node -p 'require("./manifest.json").version')
out="dist/quiet-blocker-$version.zip"
mkdir -p dist
rm -f "$out"

zip -qr "$out" \
	manifest.json LICENSE \
	background.js cookies.js cosmetic.js i18n.js options.js popup.js warning.js \
	options.html popup.html warning.html \
	ads.css cookies.css rules.json \
	_locales icons filters \
	-x '*.DS_Store'

echo "$out ($(du -h "$out" | cut -f1))"
