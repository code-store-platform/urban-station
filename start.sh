#!/bin/bash
# Démarre Strapi en mode développement avec le Node.js embarqué dans le projet
# (.tools/node), sans dépendre d'une installation de Node sur la machine.
# Admin : http://localhost:1337/admin
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
export PATH="$DIR/.tools/node/bin:$PATH"
cd "$DIR/cms"
exec npm run develop -- --no-open "$@"
