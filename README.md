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
- **Properties**: a paginated (server-side) portfolio view with a reference
  code per unit, search/filters, and a table or grid layout — built to stay
  fast at 100+ listings. Each property has its own detail page.
- **Leases**: contracts with term dates, rent amount, deposit, frequency,
  and payment day. Creating a lease auto-generates its full rent payment
  schedule; each payment can be marked paid with a method and date.
- **Utility billing**: issue bills per property (electricity, water, gas,
  heating, internet, trash), track due dates, and mark them paid. A running
  outstanding total and overdue count on the Utilities page.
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

Demo login (from the seed script): `admin@crm.local` / `password123`
(also `agent@crm.local` / `password123`).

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
- `GET|POST /api/leases`, `GET|PUT|DELETE /api/leases/:id`,
  `PATCH /api/leases/:leaseId/payments/:paymentId` (mark a rent payment paid/pending/overdue)
- `GET|POST /api/utility-bills`, `PUT|DELETE /api/utility-bills/:id`, `PATCH /api/utility-bills/:id/pay`
- `GET|POST /api/documents` (multipart upload), `GET /api/documents/:id/file`, `DELETE /api/documents/:id`
- `GET|POST /api/deals`, `GET|PUT|DELETE /api/deals/:id`, `PATCH /api/deals/:id/stage`
- `GET|POST /api/tasks`, `PUT|DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/toggle`
- `GET /api/dashboard/summary`
