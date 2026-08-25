# Realty CRM

A CRM for a commercial property management / leasing company operating in
Ukraine: manage a portfolio of commercial units (offices, shops,
restaurants, cafés, warehouses, salons, clinics, gyms, kiosks) — standalone
or grouped into multi-tenant buildings on a shared meter — with signed
leases, payment schedules, dual-signature payment confirmation, tariff-based
utility billing, live NBU exchange rates, and an interactive map. Supports
operating multiple of the company's own landlord entities (ТОВ/ФОП) with
VAT-aware billing, currency-pegged rent invoicing, and Ukrainian document
generation (lease agreements, invoices, Acts of Acceptance). Bilingual
(English/Russian), built to stay usable with 100+ properties.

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
- **Properties**: commercial units only (office, shop, restaurant, café,
  warehouse, salon, medical, gym, kiosk), each with a reference code, area
  in m², and an optional link to a managed building. A paginated
  (server-side) portfolio view with search/filters and a table or grid
  layout — built to stay fast at 100+ listings.
- **Buildings**: a company can hold one large multi-tenant asset (a
  business center, a retail row) instead of only standalone units. A
  building tracks its units, occupancy, combined rent, and leased area, and
  is the target for shared-meter utility bills.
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
- **Shared-meter billing for buildings**: when a building has only one meter
  for the whole property, issue the bill once against the building and it
  splits automatically across every occupied unit — either proportional to
  floor area (the standard split for a shared meter) or evenly. Each unit's
  share becomes its own payable bill, going through the same proof +
  confirmation flow as everything else; the parent bill settles once every
  share is paid.
- **Live NBU exchange rates**: today's official USD/EUR/PLN → UAH rates from
  the National Bank of Ukraine, cached server-side, shown on the dashboard
  with a quick converter. Falls back gracefully (no invented rate) if the
  bank's API is unreachable.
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
- **Dashboard**: a daily action queue (payments due this week, payments
  awaiting *your* confirmation, building occupancy) alongside monthly rent
  revenue, overdue rent/utility totals, leases expiring in the next 30 days,
  and the original pipeline/task/activity metrics.
- **Statistics**: occupancy rate, collection rate, billed-vs-collected by
  month, receivables aging (current / 1–30 / 31–60 / 60+ days late), utility
  spend by type, portfolio mix, multi-unit tenant count, and client sources.
- **Settings** (admin): company details, currency, and the payment controls —
  how many confirmations a payment needs, whether proof is mandatory, and
  whether self-confirmation is allowed — plus operational defaults.
- **Team / admin panel** (admin): create new user accounts, assign roles
  (Admin/Agent), reset a colleague's password, and deactivate or reactivate
  access instead of deleting an account outright — since a user who owns
  clients, properties, or leases can't be safely hard-deleted. Deactivated
  users are blocked at login immediately (auth is checked live against the
  database on every request, not just trusted from the JWT), and the last
  remaining admin can't demote or delete themselves, so the company can
  never get locked out.
- **Excel export**: every list view (Properties, Clients, Leases, Utility
  Bills, Deals, Tasks) has an "Export to Excel" button that downloads the
  currently filtered rows as a formatted `.xlsx` — bold header row, frozen
  header, auto-filter, sensible column widths.
- **Word document generation**: a lease's detail page can generate its
  Commercial Lease Agreement as a `.docx`, and a utility bill can generate
  its Invoice as a `.docx` (with a table of the actual frozen charge lines
  and the total due) — both filled from real data.
- **Document Templates** (admin, *Templates* in the sidebar) is where the
  company's standard agreement, invoice, and act text live: `{{placeholder}}`
  tokens (tenant name, rent amount, dates, property address, provider,
  charges, both parties' legal/tax identifiers, etc.) are substituted with
  the real record's data at generation time. Multiple templates can exist
  per type; one is marked default. A built-in standard text is used as a
  fallback until an admin adds one.
- **Multi-company support** (admin, *Companies* in the sidebar): the CRM
  operator can run more than one of its own landlord entities — e.g. a ТОВ
  that took over from an earlier ФОП — each with its own legal name,
  ЄДРПОУ/tax ID, bank details, director, and an active period (`activeFrom`
  / `activeTo`). Every property, lease, and document belongs to exactly one
  company; a lease defaults to its property's company unless picked
  explicitly. Deleting a company that still owns records is blocked in
  favor of deactivating it (setting an end date).
- **Ukrainian tax & legal profiles**: both internal companies and clients
  carry a legal form (ТОВ, ФОП group 2/3, or an individual) plus VAT-payer
  status and VAT number. When the company issuing a utility bill is a VAT
  payer, a 20% ПДВ line is calculated and itemized automatically and
  separately from the base charge — applied per unit share on a shared
  building bill, since a VAT payer's entity is what actually determines the
  charge, not the meter.
- **Currency-pegged rent invoicing**: a lease can be denominated in USD,
  EUR, or UAH. Generating a rent invoice for a non-UAH lease fetches the
  National Bank of Ukraine's official rate for that exact day and freezes
  the resulting UAH amount, exchange rate, and a document number
  permanently on that installment — regenerating the invoice (or the
  matching act) later reuses those exact frozen numbers rather than
  recomputing them, so a later rate swing can never retroactively change a
  historical invoice or the statistics built from it. If the NBU service is
  unreachable, generation fails with a clear error instead of inventing a
  rate.
- **Acts of Acceptance alongside invoices**: every rent installment can
  generate both a Rent Invoice and an Act of Acceptance (Акт наданих
  послуг) as `.docx` files, sharing the same frozen amounts and structured
  with both parties' full legal identity, a unique document number, VAT
  breakdown, and the frozen UAH equivalent — the fields a real e-document
  (ЕДО) exchange needs, though this app doesn't integrate with a specific
  ЕДО provider.
- **Lease duration guardrail**: a lease term of 36 months or more (Ukrainian
  law requires notarization and state registration from 3 years) surfaces a
  live warning while filling out the New/Edit Lease form and a persistent
  banner on the lease's detail page and generated agreement — informational
  only, it never blocks saving.

## Getting started

### 1. Server

```bash
cd server
cp .env.example .env
npm install
npm run prisma:migrate -- --name init
npm run seed        # creates a realistic demo portfolio (2 companies, 32 units, leases, bills)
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
  prisma/schema.prisma   # User, InternalCompany, Client, Property, Building,
                          # Deal, Task, Activity, Lease, RentPayment,
                          # UtilityProvider, TariffComponent, UtilityBill,
                          # UtilityBillLine, PaymentConfirmation, Document,
                          # DocumentTemplate, Setting
  prisma/seed.ts          # demo portfolio: 2 companies, 2 buildings, 32 units, leases, bills
  src/routes/             # REST endpoints, one file per resource
  src/lib/                # tariff calculation, bill allocation, payment
                          # confirmation engine, settings store, NBU rates
                          # (incl. historical-date lookup), {{placeholder}}
                          # template rendering, .docx generation, VAT
                          # calculation, lease-duration guardrail, rent
                          # invoice currency freezing, default company resolution
  src/middleware/         # JWT auth guard, error handler
client/
  src/pages/               # Dashboard, Statistics, Properties, PropertyDetail,
                            # Buildings, BuildingDetail, MapView, Leases,
                            # LeaseDetail, Utilities, Providers, Settings, Team,
                            # Templates, Companies, Clients, ClientDetail,
                            # ClientPortfolio, Deals, Tasks, Login, Register
  src/components/          # Layout/Sidebar, Modal, Badge, Avatar, StatCard,
                            # MapPicker, DocumentList, PaymentPanel, ExportButton,
                            # ExchangeRateWidget, LanguageSwitcher
  src/i18n/translations.ts # EN/RU dictionary
  src/context/             # AuthContext, LanguageContext, RatesContext
```

## API overview

All routes below (except `/api/auth/*`) require `Authorization: Bearer <token>`.

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/users`, `POST /api/users` (admin-only create), `PUT /api/users/:id`
  (admin-only: name/phone/role/active — includes a last-admin guard),
  `POST /api/users/:id/reset-password` (admin-only), `DELETE /api/users/:id`
  (admin-only; blocked for self, the last admin, or a user who still owns
  records — deactivate instead)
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
- `GET|POST /api/buildings`, `GET|PUT|DELETE /api/buildings/:id` — a building
  bill is created via `POST /api/utility-bills` with `buildingId` +
  `allocationMethod` (`BY_AREA` | `EQUAL`) instead of `propertyId`
- `GET|PUT /api/settings` (PUT is admin-only)
- `GET /api/stats?months=12`
- `GET /api/rates` (today's official NBU USD/EUR/PLN → UAH rates, cached)
- `GET|POST /api/documents` (multipart upload; attach to a property, lease,
  rent payment, or utility bill), `GET /api/documents/:id/file`, `DELETE /api/documents/:id`
- `GET|POST /api/deals`, `GET|PUT|DELETE /api/deals/:id`, `PATCH /api/deals/:id/stage`
- `GET|POST /api/tasks`, `PUT|DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/toggle`
- `GET /api/dashboard/summary`
- `GET /api/export/xlsx/{properties|clients|leases|utility-bills|deals|tasks}`
  (same filter query params as the matching list endpoint) — downloads a
  formatted `.xlsx`
- `GET|POST /api/templates`, `GET|PUT|DELETE /api/templates/:id` (write ops
  admin-only) — the standard agreement/invoice text, `?type=LEASE_AGREEMENT`
  or `UTILITY_INVOICE`
- `GET /api/leases/:id/agreement.docx?templateId=` — generates the lease's
  agreement as a Word document (default template if `templateId` is omitted)
- `GET /api/utility-bills/:id/invoice.docx?templateId=` — generates the
  bill's invoice as a Word document, with a table of its actual charge lines
- `GET|POST /api/companies`, `GET|PUT|DELETE /api/companies/:id` (write ops
  admin-only) — the internal landlord entities; delete is blocked while the
  entity still owns properties, leases, or documents
- `GET /api/leases/:leaseId/payments/:paymentId/invoice.docx?templateId=` —
  generates that installment's Rent Invoice; for a non-UAH lease this fetches
  the NBU rate for today and permanently freezes the UAH amount on first
  generation (503 if the bank's API can't be reached — never a fabricated rate)
- `GET /api/leases/:leaseId/payments/:paymentId/act.docx?templateId=` —
  generates the matching Act of Acceptance, reusing the same frozen amounts
