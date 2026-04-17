# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> **Projet full-stack** — lire aussi [`../CLAUDE.md`](../CLAUDE.md) pour l'architecture globale, le mapping endpoints ↔ hooks, les conventions partagées (format des réponses, dates, enums, argent) et les règles à respecter quand on modifie un contrat d'API.
> Le backend Symfony qui expose l'API est dans [`../back/`](../back/CLAUDE.md).

@AGENTS.md

## Commands

```bash
npm run dev        # Start dev server
npm run build      # Production build
npm run lint       # ESLint (no --fix by default)
```

No test suite is configured.

## Stack

- **Next.js 16** with App Router — check `node_modules/next/dist/docs/` before using APIs
- **React 19**
- **shadcn/ui** backed by **Base UI** (not Radix) — no `asChild` prop; use `buttonVariants()` on `<Link>` instead of `<Button asChild>`
- **TanStack Query v5** — `onSuccess`/`onError` callbacks removed from **`useQuery`** options (not from `useMutation`); for mutations, `onSuccess` in options works fine — or pass callbacks directly to `mutate(fn, { onSuccess })` for one-off side effects
- **Zustand v5** — auth store persisted to `sessionStorage`; booking store is in-memory only
- **Tailwind CSS v4** with `@tailwindcss/postcss`
- **Zod v4** for form validation with `react-hook-form` + `@hookform/resolvers`
- **Axios** for API calls via `src/lib/api.ts`

## Architecture

### Route groups

| Group | Prefix | Guard |
|---|---|---|
| `(auth)` | `/login`, `/register`, etc. | Public |
| `(public)` | `/reservation` | Public |
| `(client)` | `/dashboard/*` | `AuthGuard` (token required) |
| `(admin)` | `/admin/*` | `AuthGuard requireAdmin` |

Auth is **client-side only** — the middleware (`src/middleware.ts`) does not read cookies or block requests. Protection is handled by `<AuthGuard>` in layout files.

### Auth flow

`useAuthStore` (Zustand + sessionStorage) holds `token`, `refreshToken`, `user`, and `_hasHydrated`. The `_hasHydrated` flag prevents rendering protected content before sessionStorage rehydrates. `src/lib/api.ts` reads the token directly from sessionStorage on each request and handles silent token refresh on 401.

Roles are decoded from the JWT payload (`roles` claim) at login time — `/api/me` does not return roles.

### Data fetching

All server state lives in TanStack Query hooks under `src/hooks/`. Each hook file groups related mutations/queries (e.g. `useAdminReservations.ts`, `useVehicles.ts`). The `QueryProvider` wraps the app in `src/components/shared/QueryProvider.tsx`.

### Stores

- `src/stores/auth.ts` — JWT tokens + user identity, persisted to sessionStorage
- `src/stores/booking.ts` — multi-step reservation wizard state (date → bridge/slot → duration → interventions → vehicle), in-memory only

### UI components

Components in `src/components/ui/` are shadcn-generated and use Base UI primitives. Do not use Radix-specific APIs on them.

### API types

All backend shapes are typed in `src/types/api.ts`. Always verify against this file before adding new API calls — do not duplicate or invent types.

> **Note `totalPrice`** : tous les endpoints retournent `totalPrice` en **euros** (float arrondi à 2 décimales). Le stockage interne en centimes est un détail d'implémentation back — le front ne doit jamais avoir à diviser par 100.

### Environment

Requires `NEXT_PUBLIC_API_URL` pointing to the backend. In Docker : `http://monkey-back-nginx.docker` (configured in `.env`). For local dev outside Docker : `http://localhost:8000`.
