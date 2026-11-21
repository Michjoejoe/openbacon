#!/bin/sh
# Samler landingssiden og de designsystem-filer, den bruger, i landing/dist til deploy.
set -e
cd "$(dirname "$0")"
# .vercel bevares, så næste deploy rammer samme Vercel-projekt
rm -rf dist/index.html dist/icon.svg dist/apple-touch-icon.png dist/styles.css dist/app.js dist/da dist/design-system dist/img
mkdir -p dist/design-system/v2 dist/da
cp ../design-system/v2/tokens.css dist/design-system/v2/
cp icon.svg apple-touch-icon.png styles.css app.js dist/
cp -R img dist/
sed 's#\.\./design-system/#design-system/#g' index.html > dist/index.html
# The Danish page sits one level down: ../../design-system/ becomes ../design-system/.
sed 's#\.\./\.\./design-system/#../design-system/#g' da/index.html > dist/da/index.html
