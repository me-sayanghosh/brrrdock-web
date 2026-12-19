#!/bin/sh
# Publishes the site to Cloudflare Pages, at https://brrrdock.pages.dev.
# Only what a visitor needs is uploaded. Sign in once with `npx wrangler login`.
set -eu
cd "$(dirname "$0")/.."
npm test
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp -R index.html styles.css mac.css site.webmanifest assets src privacy terms support "$out/"
# Without a 404 page, Cloudflare answers every unknown address with the home page.
cp tools/404.html "$out/"
find "$out" -name .DS_Store -delete
npx --yes wrangler@4 pages deploy "$out" --project-name brrrdock --branch main
