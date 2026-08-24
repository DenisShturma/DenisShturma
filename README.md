# Realty CRM

A CRM system for a real estate agency: manage clients/leads, property listings,
a deals pipeline, and follow-up tasks, with a role-based multi-agent login.

## Stack

- **Server**: Node.js, Express, TypeScript, Prisma ORM (SQLite by default,
  swappable to PostgreSQL), JWT auth, Zod validation.
- **Client**: React, TypeScript, Vite, Tailwind CSS, React Router, Recharts.

## Features

- Email/password auth with JWT; the first registered user becomes an admin.
- **Clients**: leads/buyers/sellers/renters/landlords with status, budget,
  source tracking, and a per-client activity timeline (calls, emails,
  meetings, showings, notes).
- **Properties**: listings with price, type (house/apartment/condo/land/
  commercial), sale or rent, status, beds/baths/area, search and filters.
- **Deals**: a drag-and-drop sales pipeline (New → Contacted → Negotiation →
  Under Contract → Closed Won/Lost) linking a client, an optional property,
  deal value, and commission.
- **Tasks**: follow-ups and reminders with due dates and priority, linkable
  to a client or deal.
- **Dashboard**: key metrics (clients, active listings, open tasks, pipeline
  value, closed-won revenue, commission earned), a deals-by-stage chart,
  upcoming tasks, and a recent activity feed.

## Getting started

### 1. Server

```bash
cd server
cp .env.example .env
npm install
npm run prisma:migrate -- --name init
npm run seed        # optional: creates demo data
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

## Switching to PostgreSQL

Edit `server/prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

Set `DATABASE_URL` in `server/.env` to your Postgres connection string, then
run `npm run prisma:migrate -- --name init` again.

## Project structure

```
server/
  prisma/schema.prisma   # data model: User, Client, Property, Deal, Task, Activity
  prisma/seed.ts          # demo data
  src/routes/             # REST endpoints (auth, users, clients, properties, deals, tasks, dashboard)
  src/middleware/         # JWT auth guard, error handler
client/
  src/pages/               # Dashboard, Properties, Clients, ClientDetail, Deals, Tasks, Login, Register
  src/components/          # Layout/Sidebar, Modal, Badge, Avatar, StatCard
  src/context/AuthContext.tsx
```

## API overview

All routes below (except `/api/auth/*`) require `Authorization: Bearer <token>`.

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/users`
- `GET|POST /api/clients`, `GET|PUT|DELETE /api/clients/:id`, `POST /api/clients/:id/activities`
- `GET|POST /api/properties`, `GET|PUT|DELETE /api/properties/:id`
- `GET|POST /api/deals`, `GET|PUT|DELETE /api/deals/:id`, `PATCH /api/deals/:id/stage`
- `GET|POST /api/tasks`, `PUT|DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/toggle`
- `GET /api/dashboard/summary`
