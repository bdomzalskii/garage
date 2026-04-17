-include infra/.env infra/.env.local

MAKEFLAGS += --no-print-directory
TAG    := $(shell git describe --tags --abbrev=0 2> /dev/null || echo 'latest')
IMG    := ${NAME}:${TAG}
LATEST := ${NAME}:latest

COMPOSE_FILE ?= infra/docker/compose.yml
ifneq ("$(wildcard infra/docker/compose.override.yml)","")
    COMPOSE_FILE := infra/docker/compose.yml:infra/docker/compose.override.yml
endif
DOCKER_COMPOSE := COMPOSE_DOCKER_CLI_BUILD=1 DOCKER_BUILDKIT=1 docker compose
SYMFONY := $(DOCKER_COMPOSE) exec -T php php -d memory_limit=2G bin/console
YARN := $(DOCKER_COMPOSE) run --rm node yarn
COMPOSER := $(DOCKER_COMPOSE) exec -T php composer

export COMPOSE_FILE COMPOSE_PROJECT_NAME SERVER_NAME MARIADB_DATABASE MARIADB_USER MARIADB_PASSWORD RABBITMQ_DEFAULT_USER RABBITMQ_DEFAULT_PASS

### Docker
up: ## Démarre les containers
	$(MAKE) run cmd='rm -rf var/cache/prod'
	$(DOCKER_COMPOSE) up  -d --no-recreate nginx

stop: ## Stop les containers
	$(DOCKER_COMPOSE) stop

down: ## Supprime les containers
	$(DOCKER_COMPOSE) down --remove-orphans

build: ## Build les différentes images
	$(eval service :=)
	$(eval target :=)
	$(target) $(DOCKER_COMPOSE) build $(service)

exec: ## Connexion au container php
	$(eval c := php)
	$(eval cmd := sh)
	$(DOCKER_COMPOSE) exec  $(c) $(cmd)

run: ## Démarre un container
	$(eval c := php)
	$(eval cmd := sh)
	$(DOCKER_COMPOSE) run --rm --no-deps $(c) $(cmd)

logs: ## Affiche les logs containers
	$(eval c :=)
	$(eval n := 10)
	$(DOCKER_COMPOSE) logs -f -n=$(n) $(c)

### Environnement de développement
init:
	$(MAKE) composer.json build up fixtures fix-permissions

fixtures: vendor ## Charge les fixtures en base de données
	$(SYMFONY) doctrine:database:drop --if-exists --force
	$(SYMFONY) doctrine:database:create
	$(SYMFONY) doctrine:migrations:migrate --no-interaction --allow-no-migration
	$(SYMFONY) doctrine:fixture:load --no-interaction || true

grumphp: ## Lance grumphp
	$(DOCKER_COMPOSE) run --rm --no-deps php ./vendor/bin/grumphp run

phpunit: ## Lance phpunit
	$(DOCKER_COMPOSE) exec -T php ./bin/phpunit

clear-cache: ## Vide les caches applicatifs
	$(SYMFONY) c:c

fix-permissions: ## Corrige les problèmes de permissions
	$(DOCKER_COMPOSE) exec -T php chown -R www-data:www-data var public

vendor: ## Install les dépendances composer
	$(COMPOSER) install

migration: ## Créer un fichier de migration
	$(SYMFONY) make:migration

migrate: ## Lance les migrations
	$(SYMFONY) doctrine:migration:migrate -n

composer.json:
	$(DOCKER_COMPOSE) build php
	$(DOCKER_COMPOSE) run --rm --no-deps php sh /usr/local/bin/install-symfony.sh