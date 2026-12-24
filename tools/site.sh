#!/bin/sh
# Builds the public site into site/: only what the game needs. Cloudflare Pages runs it on every push.
set -e
cd "$(dirname "$0")/.."
rm -rf site
mkdir -p site/data
cp index.html style.css game.js teams.js site/
cp data/streets.js data/meets.js site/data/
cp -r fonts site/
