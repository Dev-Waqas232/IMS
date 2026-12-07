# ISP Management System — Plan

A single-company admin panel for an internet service provider: subscribers, plans, monthly
billing (anniversary-based), outstanding/overdue tracking, expenses, revenue and settings.

## Decisions (agreed)

| Topic | Decision |
|---|---|
| Tenancy | **Single company** (one `Company` settings document) |
| "Users" | **Subscribers** — the ISP's customers who buy plans. Admins are managed in Settings → Team |
| Auth | Email + password, **JWT (jose) in an httpOnly cookie, 1-day expiry**, bcrypt hashes. Admin-only, no signup, no RBAC |
| First admin | **Seeder script**: `pnpm seed` (reads `SEED_*` env vars) |
| Invites | Admin adds another admin with **name + email + password** from Settings → Team |
| Password reset | Logged-in admin changes own password; an admin can **generate a reset link for a teammate** (shown in UI, no email provider). Locked-out sole admin: `pnpm reset-password <email> <newPassword>` |
| Images | Company logo + admin avatar stored as **base64 in MongoDB**, capped at ~1 MB |
| Theme | Light / Dark / System via `next-themes`, stored per browser |
| Currency | Company setting, default **PKR** |
| Package manager | **pnpm** for everything |
| Theme | Custom **"Teal & Sand"** palette (warm paper neutrals, deep teal primary, copper accent) for light and dark; no blue/violet |
| Expense categories | **Owner-managed** list on the company document, with its own **Categories page** (add / rename / delete, like Plans); can also be added inline from the expense form |

## Tech stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · Framer Motion · Axios · MongoDB + Mongoose ·
lucide-react · jose · bcryptjs · next-themes · zod.

**Data flow rule:** all reads (GET) happen **server-side** in Server Components through
`src/server/queries/*`. All mutations (POST/PATCH/DELETE) are made **client-side with axios** to
`/api/*` route handlers, then `router.refresh()` re-renders the server data.

## Billing rules

- Each subscriber has a **billing anchor day** = day-of-month of their start date (1–31).
- A cycle runs from anchor to the same day next month: subscribed on the 15th → **15th to 15th**.
- Short months are clamped: anchor 31 → Jan 31, **Feb 28/29**, Mar 31, Apr 30, May 31 …
  (the anchor is remembered so it returns to 31 rather than drifting to 28).
- An invoice is issued at the **start** of each cycle (billed in advance) for the plan price at
  that moment (price is snapshotted on the invoice; plan changes apply from the next cycle).
- `dueDate = issueDate` — **no grace period**: payment is due on the billing day itself.
- Creating a subscriber immediately invoices the current cycle.
- **Daily cron** `POST /api/cron/billing` (header `x-cron-secret: $CRON_SECRET`) creates invoices
  for every active subscriber whose `nextBillingDate <= today`, catching up missed days.
  Idempotent: unique index on `(subscriber, periodStart)`. Called by a GitHub Actions schedule.
- Suspended/inactive subscribers get no new invoices. On reactivation, billing resumes from the
  cycle containing today (missed cycles are not back-billed).
- "Today" is computed in `APP_TIMEZONE` (default `Asia/Karachi`); dates are stored as UTC midnight.

### Invoice display status (derived, not stored)

| Status | Rule | Badge |
|---|---|---|
| Paid | balance = 0 | green |
| Pending | unpaid/partial, before the due date | neutral |
| Due soon | unpaid/partial, 0–3 days to due date — with no grace period this is the billing day itself ("Due today") | **amber** |
| Overdue | unpaid/partial, from the day after the due date ("Overdue · Pending · 4 days") | **red** |
| Void | cancelled by admin | gray |

Stored payment state: `unpaid | partial | paid | void`. Payments are embedded on the invoice
(amount, method, date, reference, note); partial payments are supported.

Paid invoices show the date they were settled instead of a due date.

**Advance payments** are held as subscriber **credit** (no invoices are created ahead of their
cycle). Paying more than an invoice's balance pushes the excess to credit, which settles other open
invoices oldest-first and is then applied automatically to each new invoice as it is generated.

**Outstanding** = sum of all unpaid balances. Split into **Pending** (not yet past due, incl. due
soon) and **Overdue**.

## Data model

- **Company** (singleton): name, email, phone, address, logo, currency, warningDays (3), invoicePrefix, invoiceSeq.
- **Admin**: name, email (unique), passwordHash, avatar, resetTokenHash, resetTokenExpires, createdBy, lastLoginAt.
- **Plan**: name, downloadMbps, uploadMbps, dataCapGB (null = unlimited), price, description, isActive.
- **Subscriber**: name, email, phone, cnic, address, area, connectionId, plan, status (`active|suspended|inactive`), startDate, anchorDay, nextBillingDate, notes.
- **Invoice**: number, subscriber, planName, amount, periodStart, periodEnd, issueDate, dueDate, status, amountPaid, payments[], voidReason.
- **Expense**: title, category, amount, date, vendor, paymentMethod, note.

## Phases

### Phase 0 — Scaffold
- `create-next-app` (TS, Tailwind, App Router, `src/`), install deps with pnpm.
- `.env.example`, `CLAUDE.md`, path alias `@/*`.

### Phase 1 — Foundation
- `lib/db.ts` cached Mongoose connection; all models.
- Auth: `lib/auth.ts` (sign/verify JWT, cookie helpers, `requireAdmin()`), `src/proxy.ts` route guard.
- `/login`, `/forgot-password`, `/reset-password`, `POST /api/auth/login|logout`.
- App shell: animated collapsible sidebar, topbar (theme toggle, admin menu), mobile drawer.
- UI kit: Button, Input, Select, Textarea, Modal, ConfirmDialog, Badge, Card, StatCard, Table,
  EmptyState, Pagination, Avatar, toast system, PageHeader, ImageUpload.
- `lib/api.ts` axios instance (+ error → toast helper); `lib/format.ts` (money, dates).

### Phase 2 — Plans
- Card grid, create/edit modal, activate/deactivate, delete (blocked if subscribers use it), subscriber count per plan.

### Phase 3 — Subscribers
- Table with search, status + plan filters, pagination.
- Create/edit modal, suspend/activate, delete (only if no paid invoices; otherwise set inactive).
- Detail page: profile, current plan, next billing date, balance, invoice history, record payment.

### Phase 4 — Billing
- `lib/billing.ts`: date math (clamped months), cycle generation, display status.
- Invoices page: summary cards (Outstanding, Pending, Due soon, Overdue, Collected this month),
  tabs by status, search, month filter, record payment modal, void invoice, "Run billing now".
- `POST /api/cron/billing` secured by `CRON_SECRET`; `.github/workflows/billing-cron.yml`.

### Phase 5 — Expenses & categories
- Table with month + category filters, totals, create/edit/delete modal.
- Categories page: card grid with spend per category, create / rename (moves existing expenses) /
  delete (blocked while in use).

### Phase 6 — Revenue & Dashboard
- Revenue page: last 12 months collected vs billed vs expenses → profit, animated SVG bar chart,
  breakdown by plan, monthly table.
- Dashboard: KPIs (active subscribers, MRR, collected this month, outstanding, overdue, expenses
  this month), revenue chart, upcoming due-soon list, recent payments.

### Phase 7 — Settings
- Company (name, contacts, logo, currency, due days), Profile (name, email, avatar, change
  password), Team (add admin with email+password, remove, generate reset link), Appearance
  (light/dark/system).

### Phase 8 — Seeder & polish
- `pnpm seed` (company + first admin from env; `--demo` adds sample plans/subscribers/expenses
  and back-dated invoices), `pnpm reset-password`.
- `pnpm build` + lint passing, README section in CLAUDE.md.
