#!/bin/sh
# Samler landingssiden og de designsystem-filer, den bruger, i landing/dist til deploy.
set -e
cd "$(dirname "$0")"
# .vercel bevares, så næste deploy rammer samme Vercel-projekt
rm -rf dist/index.html dist/icon.svg dist/apple-touch-icon.png dist/styles.css dist/app.js dist/da dist/design-system dist/img dist/fonts dist/robots.txt dist/sitemap.xml dist/vercel.json
mkdir -p dist/da
# One stylesheet instead of two: the tokens first, then the page. One render-blocking request.
cat ../design-system/v2/tokens.css styles.css > dist/styles.css
cp icon.svg apple-touch-icon.png app.js robots.txt sitemap.xml vercel.json dist/
[ -d fonts ] && cp -R fonts dist/
cp -R img dist/
grep -v 'design-system/v2/tokens.css' index.html > dist/index.html
# The tokens are inside styles.css now, so both pages drop their own tokens link.
grep -v 'design-system/v2/tokens.css' da/index.html > dist/da/index.html
