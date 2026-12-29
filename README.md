# Relay — Service Request Operations Dashboard

A synthetic-data dashboard for FE-ASMT-001. Built with Next.js App Router, React, TypeScript, Tailwind CSS, TanStack Query, and TanStack Table. Provider locations use Leaflet with OpenStreetMap tiles and fall back to a coordinate map if tiles are unavailable.

## Run locally

Requirements: Node.js 20.9+ and npm.

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Seeded demo accounts

| Role             | Email               | Password     |
| ---------------- | ------------------- | ------------ |
| Operations Admin | `admin@demo.local`  | `admin123!`  |
| Read-only Viewer | `viewer@demo.local` | `viewer123!` |

These are synthetic local demo credentials, not production credentials.

## Features

- Role-aware sign-in/sign-out, session expiry, protected dashboard route, and server-side authorization on protected APIs.
- Forty seeded requests covering all four statuses, with API-side search, filtering, sorting, and pagination.
- Request details with pickup/destination coordinates, provider, current status, and timestamps.
- Admin cancellation with confirmation, pending-state enforcement, duplicate submission prevention, error feedback, and refreshed queries.
- Six simulated providers and an event stream that updates locations and request statuses. Event IDs and sequence numbers reject duplicate/out-of-order updates; reconnects trigger a data resync.
- Leaflet provider map with visible OpenStreetMap attribution, status/staleness markers, and coordinate-map fallback when map tiles fail.
- Responsive interface, accessible controls, loading/error/empty states, retry controls, keyboard-closeable details, and reduced-motion support.

## API

Route handlers live under `src/app/api`.

| Method | Route                          | Access  |
| ------ | ------------------------------ | ------- |
| POST   | `/api/auth/login`              | Public  |
| GET    | `/api/auth/me`                 | Session |
| POST   | `/api/auth/logout`             | Session |
| GET    | `/api/requests`                | Session |
| GET    | `/api/requests/:id`            | Session |
| POST   | `/api/requests/:id/cancel`     | Admin   |
| GET    | `/api/providers`               | Session |
| GET    | `/api/summary`                 | Session |
| GET    | `/api/events?after=<sequence>` | Session |

`GET /api/requests` accepts `page`, `pageSize`, `search`, `status`, `sortBy`, and `sortOrder`. Responses use 400 for invalid parameters, 401 for missing/expired sessions, 403 for forbidden actions/cross-origin mutations, 404 for unknown request IDs, and 409 when a request is no longer pending.

## Tests

```powershell
npm test
npx playwright install chromium
npm run test:e2e
```

Vitest covers request filtering/pagination, client API error-and-retry behavior, duplicate/outdated event rejection, and the actual request route handlers (viewer cancellation returns 403, non-pending cancellation returns 409, and list validation/filtering/retry behavior). Playwright exercises admin sign-in/cancellation and OSM tile rendering/fallback in a browser.

## Architecture, synchronization, and security

- `src/lib/store.ts` owns the in-memory request/provider/session/event state. The deterministic simulator mutates the same state used by API handlers. This is intentionally a single-process demo store; it is not durable or safe to horizontally scale.
- The map defaults to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`; an alternate compatible tile URL can be set with `NEXT_PUBLIC_OSM_TILE_URL`. Tile requests go from the browser to the tile host and require internet access. OSM data is free and Leaflet is open-source, but the community tile service is best-effort with no SLA. Visible attribution and normal interactive use are required; do not bulk-download tiles. For production traffic or an SLA, choose a tile provider or host tiles under its terms.
- Session tokens are opaque and stored in an `HttpOnly`, `SameSite=Lax` cookie with a 30-minute expiry. Cookies are marked `Secure` in production. Mutating endpoints require a same-origin `Origin` header; authorization is independently enforced in route handlers and domain logic.
- The client polls the deterministic event route every four seconds. Events carry unique IDs, entity IDs, timestamps, and monotonically increasing sequence numbers. The client drops duplicate/older events and invalidates affected queries after status changes or resynchronization.
- For production, replace the in-memory store with a durable database and shared event transport; use server-managed sessions with rotated opaque IDs, short idle/absolute expiry, `Secure`/`HttpOnly`/appropriate `SameSite` cookies, CSRF tokens in addition to strict Origin/Referer validation, rate limiting, audit logs, and authorization checks at every backend operation. Keep secrets server-side and use TLS.
- No real company API, customer data, map provider, deployment credential, or paid service is used. Assumption: “completed today” uses the seeded Completed status because the mock model has no separate completion-date field.

## AI assistance

The assessment allows AI tools, and I used them in this project. I wrote the API integration and the application logic myself. That covers the route handlers, session and role handling, request search, filtering, sorting and pagination, the cancellation rules, and the event synchronization, including the handling of duplicate and out-of-order events. I also wrote and ran the tests.

AI tools (Github Copilot) helped with the design implementation: page layout, Tailwind CSS styling, component markup, and the visual treatment of the tables and the provider map. I reviewed the generated code, connected it to my own logic, and can explain how every part of the submission works.
