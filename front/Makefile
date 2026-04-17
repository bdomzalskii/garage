MAKEFLAGS += --no-print-directory

## Développement
dev: ## Lance le serveur de développement
	npm run dev

build: ## Build de production
	npm run build

start: ## Lance le serveur de production (après build)
	npm run start

## Qualité
lint: ## Lance ESLint
	npm run lint

lint-fix: ## Lance ESLint avec auto-fix
	npm run lint -- --fix

## Dépendances
install: ## Installe les dépendances
	npm install

install-ci: ## Installe les dépendances (mode CI, sans modifier package-lock)
	npm ci

## Utilitaires
clean: ## Supprime .next et node_modules
	rm -rf .next node_modules

reset: clean install ## Repart de zéro (clean + install)

.PHONY: dev build start lint lint-fix install install-ci clean reset
.DEFAULT_GOAL := dev

help: ## Affiche cette aide
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'
