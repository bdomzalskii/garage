# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> **Projet full-stack** — lire aussi [`../CLAUDE.md`](../CLAUDE.md) pour l'architecture globale, les conventions partagées (format des réponses, argent, enums) et les règles à respecter quand on modifie un contrat d'API.
> Le front qui consomme cette API est dans [`../front/`](../front/CLAUDE.md) (Next.js 16, TanStack Query, `src/types/api.ts` pour les types).

## Project Overview

This is the backend API for a garage bridge reservation platform (Monkey). Users can book car lift bridges ("ponts"), manage vehicles, subscribe to plans, and pay via Stripe. Built with Symfony 8.0 + PHP 8.4.

## Commands

All commands run inside Docker containers via Make targets. The project **must** run through Docker.

```bash
# Start the project
make up

# Full init (build + up + fixtures)
make init

# Run grumphp (PHPStan + CS Fixer + security checks — runs on git hooks)
make grumphp

# Run PHPUnit
make phpunit

# Enter PHP container shell
make exec

# Run a Symfony console command
docker compose -f infra/docker/compose.yml exec -T php php -d memory_limit=2G bin/console <command>

# Create a migration
make migration

# Apply migrations
make migrate

# Reset DB with fixtures
make fixtures

# Clear cache
make clear-cache
```

### Code Quality

GrumPHP enforces on commit: PHPStan (level 6), PHP-CS-Fixer, magic number detection (`phpmnd` on `src/`), and a blacklist blocking `dd(`, `dump(`, `die(`, `var_dump(`, `exit;` in PHP files.

To run manually inside the container:
```bash
docker compose -f infra/docker/compose.yml run --rm --no-deps php ./vendor/bin/grumphp run
```

## Architecture

### API Design

The project uses **plain Symfony controllers** (not API Platform resources) returning `JsonResponse`. All routes are prefixed with `/api`. Controllers are organized into:

- `Controller/` — public-facing endpoints (reservations, availability, schedule, bridges, interventions, subscriptions, Stripe webhooks)
- `Controller/Auth/` — JWT login/refresh (handled by LexikJWT + GesdinetRefreshToken bundles)
- `Controller/Me/` — authenticated user self-service (profile, vehicles)
- `Controller/Admin/` — admin-only endpoints (`ROLE_ADMIN` required)

### Authentication

Stateless JWT via `lexik/jwt-authentication-bundle`. Refresh tokens via `gesdinet/jwt-refresh-token-bundle`. Login at `POST /api/auth/login`, refresh at `POST /api/auth/refresh`. The `ROLE_ADMIN` role gates all `/api/admin/*` routes.

Public routes (no auth): `/api/auth/*`, `/api/availability`, `GET /api/bridges`, `GET /api/interventions`, `GET /api/schedule`, `/api/webhooks`.

### Domain Model

Core entities and their relationships:
- **Bridge** — a physical car lift. Has a `BridgeType` (TWO_COLUMNS / FOUR_COLUMNS) and a maintenance flag.
- **Reservation** — links a `User` to a `Bridge` for a time slot. Tracks `ReservationStatus` (PENDING_PAYMENT → CONFIRMED → CANCELLED/etc.), `hourlyRate` (euros/hour at booking time), and `totalPrice` (cents).
- **GarageSchedule / ExceptionalOpening / ExceptionalClosure** — define regular and override opening hours.
- **Intervention** — a service type that can be added to a reservation (M2M).
- **Subscription** — user subscription plan.
- **Vehicle** — user-owned vehicle, optionally linked to a reservation.
- **Equipment** — garage equipment catalog.

### Key Services

- **`AvailabilityService`** — computes free/busy 15-minute slots for bridges on a given date; provides a `suggest()` method that prioritises TWO_COLUMNS bridges.
- **`GarageScheduleService`** — resolves opening hours for a date, accounting for exceptional openings/closures.
- **`PricingService`** — computes reservation total price.
- **`StripeService`** — creates payment intents and handles webhook events.
- **`MaintenanceService`** — handles bridge maintenance state.

### Async Messaging (RabbitMQ)

Messages in `src/Message/` are dispatched via Symfony Messenger and consumed from RabbitMQ. Each message has a corresponding handler in `src/MessageHandler/`. Email notifications (reservation confirmed/cancelled/reassigned/reminder, new reservation admin alert, subscription confirmed) are sent this way.

### Scheduler

`src/Schedule.php` uses Symfony Scheduler (`#[AsSchedule]`) for recurring tasks. Tasks are in `src/Scheduler/`.

### Infrastructure

Docker Compose services: `php` (FPM), `nginx`, `mariadb` (11.8), `rabbitmq` (management UI). Config lives in `infra/`. Env vars for DB and RabbitMQ credentials are in `infra/.env` (copy `infra/.env` and create `infra/.env.local` for local overrides).

### Money Convention

Prices are stored in **cents** (integers). Hourly rates are stored in **euros/hour** (integers). Be consistent when adding any pricing logic.

> **Convention prix** : les prix sont stockés en centimes (DB + Stripe), mais **tous les endpoints API exposent `totalPrice` en euros** via `round($entity->getTotalPrice() / 100, 2)`. Appliquer systématiquement cette conversion dans tout nouveau `serialize()`.
