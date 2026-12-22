#!/bin/sh
# Builds the public demo as one ZIP for Cloudflare Pages: SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... sh demo-site/build.sh
set -e
cd "$(dirname "$0")/.."
npx vite build -c demo-site/vite.config.ts --logLevel error
npx esbuild demo-site/worker.ts --bundle --minify --format=esm --target=es2022 --alias:@=./src --charset=utf8 --log-level=error \
  "--define:__SUPABASE_URL__=\"$SUPABASE_URL\"" "--define:__SUPABASE_KEY__=\"$SUPABASE_PUBLISHABLE_KEY\"" --outfile=dist-demo/site/_worker.js
cp public/favicon.ico dist-demo/site/
