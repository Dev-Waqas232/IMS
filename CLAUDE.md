# CLAUDE.md

ISP management system (single company, admin-only). Full plan and business rules: `plan.md`.

## Commands (pnpm only — never npm/yarn)

- `pnpm dev` — dev server
- `pnpm build` / `pnpm start`
- `pnpm lint`
- `pnpm test` — node:test via tsx. `tests/unit/*` are pure-logic suites; `tests/integration/*`
  run the real billing service against a throwaway in-memory MongoDB (`mongodb-memory-server`,
  which downloads a mongod binary on first run). **Never point tests at a real database.**
  Backend and billing logic changes come with tests.
- `pnpm seed` — create company + first admin from `SEED_*` env vars (`pnpm seed --demo` adds sample data)
- `pnpm clear-data --confirm` — delete all plans, subscribers, invoices, charges and expenses and
  reset the invoice counter; admins and the company settings document (categories included) are
  kept. `--only subscribers,invoices,charges` narrows the wipe; `--keep-counter` leaves invoice
  numbering where it is
- `pnpm fix-due-dates --confirm` — one-off backfill: resets `dueDate` to `issueDate` on invoices
  written before the grace period was removed (already run; idempotent)
- `pnpm reset-password <email> <newPassword>` — CLI password reset
- `pnpm create-admin <email> <password> [name]` — add another admin to the existing company
  (credentials are arguments, never stored in the repo; refuses if the email is taken)

Env: copy `.env.example` → `.env.local` (`MONGODB_URI`, `JWT_SECRET`, `CRON_SECRET`, `APP_TIMEZONE`, `SEED_*`).

## Stack

Next.js App Router (v16, uses `src/proxy.ts` not middleware) · TypeScript · Tailwind v4 · Framer Motion ·
Axios · Mongoose · lucide-react · jose · bcryptjs · next-themes · zod.

## Architecture rules

- **Reads are server-side.** Server Components call functions in `src/server/queries/*` directly.
  Do not fetch data in client components with `useEffect`.
- **Mutations are client-side with axios** (`src/lib/api.ts`) to route handlers under `src/app/api/*`,
  followed by `router.refresh()`. No server actions.
- Every route handler (except `/api/auth/login`, `/api/auth/reset-password`, `/api/cron/billing`)
  starts with `await requireAdmin()` from `src/lib/auth.ts`. Validate bodies with zod schemas
  in `src/lib/validators.ts`.
- Auth = JWT in httpOnly cookie `ims_token`; `src/proxy.ts` redirects unauthenticated page requests to `/login`.
- `src/server/*` and `src/models/*` are server-only; never import them in `"use client"` files.
- Always `await connectDB()` before model access.
- Money: store as plain numbers in the company currency; format with `formatMoney()`.
- Dates: billing dates are UTC midnight "date-only" values; "today" comes from `todayUTC()` in
  `src/lib/dates.ts` (respects `APP_TIMEZONE`). Never use `new Date()` for billing math directly.
- Expense categories are **owner-managed**: stored on the company document
  (`Company.expenseCategories`, defaults from `DEFAULT_EXPENSE_CATEGORIES` in `models/Expense.ts`).
  The **Categories page** (`/categories`) is where they are added, renamed and deleted;
  `POST`/`PATCH`/`DELETE /api/categories` back it (PATCH renames and moves every expense that uses
  the old name, DELETE is blocked while any expense uses it). The expense form can also add one
  inline. `Expense.category` is a free-form string — never a schema enum.
- **Advance payments are credit-based, never pre-generated invoices.** A payment larger than an
  invoice's balance is accepted: the excess goes to `Subscriber.credit` with a `creditEntries`
  ledger row, and `applyCreditToOpenInvoices()` (`src/server/billing.ts`) spends it on open
  invoices oldest-first, then on each new invoice as `billSubscriber()` creates it. Credit-funded
  payments are recorded on the invoice with method `credit`. `POST /api/subscribers/:id/credit`
  takes an advance when nothing is open. Deleting a `credit` payment calls `returnCredit()`, which
  puts the money back on `Subscriber.credit` with a `returned` ledger row and does **not** re-apply
  it. Never create an invoice ahead of its billing cycle.
- **One cutoff rule.** `isPastCutoff()` in `src/lib/billing.ts` — due date reached and money still
  owed — is the single definition of a lapsed payment, with `cutoffInvoiceFilter()` as its Mongo
  twin for queries that cannot run JS per document. Service (`suspendUnpaid()`) and the UI (red
  subscriber names) both read from it, so they can never disagree about who has lapsed. Open
  statuses come from `OPEN_INVOICE_STATUSES`, never a literal `["unpaid", "partial"]`.
- **Service follows payment.** The daily cron bills first, then `suspendUnpaid()`
  (`src/server/billing.ts`) suspends every **active** subscriber who is past cutoff — with no grace period that is the billing day itself, so
  credit-covered customers stay on and everyone else drops the same morning.
  `activateSubscriber()` puts them back on and **restarts the period from that day**: `anchorDay`
  becomes today's day-of-month, the newest open invoice is re-dated to `today → today + 1 month`
  (its `issueDate`/`dueDate` are left alone, so an unpaid one stays overdue), and
  `nextBillingDate` becomes the new period end. Older arrears invoices are never re-dated.
  It runs from three places: `PATCH /api/subscribers/:id/status` → active (the "activate now,
  pay later" button), and automatically when a payment or applied credit fully settles a
  *suspended* subscriber's invoice — a partial payment leaves them off. A subscriber whose
  period is paid for and still running keeps their schedule when reactivated.
- **Customer charges are not company expenses.** A one-off thing a customer owes for (router,
  cable, an installation job) is a `Charge` (`models/Charge.ts`) with its own payments and balance.
  It is deliberately never folded into `Invoice.amount`, so the billing cycle, the cutoff rule and
  the period maths are untouched, and **an unpaid charge never disconnects anybody** — service
  follows the monthly invoice only. `Expense` stays what the company itself spends; a charge's
  optional "cost to us" writes one through `recordChargeCost()`.
  A subscriber's outstanding = open invoices + open charges (`chargeBalancesFor()`).
  Money beyond an invoice's balance is pointed at charges explicitly: the payment modal lists the
  customer's open charges, `capAllocations()` (`lib/billing.ts`) shares the extra out in the order
  picked, and whatever is left over becomes credit as before. `/charges` is the list page;
  charges can also be raised and paid from the subscriber page. Charge payments show in the revenue
  series as their own `charges` figure, separate from subscription income.
- Invoice display status (paid / pending / due soon / overdue / void) is derived by
  `getInvoiceDisplayStatus()` in `src/lib/billing.ts` — never store it.
- **No grace period**: `dueDate` always equals `issueDate` (the subscriber's billing day). There is
  no `dueDays` setting — do not reintroduce one. A paid invoice shows the date of its last payment
  (`lastPaymentDate()`) in place of a due date.
- Billing cycles use clamped month addition with a remembered `anchorDay` (see `plan.md`).

## Layout

```
src/
  app/(auth)/        login, forgot-password, reset-password
  app/(app)/         dashboard, subscribers, plans, billing, expenses, categories, revenue, settings
  app/api/           route handlers (mutations, auth, cron)
  components/ui/     reusable UI kit
  components/        feature components (client)
  lib/               db, auth, api (axios), billing, dates, format, validators
  models/            Mongoose models
  server/queries/    server-side read functions
scripts/             seed.ts, reset-password.ts
```

## UI conventions

- Icons: lucide-react only. No images other than base64 logo/avatar uploads.
- Animations: Framer Motion for modals, page/section entrance, sidebar, lists. Keep them subtle (≤ 250ms).
- Dark mode via `class` strategy; use the semantic color tokens defined in `globals.css`
  (`bg-bg`, `bg-surface`, `bg-surface-2`, `bg-surface-3`, `text-fg`, `text-fg-soft`, `text-muted`,
  `border-border`, `border-border-strong`, `text-primary`, `bg-primary-soft`, `text-accent`,
  `bg-accent-soft`, `ring-ring`, `shadow-card`, `shadow-lift`) rather than raw grays.
- Theme is **"Teal & Sand"**: warm paper neutrals, deep teal primary, copper accent. No blue, indigo
  or violet anywhere — use `primary` (teal) or `accent` (copper) instead, and `rose-*` for danger.
- Status badges: green = paid/active, `ink` (neutral) = pending, amber = due soon (≤3 days),
  red = overdue/suspended, gray = void/inactive. Badge tones live in `components/ui/badge.tsx`.
- Everything clickable is `cursor-pointer` (set globally in `globals.css`) and has a hover state.
  Cards lift with `<Card hover>`; table rows use the shared `rowClass` from `components/ui/misc.tsx`.
- **Controls are custom, never native**: `SelectMenu` (`ui/select-menu.tsx`) replaces `<select>`,
  `DateField` / `MonthField` (`ui/date-picker.tsx`) replace `<input type="date"|"month">`.
  Both are built on `usePop` / `PopPanel` (`ui/pop.tsx`), which handles outside-click, Escape and
  flipping the panel above the trigger when space below is tight. Never wrap a popover in a
  container with `overflow-hidden`.
- Filters sit in a `FilterBar` (`ui/url-controls.tsx`): one bordered strip whose segments are
  separated by hairlines, not gaps. `Tabs` renders its own segmented container with an animated pill.
  Every list page uses this same pair — tabs on the left, filter strip on the right: subscribers,
  billing, expenses, plans, categories and the revenue range picker. Filter state lives in the URL
  (`useQueryUpdater`), so server components re-render with it.
