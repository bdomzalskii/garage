#!/bin/sh

apk add git bash curl

# Install Symfony CLI
curl -1sLf 'https://dl.cloudsmith.io/public/symfony/stable/setup.alpine.sh' | bash
apk add symfony-cli

GIT_AUTHOR_NAME='Baptiste' EMAIL='baptiste.domzalski@gmail.com' symfony new --version=8.0.* /tmp/new-project
rm -rf /tmp/new-project/docker-compose.*

cd /tmp/new-project || exit

# --- BUNDLES BACKEND ---
# API Platform : Le moteur de ton API
# NelmioCors : Pour autoriser ton front Node.js à appeler l'API
composer require api nelmio/cors-bundle

# Install grumphp
curl https://gitlab.com/-/snippets/2118653/raw/master/grumphp.yml -o grumphp.yml
composer require --dev phpstan/phpstan phpro/grumphp orm-fixtures friendsofphp/php-cs-fixer povils/phpmnd doctrine/doctrine-fixtures-bundle

cp -rT /tmp/new-project /app
