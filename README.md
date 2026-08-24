# Realty CRM

A CRM for a real estate property management / leasing company: manage a
rental portfolio, tenants and leads, signed leases with payment schedules,
utility billing, documents per property, and an interactive map — in
English and Russian, built to stay usable with 100+ properties.

## Stack

- **Server**: Node.js, Express, TypeScript, Prisma ORM (SQLite by default,
  swappable to PostgreSQL), JWT auth, Zod validation, Multer for file uploads.
- **Client**: React, TypeScript, Vite, Tailwind CSS, React Router, Recharts,
  Leaflet (OpenStreetMap — no API key required).

## Features

- Email/password auth with JWT; the first registered user becomes an admin.
- **Bilingual UI**: English/Russian toggle (persisted per browser), covering
  every screen, form, and status label. Currency and dates format per locale.
- **Clients**: leads/tenants/landlords with status, budget, source tracking,
  and a per-client activity timeline (calls, emails, meetings, showings, notes).
- **Tenant portfolios**: tenants routinely hold several leases at once, so
  each client has a portfolio view rolling up every unit they rent —
  combined monthly rent, lifetime paid, outstanding and overdue balances,
  deposits held, per-unit payment progress, and the utility bills across all
  their units. The clients list shows the unit count inline.
- **Properties**: a paginated (server-side) portfolio view with a reference
  code per unit, search/filters, and a table or grid layout — built to stay
  fast at 100+ listings. Each property has its own detail page.
- **Leases**: contracts with term dates, rent amount, deposit, frequency,
  and payment day. Creating a lease auto-generates its full rent payment
  schedule; each payment can be marked paid with a method and date.
- **Utility providers with adjustable formulas**: each utility company owns
  an ordered tariff made of components — per-unit (energy at 0.128/kWh,
  delivery at 0.042/kWh), fixed (a standing metering fee), and percent (a 2%
  service commission). Percent components apply to the running subtotal of
  everything above them, so ordering is meaningful and a commission can be
  scoped to exactly the charges it should cover. Rates are editable in the UI
  with a live preview.
- **Utility billing**: enter meter readings and the bill total is computed
  from the provider's formula, with the full line-item breakdown frozen onto
  the bill so historical bills stay correct after rates change. Bills without
  a provider still accept a manual amount.
- **Proof of payment with dual confirmation**: a rent installment or utility
  bill cannot be marked paid by one click. A receipt or screenshot must be
  uploaded, which moves the payment to *Awaiting confirmation*; it only flips
  to *Paid* once N distinct company accounts sign off (default 2, adjustable).
  The account that uploaded the proof cannot self-approve, nobody can confirm
  twice, and any reviewer can reject to withdraw all sign-offs and reset.
- **Documents**: upload files (contracts, ID, insurance, inspections,
  invoices) against a property or a lease, and download or delete them —
  stored in the database, no external storage needed.
- **Interactive map**: every property with coordinates is plotted on an
  OpenStreetMap view, color-coded by status, with a popup linking to its
  detail page. Coordinates are set by clicking a mini-map in the property
  form or on the property detail page.
- **Deals**: a drag-and-drop prospecting pipeline (New → Contacted →
  Negotiation → Under Contract → Closed Won/Lost) for tracking inquiries
  before they become signed leases.
- **Tasks**: follow-ups and reminders with due dates and priority.
- **Dashboard**: monthly rent revenue, active lease count, overdue rent
  payments, overdue utility bills, leases expiring in the next 30 days,
  plus the original pipeline/task/activity metrics.
- **Statistics**: occupancy rate, collection rate, billed-vs-collected by
  month, receivables aging (current / 1–30 / 31–60 / 60+ days late), utility
  spend by type, portfolio mix, multi-unit tenant count, and client sources.
- **Settings** (admin): company details, currency, and the payment controls —
  how many confirmations a payment needs, whether proof is mandatory, and
  whether self-confirmation is allowed — plus operational defaults.

## Getting started

### 1. Server

```bash
cd server
cp .env.example .env
npm install
npm run prisma:migrate -- --name init
npm run seed        # creates a realistic demo portfolio (32 units, leases, bills)
npm run dev          # http://localhost:4000
```

Demo logins (all `password123`): `admin@crm.local`, `agent@crm.local`,
`accountant@crm.local`. Three accounts exist so the two-signature payment
confirmation flow can be exercised end to end.

### 2. Client

```bash
cd client
npm install
npm run dev          # http://localhost:5173
```

The Vite dev server proxies `/api` requests to `http://localhost:4000`.
The map uses public OpenStreetMap tiles — no API key needed, but it does
require outbound internet access from the browser.

## Switching to PostgreSQL

Edit `server/prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

Set `DATABASE_URL` in `server/.env` to your Postgres connection string, then
run `npm run prisma:migrate -- --name init` again. Note: the `Document`
model stores uploaded files as a `Bytes` column directly in the database —
fine for a demo/small deployment, but for heavy document volume swap it for
object storage (S3-compatible) and keep only the metadata in Postgres.

## Project structure

```
server/
  prisma/schema.prisma   # User, Client, Property, Deal, Task, Activity, Lease,
                          # RentPayment, UtilityBill, Document
  prisma/seed.ts          # demo portfolio: 32 properties, leases, bills
  src/routes/             # REST endpoints, one file per resource
  src/middleware/         # JWT auth guard, error handler
client/
  src/pages/               # Dashboard, Properties, PropertyDetail, MapView,
                            # Leases, LeaseDetail, Utilities, Clients,
                            # ClientDetail, Deals, Tasks, Login, Register
  src/components/          # Layout/Sidebar, Modal, Badge, Avatar, StatCard,
                            # MapPicker, DocumentList, LanguageSwitcher
  src/i18n/translations.ts # EN/RU dictionary
  src/context/             # AuthContext, LanguageContext
```

## API overview

All routes below (except `/api/auth/*`) require `Authorization: Bearer <token>`.

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/users`
- `GET|POST /api/clients`, `GET|PUT|DELETE /api/clients/:id`, `POST /api/clients/:id/activities`
- `GET|POST /api/properties` (paginated: `?page&pageSize&search&status&type…`),
  `GET|PUT|DELETE /api/properties/:id`, `GET /api/properties/map` (lightweight feed for the map)
- `GET /api/clients/:id/portfolio` (every unit a tenant rents, with totals)
- `GET|POST /api/leases`, `GET|PUT|DELETE /api/leases/:id`,
  `PATCH /api/leases/:leaseId/payments/:paymentId` (method / overdue flag),
  `POST /api/leases/:leaseId/payments/:paymentId/confirm` and `/reject`
- `GET|POST /api/utility-bills`, `PUT|DELETE /api/utility-bills/:id`,
  `POST /api/utility-bills/:id/confirm` and `/reject`
- `GET|POST /api/providers`, `GET|PUT|DELETE /api/providers/:id`,
  `GET /api/providers/:id/preview?consumption=N` (live tariff calculation),
  `POST|PUT|DELETE /api/providers/:id/components/:componentId` (tariff formula)
- `GET|PUT /api/settings` (PUT is admin-only)
- `GET /api/stats?months=12`
- `GET|POST /api/documents` (multipart upload; attach to a property, lease,
  rent payment, or utility bill), `GET /api/documents/:id/file`, `DELETE /api/documents/:id`
- `GET|POST /api/deals`, `GET|PUT|DELETE /api/deals/:id`, `PATCH /api/deals/:id/stage`
- `GET|POST /api/tasks`, `PUT|DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/toggle`
- `GET /api/dashboard/summary`
