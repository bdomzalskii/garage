# CLAUDE.md — Monkey (racine)

Ce fichier documente l'architecture globale du projet Monkey et les conventions partagées entre les deux sous-projets.

- **`./back/`** — API Symfony 8.0 / PHP 8.4 → voir [`back/CLAUDE.md`](back/CLAUDE.md)
- **`./front/`** — Application Next.js 16 / React 19 → voir [`front/CLAUDE.md`](front/CLAUDE.md)

---

## Architecture globale

```
┌──────────────────────────────────────────────────────┐
│  Browser                                             │
│  Next.js 16 (App Router)  ←→  Zustand (sessionStorage)│
│  TanStack Query  →  src/lib/api.ts (Axios)           │
└──────────────────┬───────────────────────────────────┘
                   │ HTTP/JSON  Bearer JWT
                   ▼
┌──────────────────────────────────────────────────────┐
│  nginx  →  PHP-FPM (Symfony 8)                       │
│  Routes: /api/*  (JsonResponse — pas API Platform)   │
│  Auth: LexikJWT + GesdinetRefreshToken               │
│  Async: Symfony Messenger → RabbitMQ                 │
│  Paiement: Stripe (Payment Intents + Webhooks)       │
│  DB: MariaDB 11.8                                    │
└──────────────────────────────────────────────────────┘
```

Tous les services tournent dans Docker Compose (`infra/docker/compose.yml`).
Le front pointe sur `NEXT_PUBLIC_API_URL=http://monkey-back-nginx.docker` (voir `front/.env`).

---

## Contrat d'API — conventions partagées

### Format des réponses

| Cas | Corps | Status |
|-----|-------|--------|
| Succès (collection) | Tableau JSON | 200 |
| Succès (création) | Objet JSON | 201 |
| Erreur métier / validation | `{"message": "..."}` | 400 / 404 / 409 |
| Non authentifié | (géré par LexikJWT) | 401 |
| Accès refusé | (géré par Symfony firewall) | 403 |

### Authentification

- Login : `POST /api/auth/login` → `{ token, refresh_token }`
- Refresh : `POST /api/auth/refresh` → `{ token, refresh_token }`
- Toutes les routes protégées nécessitent `Authorization: Bearer <token>`
- Le front lit le token depuis `sessionStorage` (clé `auth-store`) via `src/lib/api.ts`
- Les rôles (`roles`) sont décorés dans le payload JWT — `/api/me` ne les retourne **pas**
- Routes publiques (sans auth) : `/api/auth/*`, `/api/availability*`, `GET /api/bridges`, `GET /api/interventions`, `GET /api/schedule`, `/api/webhooks`

### Dates et heures

- Toutes les dates/heures sont en **ISO 8601 / ATOM** (`DateTimeInterface::ATOM` côté PHP)
- Les créneaux horaires sont en `"HH:mm"` (ex. `"09:30"`)
- Les dates seules sont en `"YYYY-MM-DD"`, les mois en `"YYYY-MM"`
- Durées en **minutes** (multiples de 15, minimum 30)

### Argent

Les prix sont stockés en **centimes** dans la base de données (requis par Stripe pour les `PaymentIntent`).

**Toutes les réponses API exposent `totalPrice` en euros** (float arrondi à 2 décimales), y compris les endpoints admin. Tout nouvel endpoint qui expose un prix doit appliquer `round($entity->getTotalPrice() / 100, 2)` et documenter l'unité dans le type TypeScript correspondant.

### Enums (valeurs exactes à respecter)

- `ReservationStatus` : `pending_payment` / `confirmed` / `completed` / `cancelled`
- `BridgeType` : `2_columns` / `4_columns`

### Types TypeScript côté front

Tous les types partagés sont centralisés dans `front/src/types/api.ts`.
**Ne jamais dupliquer ou inventer des types** — toujours vérifier ce fichier avant d'ajouter un appel API.

---

## Mapping endpoints ↔ hooks front

| Endpoint back | Hook front |
|---|---|
| `GET /api/availability?date=` | `useAvailability(date)` |
| `GET /api/availability/calendar?month=` | `useAvailabilityCalendar(month)` |
| `GET /api/availability/suggest?date=&duration=` | *(inline dans le wizard)* |
| `POST /api/auth/login` | `useAuth` → `useAuthStore` |
| `POST /api/auth/refresh` | `src/lib/api.ts` (intercepteur 401) |
| `GET /api/me` | `useMe` |
| `PUT /api/me` | `useMe` |
| `GET /api/me/reservations` | `useMe` |
| `GET /api/me/subscription` | `useSubscription` |
| `POST /api/reservations` | `useCreateReservation()` |
| `PUT /api/reservations/{id}` | `useModifyReservation(id)` |
| `GET /api/reservations/{id}` | `useReservationStatus(id)` (polling 2s) |
| `GET /api/me/vehicles` | `useVehicles` |
| `GET /api/interventions` | `useInterventions` |
| `GET /api/admin/reservations` | `useAdminReservations` |
| `GET /api/admin/dashboard` | `useAdminDashboard` |

---

## Commandes utiles

### Backend (dans Docker)

```bash
# Démarrer
make up

# Init complète (build + up + fixtures)
make init

# Tests PHPUnit
make phpunit

# Qualité (PHPStan lvl 6 + CS-Fixer + phpmnd)
make grumphp

# Migration
make migration && make migrate

# Reset DB avec fixtures
make fixtures

# Shell PHP
make exec
```

### Frontend

```bash
cd front
npm run dev        # Serveur de dev
npm run build      # Build production
npm run lint       # ESLint
```

### Docker réseau

Le front accède au back via `NEXT_PUBLIC_API_URL=http://monkey-back-nginx.docker`.
Pour le dev local hors Docker, modifier `front/.env` en conséquence (ex. `http://localhost:8000`).

---

## Règles à respecter quand on modifie un contrat d'API

### Avant de modifier un endpoint existant

1. **Identifier tous les consommateurs front** : chercher l'URL dans `front/src/hooks/` et `front/src/lib/api.ts`
2. **Vérifier le type TypeScript correspondant** dans `front/src/types/api.ts`
3. Si le payload ou le status HTTP change : mettre à jour `front/src/types/api.ts` en même temps

### Ajouter un nouveau champ

- Ajouter le champ dans le `serialize()` du controller back (ou dans la réponse inline)
- Ajouter le champ dans l'interface TypeScript concernée dans `front/src/types/api.ts`
- Si le champ est optionnel côté back, le marquer `?: ...` dans le type TS

### Renommer ou supprimer un champ

- Chercher toutes les occurrences dans `front/src/` avant de supprimer
- Ne pas garder de champ zombie côté back juste pour la compatibilité — corriger les deux ensemble

### Ajouter un nouvel endpoint

1. Controller Symfony dans le dossier approprié (`Controller/`, `Controller/Me/`, `Controller/Admin/`)
2. Ajouter le type de réponse dans `front/src/types/api.ts`
3. Créer le hook dans `front/src/hooks/` (ne pas appeler `api` directement depuis les composants)
4. Documenter le mapping dans ce fichier (tableau ci-dessus)

### Modifier une valeur d'enum

Les valeurs des enums PHP sont sérialisées telles quelles en JSON (`.value`). Toute modification casse immédiatement le front — changer les deux en même commit.

### Argent

Tout nouvel endpoint qui expose un prix doit documenter explicitement l'unité (centimes ou euros) dans un commentaire inline et dans le type TypeScript.

---

## Infrastructure async (RabbitMQ)

Le back dispatche des messages via Symfony Messenger pour les emails transactionnels. Le front n'est pas concerné directement, mais les transitions de statut de réservation (`pending_payment` → `confirmed`) sont déclenchées par les webhooks Stripe (`POST /api/webhooks/stripe`) et non par les endpoints REST. Le hook `useReservationStatus` fait du polling toutes les 2s jusqu'à confirmation.
