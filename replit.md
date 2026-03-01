# Luciana Kitchen — Full Restaurant Management System

## Overview

A complete full-stack Hebrew-language restaurant management platform for Luciana Kitchen. Includes KDS, POS cashier, menu management, inventory tracking, shift scheduling, maintenance logs, BI reports, smart camera dashboard, and public QR menu. UI is entirely in Hebrew with RTL layout and dark theme.

**Core Features:**
- **Waiter Screen** (`/waiter`) – Mobile-first touch UI: visual floor plan + grid toggle, tables from DB with seat counts and status colors (פנוי/טיוטה/במטבח/הוגש), color legend, fast ordering with categories+item cards, course selector (ראשונות/עיקריות/קינוחים), send to kitchen, cancel items, full bill dialog with split+discount
- **KDS Dashboard** – Kitchen tasks with station filter (מטבח חם/סלטים/בר/קינוחים), status columns (new → in_progress → done), "crazy" priority with confetti+sound, elapsed timers, station icons on cards
- **Kitchen→Waiter Ping** – When all tasks for an order are done: auto-marks order as "served", broadcasts `kitchen_ready` WS event, waiter screen shows orange banner + audio beep
- **Table Orders** – Order management per table with enhanced bill dialog: split equally, discount (% or ₪), service charge toggle, cancel individual items, 3 large payment method buttons
- **Course Ordering** – Order items tagged with course 1/2/3; stored in DB; visible in waiter screen and orders
- **Add Items to Existing Order** – Waiter can add items mid-cooking; tasks created immediately if order is in kitchen
- **POS Cashier** – Full point-of-sale with menu items, quantities, tip calculation, payment methods, recent orders history
- **Menu Manager** – CRUD for categories and items, availability toggles, prices in ₪, allergens, prep time, station field per item (hot/cold/bar/dessert)
- **Public QR Menu** – `/qr` — no-auth public menu for customers to scan with QR code
- **Inventory** – Stock tracking with low-stock alerts, transaction history (add/remove/adjust), supplier management
- **Shifts** – Weekly calendar for scheduling, navigation between weeks, shift pills with time+role
- **Attendance** – Clock in/out per day, admin view of all records with duration calculation
- **Maintenance Log** – Issue tracking with priority/status, equipment field, assignment to users, resolve flow
- **BI Reports** – Admin-only dashboard: KPI cards (revenue today/total, orders, active workers), low stock alerts, task stats, maintenance stats
- **Cameras Dashboard** – Smart camera demo UI with 6 feeds, live clock, motion indicators, fullscreen modal
- **Internal Chat** – Direct messaging between team members with real-time WebSocket updates
- **Admin Panel** – 11-tab management panel (dashboard, workers, tasks, chat, permissions, announcements, access, stats, logs, settings, **מפת מסעדה**)
- **Restaurant Table Map** – Admin drag-and-drop floor plan editor: add/remove/reposition tables, set seat count, toggle rect/round shape, label tables (VIP etc). Saves to DB and reflects live in waiter floor plan view
- **Approval System** – New users start pending; admin approves/rejects from Workers tab; pending page auto-polls
- **Notifications** – In-app system; admin notified when new user registers
- **Activity Log** – Persistent audit trail of all admin actions
- **Worker Permissions** – Admin controls which pages each worker can see
- **Profile Editing** – Name and photo upload (base64) via sidebar profile modal

## Critical Server Notes (Updated Mar 2026)

- **Dev vs Production GET /**: `app.get("/", ...)` health check route is registered **only in production** (`isProduction` guard). In dev, Vite middleware handles `/` and serves the live `client/index.html` — if this route was registered in dev too, Vite would be bypassed and the production build's `dist/public/index.html` (with hashed assets) would be served incorrectly.
- **Production startup**: Runs `node dist/index.cjs` directly. Health check routes (`/health`, `/ping`, `/`) are registered synchronously at the very top of `server/index.ts` before any async middleware or auth setup, so they respond as soon as the bundle finishes loading.

## UX Design Principles (Updated Feb 2026)

- **Action buttons**: Full-width at card bottom (h-11 for primary, h-12 for "done"), green/orange/amber colors by context
- **Payment method**: 3 large visual icon+label buttons (מזומן/אשראי/העברה), NOT a Select dropdown
- **Filters**: Always pill buttons (rounded-full), NOT Select dropdowns
- **Cart items**: Quantity controls are h-10 full-border button layout inside card
- **POS pay button**: h-16, green emerald, full-width with shadow
- **Sidebar nav**: Custom Link with py-2.5, bg-primary when active (not SidebarMenuButton default)
- **Inventory table**: 5 columns (name+category combined, quantity+min combined, cost, supplier, actions)
- **Maintenance cards**: Inline "התחל טיפול" + "סמן כטופל" buttons (no DropdownMenu)

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

- **Framework**: React (Vite) with TypeScript, served from `client/`
- **Routing**: `wouter` for lightweight client-side routing. Routes: `/` (Dashboard), `/orders`, `/pos`, `/menu`, `/inventory`, `/shifts`, `/maintenance`, `/reports`, `/cameras`, `/chat`, `/admin`. Public routes (no auth): `/qr`, `/menu/public`
- **State Management**: TanStack Query (React Query) for all server state; no global client state store
- **UI Components**: shadcn/ui component library (New York style) built on Radix UI primitives, stored in `client/src/components/ui/`
- **Styling**: Tailwind CSS with a custom dark-mode-only theme (Kitchen KDS color palette). CSS variables define all colors. RTL enforced globally via `dir="rtl"` attributes
- **Forms**: React Hook Form + Zod resolvers
- **Special Effects**: `canvas-confetti` fires on task completion; custom `animate-pulse` badge variant for "crazy" priority tasks
- **WebSocket**: `use-websocket.ts` hook maintains a persistent WS connection (`/ws?userId=...`) with auto-reconnect (3s), invalidating React Query caches on real-time events

### Backend Architecture

- **Runtime**: Node.js with Express, TypeScript via `tsx`
- **Entry**: `server/index.ts` → registers routes → serves Vite in dev / static in prod
- **Routes**: `server/routes.ts` handles all API endpoints under `/api/` and the WebSocket server (`/ws`)
- **Storage Layer**: `server/storage.ts` defines `IStorage` interface implemented by `DatabaseStorage` — all DB access goes through this abstraction
- **Real-time**: WebSocket server tracks connected clients by `userId` in a `Map<string, WebSocket>`. `broadcast()` sends to all; `sendTo()` targets specific users. Online/offline status is updated on WS connect/disconnect
- **Build**: `script/build.ts` runs Vite for the client and esbuild for the server, bundling selected server dependencies for cold-start performance

### Authentication

- **Provider**: Replit Auth (OpenID Connect via `openid-client` + `passport`)
- **Session Storage**: PostgreSQL-backed sessions using `connect-pg-simple` with the `sessions` table
- **Flow**: `/api/login` → Replit OIDC → callback → upsert user in DB → session cookie
- **Guard**: `isAuthenticated` middleware applied to all protected routes
- **User Sync**: On every login, user profile data (name, avatar, email) is upserted into the `users` table
- **Approval System**: New users start with `approvalStatus=pending`. Admin emails (configured in `replitAuth.ts`) are auto-approved. Pending users see a waiting page that polls every 5s. Admins approve/reject from the Workers tab in the admin panel. Approve/reject endpoints: `PUT /api/admin/users/:id/approve` and `PUT /api/admin/users/:id/reject`. New pending users trigger DB notifications to admins.

### Data Storage

- **Database**: PostgreSQL via Drizzle ORM (`drizzle-orm/node-postgres`)
- **Schema** (`shared/schema.ts`):
  - `sessions` – Express session store (required by Replit Auth)
  - `users` – UUID primary key, email, name, profile image, role (admin/worker), isOnline
  - `tasks` – Serial PK, title, description, status (new/in_progress/done), priority (low/medium/high/crazy), category (prep/cook/clean/other), timeEstimate (minutes), assignedTo, createdBy, timestamps
  - `messages` – Direct messages between users with read status
  - `notifications` – Per-user notification records
  - `activityLogs` – Admin audit trail (action, userId, targetId, details, createdAt)
- **Migrations**: Drizzle Kit, run with `npm run db:push`

### Shared Code

- `shared/schema.ts` – Single source of truth for DB schema + Zod insert schemas
- `shared/routes.ts` – Typed API contract (method + path + input/response schemas) consumed by both frontend hooks and backend routes; includes `buildUrl()` helper for path param substitution

### Path Aliases

| Alias | Resolves To |
|-------|------------|
| `@/*` | `client/src/*` |
| `@shared/*` | `shared/*` |
| `@assets/*` | `attached_assets/*` |

## External Dependencies

| Dependency | Purpose |
|-----------|---------|
| **Replit Auth (OIDC)** | Authentication provider — requires `ISSUER_URL`, `REPL_ID`, `SESSION_SECRET` env vars |
| **PostgreSQL** | Primary database — requires `DATABASE_URL` env var |
| **connect-pg-simple** | Stores Express sessions in PostgreSQL `sessions` table |
| **Radix UI** | Accessible UI primitives underlying all shadcn/ui components |
| **TanStack Query v5** | Server state caching and synchronization |
| **canvas-confetti** | Celebration animation on task completion |
| **date-fns** | Date formatting throughout the UI |
| **wouter** | Lightweight client-side router |
| **Drizzle ORM + drizzle-kit** | Type-safe ORM and migration tooling |
| **Zod** | Runtime schema validation shared between client and server |
| **memoizee** | Caches the OIDC config discovery call |
| **WebSocket (ws)** | Native WebSocket server for real-time task/chat/presence events |

### Required Environment Variables

```
DATABASE_URL       # PostgreSQL connection string
SESSION_SECRET     # Secret for Express session signing
REPL_ID            # Replit app ID for OIDC client
ISSUER_URL         # OIDC issuer (defaults to https://replit.com/oidc)
```