# CashCompass

**Navigate your money with confidence.**

CashCompass is a personal finance web app. It brings accounts, spending, budgets, savings goals and
recurring payments into one place, in seven currencies. You can try it immediately in demo mode with
no sign-up and no configuration, or connect your own Supabase project for real accounts.

![Nuxt](https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxt&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-3-4FC08D?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_·_Auth_·_Storage-3FCF8E?logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)

> **Status.** Demo mode, the production build, the unit tests and the database migrations (on a plain
> PostgreSQL server with Supabase stand-ins) have been verified locally. Sign-up, sign-in, file
> storage and every account-mode request have **not** been run against a real Supabase project.
> See [What is verified](#what-is-verified).

![Overview in light mode](docs/screenshots/overview-light.png)

## Contents

[Features](#features) · [Stack](#stack) · [Quick start](#quick-start) ·
[Demo mode](#demo-mode) · [Supabase setup](#supabase-setup) · [Architecture](#architecture) ·
[Project structure](#project-structure) · [Database](#database) · [Security](#security) ·
[Testing](#testing) · [Deploying later](#deploying-later) · [Limitations](#known-limitations) ·
[Screenshots](#screenshots)

## Features

| Area                     | What it does                                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**             | Net balance with its history, income, expenses, cash flow, savings rate, budget use, spending by category, upcoming payments and written insights, filtered by period              |
| **Transactions**         | Create, edit, duplicate and delete income, expenses and transfers; receipts; search, filters, sorting and pagination; CSV import with a preview and duplicate warnings; CSV export |
| **Accounts**             | Cash, bank, savings, credit card, digital wallet and other; assets and liabilities shown separately; archive and restore                                                           |
| **Categories**           | Default income and expense categories plus your own, with icons and colours; archive and restore                                                                                   |
| **Budgets**              | Overall and per-category monthly limits, warning at 80% and over budget above 100%, copy from last month                                                                           |
| **Savings goals**        | Targets, optional dates, contributions and withdrawals with history, suggested monthly amount                                                                                      |
| **Recurring**            | Daily, weekly, monthly and yearly schedules, subscriptions, pause and resume, recorded without duplicates                                                                          |
| **Analytics**            | Income against expenses, cash flow, category trends, largest expenses and month-over-month comparison                                                                              |
| **Currencies**           | USD, KHR, EUR, GBP, JPY, THB and SGD, converted with rates you enter                                                                                                               |
| **Settings**             | Profile, preferences, rates, categories, accounts, data export and account deletion                                                                                                |
| **Accounts and sign-in** | Registration, email confirmation, sign-in, password reset, onboarding and protected pages (needs Supabase)                                                                         |

Light and dark themes, a collapsible sidebar, a mobile tab bar and a quick-add button are included.
Press <kbd>N</kbd> inside the app to add a transaction.

Insights are plain arithmetic over your own records. There are no predictions and no external
services involved.

### Money rules

- Amounts are stored as `numeric(19,4)` and handled in JavaScript as decimal strings with
  [Big.js](https://github.com/MikeMcl/big.js), never as floating-point numbers.
- Balances and goal totals are always calculated from records, never stored.
- A transfer is one record, so it never counts as income or expense.
- A credit card balance that you owe is negative and is listed as a liability.
- Adding to a savings goal earmarks money you already hold. It creates no expense.
- Exchange rates are entered by you and used directly or inverted. The current rate also applies to
  past records. When a rate is missing, the affected amounts are left out and the screen says so.

## Stack

| Layer                | Technology                                              |
| -------------------- | ------------------------------------------------------- |
| Framework            | Nuxt 4, Vue 3 (`<script setup>`), strict TypeScript     |
| Server               | Nitro API routes                                        |
| Data, sign-in, files | Supabase: PostgreSQL, Auth, Storage, Row Level Security |
| Interface            | Nuxt UI 4, Tailwind CSS 4, Lucide icons, Geist typeface |
| State and utilities  | Pinia, VueUse, date-fns, Big.js                         |
| Charts               | ECharts through vue-echarts                             |
| Validation           | Zod, shared by the browser and the server               |
| Quality              | Vitest, ESLint, Prettier, vue-tsc                       |

## Quick start

You need **Node.js 22.22.3 or later in the 22 line, 24.15 or later in the 24 line, or 26+**
(check with `node -v`).

```bash
npm install
npm run dev
```

Open <http://localhost:3000> and choose **Explore the demo**.

### Commands

| Command                                   | Purpose                                             |
| ----------------------------------------- | --------------------------------------------------- |
| `npm run dev`                             | Development server                                  |
| `npm run build`                           | Production build into `.output/`                    |
| `npm run preview`                         | Serve the production build locally                  |
| `npm run typecheck`                       | Type-check the whole project                        |
| `npm run lint` / `npm run lint:fix`       | ESLint                                              |
| `npm run format` / `npm run format:check` | Prettier                                            |
| `npm run test` / `npm run test:watch`     | Unit tests                                          |
| `npm run test:db`                         | Migration and security checks on a local PostgreSQL |

## Demo mode

Demo mode runs the whole product on fictional sample data.

- It needs no Supabase project and sends no financial data anywhere.
- Changes are saved in your browser (`localStorage`, key `cashcompass:demo:v1`) and survive reloads.
- It is labelled on screen, and **Reset data** restores the original sample.
- It is separate from account data. Screens talk to one interface, `FinanceRepository`, with a
  browser implementation for the demo and an API implementation for signed-in use.
- Receipts are limited to 400 KB in the demo because browser storage is small.

## Supabase setup

Skip this section if you only want the demo.

### 1. Create a project and configure the environment

Create a project in the [Supabase dashboard](https://supabase.com/dashboard), then:

```bash
cp .env.example .env
```

| Variable                   | Value                                                   |
| -------------------------- | ------------------------------------------------------- |
| `NUXT_PUBLIC_SUPABASE_URL` | Your project URL (`https://<project-ref>.supabase.co`)  |
| `NUXT_PUBLIC_SUPABASE_KEY` | The **publishable** key, or the legacy **anon** key     |
| `NUXT_PUBLIC_SITE_URL`     | Where the app runs, for example `http://localhost:3000` |

`SUPABASE_URL` and `SUPABASE_KEY` are also accepted when running `dev` or `build`. The
`NUXT_PUBLIC_` names are recommended because a built server can read them at start-up.

**Never** put a secret or `service_role` key in this project. The app does not use one. `.env` is
ignored by git. While the values are missing or still placeholders, the app makes no connection to
Supabase, sign-in forms explain what is missing, and the API answers `503`.

### 2. Apply the database migrations

With the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started):

```bash
npx supabase init          # creates supabase/config.toml; keeps the existing migrations
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Or paste each file in `supabase/migrations/` into the dashboard's SQL editor, in filename order.

The migrations create the tables, Row Level Security policies, database functions and the private
`receipts` storage bucket. New users receive default categories automatically.

### 3. Configure authentication

In **Authentication → URL Configuration**:

- Site URL: `http://localhost:3000`
- Redirect URLs: `http://localhost:3000/confirm` and `http://localhost:3000/reset-password`

Add the same two paths for your production address when you have one.

Email confirmation and password reset depend on email delivery. Supabase's built-in sender is meant
for testing: it
[only delivers to members of your project's team and is heavily rate limited](https://supabase.com/docs/guides/auth/auth-smtp).
Set up your own SMTP provider before other people sign up.

Open email links in the **same browser** that requested them.

### 4. Optional sample data

`supabase/seed.sql` adds development records for one user. Register a throwaway account, put its
email address in the file, then run it in the SQL editor. Never run it against real records.

### 5. Check it works

Run through this list once on your project:

1. Register, confirm the email and complete onboarding.
2. Add an expense and a transfer, then check both account balances.
3. Upload a receipt, open it and delete the transaction.
4. Create a recurring payment that starts in the past and confirm each date appears once.
5. Set a budget, a goal and an exchange rate.
6. Import a CSV file and export it again.
7. Register a second user and confirm that neither can see the other's records.
8. Sign out, reset the password, then delete a test account from **Settings → Security**.

After changing the schema, regenerate the types:

```bash
npx supabase gen types typescript --linked > shared/types/database.types.ts
```

The checked-in file types money columns as `string`. Compare after regenerating.

## Architecture

```text
 Browser (Vue screens, Pinia store)
        │
        ▼
 FinanceRepository ───────────────┐
        │ demo mode               │ account mode
        ▼                         ▼
 localStorage              Nitro API (/api/**)
                             session check → Zod → service
                                  │  the signed-in user's own Supabase client
                                  ▼
                           Supabase: Postgres + RLS · Auth · private Storage

 shared/  money, ledger, budgets, savings, recurring, currency, CSV and
          validation rules, used by the browser, the server and the tests
```

- **One set of rules.** Calculations and validation live in `shared/`, so demo and account mode
  behave the same way.
- **Atomic writes.** Saving transfers, importing, recording scheduled payments, onboarding and
  copying budgets run as database functions that succeed or fail as a whole.
- **Rendering.** The landing and sign-in pages are server rendered. `/app/**`, onboarding and the
  email-link pages render in the browser.

## Project structure

```text
app/
  components/     interface, grouped by feature
  composables/    app mode, repository, dialogs, filters
  layouts/        public, sign-in and application shells
  middleware/     route protection
  pages/          routes
  repositories/   demo and API data access
  stores/         Pinia finance store
server/
  api/            one file per endpoint
  middleware/     security headers, origin check, rate limit
  services/       database operations
  utils/          session handling, errors, file inspection
shared/
  finance/        pure financial logic
  demo/           demo engine and sample data
  schemas/        Zod schemas
  types/          domain and database types
supabase/         migrations and optional seed
tests/            unit tests and database checks
public/brand/     logo and icons
docs/screenshots/
```

## Database

| Table                                    | Holds                                                  |
| ---------------------------------------- | ------------------------------------------------------ |
| `profiles`                               | Display name and onboarding state, one per user        |
| `user_preferences`                       | Reporting currency, theme, date format, default budget |
| `accounts`                               | Accounts and opening balances                          |
| `categories`                             | Income and expense categories                          |
| `transactions`                           | Income, expenses and the sending side of transfers     |
| `transfers`                              | The receiving account and amount of a transfer         |
| `budgets`                                | Monthly limits, overall or per category                |
| `savings_goals`, `savings_contributions` | Goals and their allocation history                     |
| `recurring_transactions`                 | Schedules                                              |
| `exchange_rates`                         | One manual rate per currency pair                      |

Views `account_balances` and `transaction_feed` run with the caller's permissions.

Relationships use composite foreign keys that include `user_id`, so a record cannot point at another
person's account, category or goal. Database triggers also enforce valid transfers, non-negative
goal balances and fixed currencies once records exist.

### Recurring payments

Due payments are recorded when the app is opened or a schedule is saved. The operation is safe to
repeat: the schedule row is locked, its next date is compared, and a unique index allows each
occurrence only once. At most 400 occurrences per schedule are recorded in one run. Resuming a
paused schedule skips the dates missed while paused.

**Running it on a timer (not implemented).** To record payments while nobody has the app open, add a
daily job with Vercel Cron or Supabase Cron that calls a new server route. The route would reuse
`dueOccurrences` and `apply_recurring`. The existing `/api/recurring/process` needs a signed-in
session, so a job has no way to call it. A job that works across users would need a secret key: keep
it server-only, protect the route with its own secret, and limit that key to this one task.

## Security

- Row Level Security is enabled on every table; anonymous visitors have no access.
- Requests use the signed-in user's own Supabase client, so the database enforces ownership. No
  service-role key exists in the project.
- The user's identity comes from the verified session, never from the request body.
- JSON bodies and query strings are validated with Zod, and uploads are checked as described
  below. Database errors are replaced with safe messages,
  and logs record where a request failed without its contents.
- State-changing requests from other origins are refused. Requests are rate limited, more tightly
  for onboarding, account deletion, receipt, import and export endpoints.
- Receipts go to a private bucket under the owner's folder. The server checks the file's actual
  bytes (JPEG, PNG, WebP or PDF, 4 MB maximum) and issues links that expire after 60 seconds.
- CSV export neutralises spreadsheet formulas in text fields.
- Deleting an account requires typing `DELETE` and entering the password again. It removes receipts
  and then the sign-in record, which removes all owned rows. This uses one narrowly scoped
  `security definer` database function that can only delete the caller.
- Responses set `nosniff`, frame denial, referrer, permissions and a limited content security policy,
  plus HSTS in production.

This project has not had an independent security review.

## Testing

```bash
npm run test       # 77 unit tests
npm run test:db    # 41 database checks
```

Unit tests cover balances and income and expense totals, transfers, budgets, savings, currency
conversion, recurring schedules, duplicate detection, validation, CSV handling, the demo engine and
server helpers.

`test:db` needs a local PostgreSQL 15 or later and a superuser connection through the usual `PG*`
variables. It creates a temporary database, applies every migration over small stand-ins for
Supabase's `auth` and `storage` schemas, checks ownership isolation and integrity rules, then drops
the database.

### What is verified

| Checked locally                                                         | Needs your Supabase project                            |
| ----------------------------------------------------------------------- | ------------------------------------------------------ |
| Type check, lint and formatting                                         | Registration, confirmation, sign-in and password reset |
| Unit tests                                                              | Sessions and protected pages with a real user          |
| Migrations, ownership isolation and integrity rules on plain PostgreSQL | Migrations on Supabase itself                          |
| Production build and security headers                                   | Every account-mode API request, end to end             |
| Demo workflows, desktop and mobile layouts, both themes, in Chrome      | Receipt upload, viewing and removal in Storage         |
| API answers `503` when unconfigured                                     | Account deletion and email delivery                    |

Account-mode code is type checked, and its query column lists were checked against the migrated
schema, but it has never talked to a running Supabase service. Expect to fix issues on first
connection. Safari, Firefox, real mobile devices and screen readers have not been tested.

## Deploying later

Nothing is deployed and no infrastructure exists. When you are ready for Vercel with Supabase:

1. Create a production Supabase project and apply the migrations.
2. Import the repository into Vercel. Nitro detects Vercel at build time.
3. Choose a Node.js version that satisfies `engines` in `package.json`.
4. Set the three environment variables, with `NUXT_PUBLIC_SITE_URL` set to the public address.
5. Add the production redirect URLs and a custom SMTP provider in Supabase.
6. Replace or supplement the in-memory rate limiter.
7. Repeat the checks in [step 5](#5-check-it-works).

To run the built server yourself:

```bash
npm run build
node --env-file=.env .output/server/index.mjs
```

## Known limitations

- Account mode has not been verified against a live Supabase project.
- The rate limiter is kept in memory, per server instance, and relies on the client address supplied
  by the hosting proxy. Serverless hosting needs a shared limiter or platform rules.
- Past records are converted at today's exchange rate. There is no rate history or automatic rates.
- CSV import flags rows that match already recorded transactions. Identical rows inside one file are
  all kept, because repeated purchases can be real.
- A CSV import is limited to 2,000 rows.
- Recurring payments are only recorded when the app is used.
- Email links must be opened in the browser that requested them.
- There is no bank connection, shared household access, offline mode or translation.
- The build warns that some JavaScript chunks are larger than 500 kB.
- There are no automated browser tests in the repository.

## Screenshots

All captured from the running app in demo mode. Every name and amount is fictional.

| Light                                                      | Dark                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------- |
| ![Landing page, light](docs/screenshots/landing-light.png) | ![Landing page, dark](docs/screenshots/landing-dark.png) |
| ![Overview, light](docs/screenshots/overview-light.png)    | ![Overview, dark](docs/screenshots/overview-dark.png)    |
| ![Analytics, light](docs/screenshots/analytics-light.png)  | ![Analytics, dark](docs/screenshots/analytics-dark.png)  |

| Transactions                                             | Accounts                                         |
| -------------------------------------------------------- | ------------------------------------------------ |
| ![Transactions](docs/screenshots/transactions-light.png) | ![Accounts](docs/screenshots/accounts-light.png) |

| Budgets                                        | Savings goals                                      |
| ---------------------------------------------- | -------------------------------------------------- |
| ![Budgets](docs/screenshots/budgets-light.png) | ![Savings goals](docs/screenshots/goals-light.png) |

![Recurring payments](docs/screenshots/recurring-light.png)

### Mobile

<p>
  <img src="docs/screenshots/overview-mobile.png" alt="Overview on a phone" width="260">
  <img src="docs/screenshots/transactions-mobile.png" alt="Transactions on a phone" width="260">
  <img src="docs/screenshots/budgets-mobile.png" alt="Budgets on a phone" width="260">
</p>
