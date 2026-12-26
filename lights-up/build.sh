#!/bin/sh
# Rebuilds lights-up.js from src/. Uses the Three.js copy already installed with The Sun.
cd "$(dirname "$0")" && NODE_PATH=/Volumes/Nils/Productions/sun-app/film/remotion/node_modules /Volumes/Nils/Productions/sun-app/film/remotion/node_modules/.bin/esbuild src/boot.js --bundle --minify --format=iife --target=es2021 --outfile=lights-up.js --legal-comments=inline
