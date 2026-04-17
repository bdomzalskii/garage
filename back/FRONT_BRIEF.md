# Brief Front-end — Monkey Garage

## Contexte

Application web pour un garage en libre-service (6 ponts à louer).
Le back-end Symfony est **100% terminé et stable**. Ton rôle est de construire le front-end Next.js qui consomme cette API REST.

---

## Stack imposée

| Outil | Usage |
|---|---|
| **Next.js 15** (App Router) | Framework principal |
| **TanStack Query v5** | Fetching & cache |
| **Tailwind CSS + shadcn/ui** | UI |
| **React Hook Form + Zod** | Formulaires & validation |
| **Stripe.js** | Paiement côté client |
| **Zustand** | État global (auth token, user) |
| **Axios** | Client HTTP |

---

## Infrastructure — Docker + Traefik

Le front doit tourner dans Docker, intégré au même réseau que le back (Traefik déjà en place).

### Ce qu'il faut créer

- `Dockerfile` multi-stage :
  - Stage `deps` — installation des dépendances Node
  - Stage `builder` — build Next.js (`next build`)
  - Stage `runner` — image finale légère (node:alpine), exécute `next start`
- `docker-compose.yml` (ou `compose.yaml`) avec :
  - Service `monkey-front` exposé via Traefik (pas de port mappé directement)
  - Labels Traefik pour le routing HTTP/HTTPS
  - Rattachement au réseau externe Traefik

### Réseau Docker partagé

Le back utilise le réseau externe **`traefik-network`**. Le front doit rejoindre ce même réseau.

```yaml
networks:
  traefik:
    name: traefik-network
    external: true
```

### Labels Traefik (calqués sur le back)

```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.monkey-front.rule=Host(`monkey-front.docker`)"
  - "traefik.http.routers.monkey-front.entrypoints=http"
  - "traefik.http.services.monkey-front.loadbalancer.server.port=3000"
```

Le service doit être rattaché aux deux réseaux :

```yaml
networks:
  - default
  - traefik
```

> Convention de nommage : `COMPOSE_PROJECT_NAME=monkey-front`, `SERVER_NAME=monkey-front.docker` (le back est sur `monkey-back-nginx.docker`).

### Variables d'environnement

À définir dans un `.env.local` (non commité) et dans le `docker-compose.yml` :

```env
NEXT_PUBLIC_API_URL=http://monkey-back-nginx.docker
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

> `NEXT_PUBLIC_*` est exposé au browser. Ne jamais mettre de clé secrète avec ce préfixe.

### Développement local

Pour le dev, utiliser le mode watch de Next.js dans le conteneur :

```yaml
command: npm run dev
volumes:
  - .:/app
  - /app/node_modules
  - /app/.next
```

Prévoir deux profils ou deux compose files : un pour le dev (watch + volume), un pour la prod (image buildée).

---

## API

- **URL locale** : `http://monkey-back-nginx.docker`
- **Auth** : JWT Bearer token (header `Authorization: Bearer <token>`)
- **Refresh token** : géré via cookie httpOnly ou stockage local (à trancher)
- **CORS** : configuré côté back, pas de problème en dev

---

## Rôles utilisateurs

| Rôle | Description |
|---|---|
| `ROLE_CLIENT` | Client inscrit, peut réserver et gérer son profil |
| `ROLE_ADMIN` | Accès complet à l'espace administration |

---

## Tarification (informatif)

- Client normal : **25 €/h**
- Client abonné : **20 €/h**
- Tranches de 15 min, minimum 30 min
- Abonnement annuel : **50 €/an**

---

## Endpoints disponibles

### Authentification (public)
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
```

### Profil client (authentifié)
```
GET    /api/me
PUT    /api/me
GET    /api/me/reservations
GET    /api/me/subscription
```

### Abonnement (client)
```
POST   /api/subscriptions        — souscription en ligne via Stripe
```

### Disponibilité & calendrier (public)
```
GET    /api/availability?date=YYYY-MM-DD
GET    /api/availability/suggest?date=YYYY-MM-DD&duration=N
GET    /api/availability/calendar?month=YYYY-MM
GET    /api/bridges/{id}/availability?date=YYYY-MM-DD
```

Exemple de réponse `GET /api/availability?date=YYYY-MM-DD` :
```json
{
  "date": "2026-04-10",
  "opening_hours": { "open": "09:00", "close": "18:00" },
  "bridges": [
    {
      "id": 1,
      "name": "Pont A",
      "type": "2_columns",
      "is_maintenance": false,
      "reserved_slots": [
        { "start": "09:00", "end": "10:30" }
      ],
      "free_slots": [
        { "start": "10:30", "end": "14:00", "max_duration_minutes": 210 }
      ],
      "max_contiguous_duration_minutes": 210
    }
  ]
}
```

Exemple de réponse `GET /api/availability/suggest` :
```json
{
  "bridge": { "id": 3, "name": "Pont C", "type": "4_columns" },
  "slot": { "start": "10:00", "end": "11:30" },
  "is_4_columns_fallback": true
}
```

### Interventions (public)
```
GET    /api/interventions
GET    /api/interventions/{id}/equipment
```

### Réservations (client)
```
POST   /api/reservations         — crée la réservation + déclenche Stripe PaymentIntent
GET    /api/reservations/{id}
```

### Horaires (public)
```
GET    /api/schedule             — horaires normaux + fermetures + ouvertures
```

### Admin — Utilisateurs
```
GET    /api/admin/users
GET    /api/admin/users/{id}
PATCH  /api/admin/users/{id}/activate
PATCH  /api/admin/users/{id}/deactivate
POST   /api/admin/users/{id}/subscription
```

### Admin — Ponts
```
GET    /api/admin/bridges
POST   /api/admin/bridges
PUT    /api/admin/bridges/{id}
DELETE /api/admin/bridges/{id}
PATCH  /api/admin/bridges/{id}/maintenance
```

### Admin — Équipements
```
GET    /api/admin/equipment
POST   /api/admin/equipment
PUT    /api/admin/equipment/{id}
DELETE /api/admin/equipment/{id}
```

### Admin — Interventions
```
GET    /api/admin/interventions
POST   /api/admin/interventions
PUT    /api/admin/interventions/{id}
DELETE /api/admin/interventions/{id}
POST   /api/admin/interventions/{id}/equipment/{equipmentId}
DELETE /api/admin/interventions/{id}/equipment/{equipmentId}
```

### Admin — Horaires
```
GET    /api/admin/schedule
PUT    /api/admin/schedule/{dayOfWeek}
GET    /api/admin/closures
POST   /api/admin/closures
DELETE /api/admin/closures/{id}
GET    /api/admin/openings
POST   /api/admin/openings
DELETE /api/admin/openings/{id}
```

### Admin — Réservations
```
GET    /api/admin/reservations
GET    /api/admin/reservations/{id}
PATCH  /api/admin/reservations/{id}/cancel
PATCH  /api/admin/reservations/{id}/complete
PUT    /api/admin/reservations/{id}/notes
```

### Admin — Dashboard
```
GET    /api/admin/dashboard      — CA du mois, taux occupation, réservations à venir
```

---

## Règles métier à respecter côté front

### Réservation
1. Afficher un calendrier mensuel (via `/api/availability/calendar`) pour griser les jours fermés
2. Une fois la date choisie, afficher la timeline des ponts disponibles ce jour-là
3. Le client choisit un créneau (début + durée en tranches de 15 min, minimum 30 min)
4. Proposer la sélection d'interventions (liste via `/api/interventions`)
5. Afficher les équipements requis (informatif) via `/api/interventions/{id}/equipment`
6. Créer la réservation via `POST /api/reservations` → l'API retourne un `client_secret` Stripe
7. Confirmer le paiement avec `stripe.confirmCardPayment(clientSecret)` côté client
8. Rediriger vers une page de confirmation une fois le paiement validé

### Statuts de réservation
- `pending_payment` — en attente de paiement
- `confirmed` — paiement validé
- `completed` — intervention terminée
- `cancelled` — annulée (par admin uniquement)

### Abonnement
- Le client peut souscrire via `POST /api/subscriptions` → Stripe → même flow que réservation
- L'état de l'abonnement est visible dans `/api/me/subscription`

### Annulation
- Uniquement par l'admin (espace admin)
- Remboursement automatique si > 24h avant le début

---

## Pages à construire

### Espace public
- `/` — landing page (présentation du garage, tarifs, horaires)
- `/login` — connexion
- `/register` — inscription
- `/forgot-password` — mot de passe oublié
- `/reset-password` — réinitialisation via token
- `/reservation` — tunnel de réservation (calendrier → créneau → interventions → paiement)
- `/reservation/confirmation` — confirmation post-paiement

### Espace client (`/dashboard`)
- `/dashboard` — résumé (prochaine résa, statut abonnement)
- `/dashboard/reservations` — historique des réservations
- `/dashboard/profile` — modification du profil
- `/dashboard/subscription` — souscrire ou voir l'abonnement actif

### Espace admin (`/admin`)
- `/admin` — dashboard (CA, taux occupation, prochaines réservations)
- `/admin/users` — liste + détail + activate/deactivate + ajout abonnement manuel
- `/admin/bridges` — CRUD ponts + toggle maintenance
- `/admin/equipment` — CRUD équipements
- `/admin/interventions` — CRUD interventions + gestion équipements liés
- `/admin/reservations` — liste + détail + cancel + complete + notes
- `/admin/schedule` — horaires normaux + fermetures + ouvertures exceptionnelles

---

## Structure recommandée du projet

```
src/
├── app/                        # App Router Next.js
│   ├── (public)/               # Layout public
│   ├── (client)/dashboard/     # Layout client protégé
│   ├── (admin)/admin/          # Layout admin protégé
│   └── api/                    # Route handlers si besoin
├── components/
│   ├── ui/                     # shadcn/ui components
│   ├── booking/                # Composants tunnel réservation
│   ├── admin/                  # Composants espace admin
│   └── shared/                 # Composants partagés
├── lib/
│   ├── api.ts                  # Instance Axios + interceptors JWT
│   ├── stripe.ts               # Init Stripe.js
│   └── utils.ts
├── hooks/                      # TanStack Query hooks par domaine
├── stores/                     # Zustand stores (auth, booking)
├── schemas/                    # Zod schemas (validation forms)
└── types/                      # Types TypeScript (entités API)
```

---

## Points d'attention

- **Auth** : stocker le JWT en mémoire (Zustand) + refresh token en cookie httpOnly. Interceptor Axios pour renouveler automatiquement le token expiré.
- **Protection des routes** : middleware Next.js pour rediriger `/dashboard` → `/login` si non authentifié, `/admin` → `/login` si pas `ROLE_ADMIN`.
- **Stripe** : ne jamais confirmer le paiement côté serveur Next.js — toujours via `stripe.confirmCardPayment()` dans le browser.
- **Calendrier** : utiliser `/api/availability/calendar` pour pré-charger les jours disponibles du mois, puis `/api/availability` uniquement quand une date est sélectionnée.
- **Race condition réservation** : l'API gère le verrou pessimiste, mais le front doit afficher proprement l'erreur "créneau non disponible" si elle survient.
- **Pagination admin** : prévoir les composants de pagination dès le départ (l'API l'implémentera prochainement).

---

## Ce qui est hors scope pour l'instant

- Annulation de réservation par le client (admin only)
- Réservation d'équipements à part
- Application mobile
