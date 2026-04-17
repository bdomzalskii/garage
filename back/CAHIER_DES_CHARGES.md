# Cahier des charges — API Symfony Garage

## 1. Contexte

API REST back-end en Symfony 8, consommée par un front-end séparé.
Gestion complète d'un garage en libre-service : réservation de ponts, abonnements, équipements, interventions, paiement en ligne via Stripe.

---

## 2. Rôles

| Rôle | Description |
|---|---|
| `ROLE_CLIENT` | Client inscrit, peut réserver |
| `ROLE_ADMIN` | Gestionnaire, accès complet à l'administration |

---

## 3. Modèle de données

### User
`id`, `email`, `password`, `first_name`, `last_name`, `phone`, `address`, `city`, `postal_code`, `is_active`, `roles[]`, `created_at`

### Subscription
`id`, `user`, `started_at`, `expires_at`, `price_paid`, `stripe_payment_id`, `created_by` (self / admin)

### Bridge (Pont)
`id`, `name`, `type` (2_columns / 4_columns), `is_maintenance` (boolean), `photo`, `description`

### GarageSchedule (Horaires normaux)
`id`, `day_of_week` (0=lundi … 6=dimanche), `is_open`, `open_time`, `close_time`

### ExceptionalClosure (Fermetures exceptionnelles)
`id`, `start_datetime`, `end_datetime`, `reason`

### ExceptionalOpening (Ouvertures exceptionnelles)
`id`, `start_datetime`, `end_datetime`, `reason`

### Intervention
`id`, `name`, `description`, `estimated_duration` (en minutes), `difficulty` (easy / medium / hard)

### Equipment
`id`, `name`, `description`, `photo`, `quantity`, `type` (tool / machine)

### InterventionEquipment *(pivot)*
`intervention_id`, `equipment_id`

### Reservation
`id`, `user`, `bridge`, `start_datetime`, `end_datetime`, `status`, `hourly_rate`, `total_price`, `stripe_payment_id`, `stripe_payment_intent_id`, `admin_notes`, `created_at`

> `hourly_rate` : taux horaire figé au moment de la réservation (25 € ou 20 €), permet de conserver l'historique même si les tarifs changent.

### ReservationIntervention *(pivot)*
`reservation_id`, `intervention_id`

---

## 4. Règles métier

### Tarification
- Client normal : 25 €/h
- Client abonné : 20 €/h
- Créneaux libres, par tranches de 15 min, minimum 30 min
- Le taux horaire est figé au moment de la réservation

### Réservations
- Un client ne peut pas avoir deux réservations qui se chevauchent dans le temps (plusieurs réservations le même jour sur des créneaux différents sont autorisées)
- Paiement immédiat via Stripe à la création
- Statuts : `pending_payment` → `confirmed` → `completed` / `cancelled`
- Annulation uniquement par un admin
- Remboursement Stripe automatique si l'annulation intervient plus de 24h avant le début
- Le créneau doit être dans les horaires d'ouverture et hors fermetures exceptionnelles, sans dépasser la fin des horaires
- Le pont doit être disponible (pas en maintenance, pas déjà réservé sur le créneau)

### Race condition
Lors de la création d'une réservation, un verrou pessimiste (`SELECT FOR UPDATE`) est posé sur le pont en base de données. Si deux clients tentent de réserver le même créneau simultanément, le second échoue à la vérification de disponibilité et reçoit une erreur "créneau non disponible".

### Abonnement
- Prix : 50 €/an, valide 1 an à partir de la date de paiement
- Souscription en ligne (Stripe) ou manuellement par un admin
- Renouvellement manuel uniquement
- Email de confirmation envoyé dans les deux cas (online et manuel)

### Horaires & fermetures
- Horaires normaux définis par jour de la semaine
- Fermetures exceptionnelles sur des plages datetime (journées entières ou demi-journées)
- Ouvertures exceptionnelles sur des plages datetime (ex : 1er et 3ème dimanche du mois)
- Priorité : `ExceptionalClosure` > `ExceptionalOpening` > `GarageSchedule`
- Les réservations ne sont pas possibles sur les créneaux fermés

### Interventions & Équipements
- Le client sélectionne 0 ou N interventions lors de la réservation
- L'API retourne la liste des équipements associés aux interventions choisies (informatif uniquement)
- Aucune gestion de stock

---

## 5. Endpoints API

### Authentification
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
```

### Profil client
```
GET    /api/me
PUT    /api/me
GET    /api/me/reservations
GET    /api/me/subscription
```

### Abonnement (client)
```
POST   /api/subscriptions                  — souscription en ligne via Stripe
```

### Disponibilité & calendrier (public)
```
GET    /api/availability?date=YYYY-MM-DD
       — Timeline complète : tous les ponts avec leurs créneaux libres/occupés

GET    /api/availability/suggest?date=YYYY-MM-DD&duration=N
       — Auto-sélection d'un pont et d'un créneau
       — Priorité aux ponts 2 colonnes (aléatoire parmi les disponibles)
       — Bascule sur le 4 colonnes si aucun 2 colonnes dispo (is_4_columns_fallback: true)

GET    /api/availability/calendar?month=YYYY-MM
       — Jours ouverts/fermés du mois (pour griser le calendrier front)

GET    /api/bridges/{id}/availability?date=YYYY-MM-DD
       — Timeline d'un seul pont (vue mono-pont)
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
        { "start": "09:00", "end": "10:30" },
        { "start": "14:00", "end": "16:00" }
      ],
      "free_slots": [
        { "start": "10:30", "end": "14:00", "max_duration_minutes": 210 },
        { "start": "16:00", "end": "18:00", "max_duration_minutes": 120 }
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
POST   /api/reservations           — crée la réservation + déclenche le paiement Stripe
GET    /api/reservations/{id}
```

### Horaires (public)
```
GET    /api/schedule               — horaires normaux + fermetures + ouvertures exceptionnelles
```

### Admin — Utilisateurs
```
GET    /api/admin/users
GET    /api/admin/users/{id}
PATCH  /api/admin/users/{id}/activate
PATCH  /api/admin/users/{id}/deactivate
POST   /api/admin/users/{id}/subscription     — ajout abonnement manuel
```

### Admin — Ponts
```
GET    /api/admin/bridges
POST   /api/admin/bridges
PUT    /api/admin/bridges/{id}
DELETE /api/admin/bridges/{id}
PATCH  /api/admin/bridges/{id}/maintenance    — bascule is_maintenance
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
GET    /api/admin/dashboard
       — CA du mois, taux d'occupation des ponts, réservations à venir
```

### Webhooks
```
POST   /api/webhooks/stripe        — confirmation paiement, remboursements
```

---

## 6. Notifications email

| Événement | Destinataire |
|---|---|
| Réservation confirmée | Client |
| Rappel 24h avant la réservation | Client |
| Abonnement souscrit (online ou manuel) | Client |
| Nouvelle réservation effectuée | Admin (adresse définie dans `.env`) |

---

## 7. Stack technique

### Langage & framework
- **PHP 8.4**
- **Symfony 8**

### Infrastructure (Docker)
- **Nginx 1.29.3** — serveur web
- **PHP-FPM 8.4** alpine — exécution PHP
- **MariaDB 11.8** — base de données
- **RabbitMQ 4.2** (management plugin) — messaging asynchrone
- **Supervisor** — gestion du process Symfony Messenger consumer

### Base de données
- **MariaDB 11.8**
- `doctrine/doctrine-bundle` — ORM
- `doctrine/doctrine-migrations-bundle` — migrations

### Authentification
- `lexik/jwt-authentication-bundle` — JWT access token + refresh token

### Paiement
- `stripe/stripe-php` — SDK officiel Stripe (paiement, remboursement, webhooks)

### Messaging asynchrone (RabbitMQ)
- `symfony/messenger` — bus de messages
- `symfony/amqp-messenger` — transport AMQP pour RabbitMQ
- Plugin RabbitMQ `rabbitmq-delayed-message-exchange` — pour les messages différés (rappel 24h)

Usages :
- Envoi des emails en asynchrone (ne bloque pas la réponse API)
- Rappel email 24h avant une réservation (message différé)
- Traitement des webhooks Stripe en asynchrone

### Emails
- `symfony/mailer` — envoi d'emails
- `symfony/twig-bundle` + `twig/extra-bundle` — templates emails HTML

### Upload de fichiers (photos ponts & équipements)
- `vich/uploader-bundle` — gestion des uploads liés aux entités Doctrine
- `league/flysystem-bundle` — abstraction stockage (local en dev, S3 ou autre en prod)

### API
- `nelmio/cors-bundle` — gestion CORS (front-end séparé)
- `nelmio/api-doc-bundle` — documentation Swagger/OpenAPI auto-générée
- `symfony/serializer` — sérialisation des réponses JSON
- `symfony/validator` — validation des données entrantes

### Sécurité
- `symfony/security-bundle` — gestion des rôles et accès
- `symfony/rate-limiter` — rate limiting sur les endpoints d'authentification

### Tâches planifiées
- `symfony/scheduler` — mise à jour automatique des statuts `completed` après la fin d'une réservation

---

## 8. Hors scope (pour l'instant)

- Annulation de réservation par le client
- Réservation d'équipements (évolution future prévue)
- Gestion de stock des équipements
- Application mobile
