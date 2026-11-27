# CashCompass

**Navigate your money with confidence.**

CashCompass is a personal finance web app. It brings accounts, spending, budgets, savings goals and
recurring payments into one place, shows what is coming next, and produces monthly reports. It works
in English and Khmer and in seven currencies. You can try it immediately in demo mode with no
sign-up and no configuration, or connect your own Supabase project for real accounts.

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

> **Upgrading an existing database?** Apply migrations `000600`, `000700` and `000800` **before**
> running this version in account mode. See [Upgrading](#upgrading-an-existing-database).

![CashCompass: the overview on a computer and a phone](docs/portfolio/covers/cashcompass-cover.png)

## Contents

[Features](#features) · [Stack](#stack) · [Quick start](#quick-start) ·
[Demo mode](#demo-mode) · [Languages](#languages) · [Installing as an app](#installing-as-an-app) ·
[Calculations](#how-figures-are-calculated) · [Supabase setup](#supabase-setup) ·
[Health check](#automated-health-check) · [Architecture](#architecture) ·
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
| **Calendar**             | Month grid and agenda of recorded and scheduled items and goal deadlines, with filters and keyboard navigation                                                                     |
| **Forecast**             | Projected balances for 30, 60 or 90 days, for all accounts or one, with the lowest point and below-zero warnings                                                                   |
| **Analytics**            | Income against expenses, cash flow, category trends, largest expenses and month-over-month comparison                                                                              |
| **Reports**              | Monthly, yearly or custom-period statements with comparisons, accounts, categories, budgets and goals; PDF download in either language                                             |
| **Notifications**        | In-app notices for upcoming payments and renewals, budgets, goals and projected shortfalls; mark read and choose which groups you see                                              |
| **Currencies**           | USD, KHR, EUR, GBP, JPY, THB and SGD, converted with dated rates you enter                                                                                                         |
| **Settings**             | Profile, language and preferences, rates, categories, accounts, notifications, data export and account deletion                                                                    |
| **Accounts and sign-in** | Registration, email confirmation, sign-in, password reset, onboarding and protected pages (needs Supabase)                                                                         |

Light and dark themes, a collapsible sidebar, a mobile tab bar and a quick-add button are included.
Press <kbd>N</kbd> inside the app to add a transaction.

Insights, forecasts and notifications are plain arithmetic over your own records. No model
estimates anything and no external service is involved.

## Stack

| Layer                | Technology                                               |
| -------------------- | -------------------------------------------------------- |
| Framework            | Nuxt 4, Vue 3 (`<script setup>`), strict TypeScript      |
| Server               | Nitro API routes                                         |
| Data, sign-in, files | Supabase: PostgreSQL, Auth, Storage, Row Level Security  |
| Interface            | Nuxt UI 4, Tailwind CSS 4, Lucide icons, Geist typeface  |
| State and utilities  | Pinia, VueUse, date-fns, Big.js                          |
| Charts               | ECharts through vue-echarts                              |
| Languages            | Official Nuxt i18n module, Noto Sans Khmer               |
| PDF reports          | HarfBuzz text shaping and a small PDF writer, in-browser |
| Validation           | Zod, shared by the browser and the server                |
| Quality              | Vitest, ESLint, Prettier, vue-tsc                        |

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
- Every screen works in it, including reports, PDF download, forecast, calendar and notifications.
- Changes are saved in your browser (`localStorage`, key `cashcompass:demo:v1`) and survive reloads.
- It is labelled on screen, and **Reset data** restores the original sample.
- It is separate from account data. Screens talk to one interface, `FinanceRepository`, with a
  browser implementation for the demo and an API implementation for signed-in use.
- Receipts are limited to 400 KB in the demo because browser storage is small.

## Languages

English is the default. Khmer is chosen from the language button on the public pages, or in
**Settings → Preferences**.

- The choice is kept in a cookie (`cc-locale`), per browser. It is independent of your reporting
  currency, and changing it keeps all records.
- Account names, descriptions, notes and your own category names are shown as you typed them.
  Built-in categories are translated.
- Khmer pages write numbers with Western digits and comma grouping, and riel as `16,000៛`. Chrome
  carries no Khmer number or date formats, so this keeps screens and PDFs consistent.
- Messages live in `i18n/locales/<code>/`. A unit test fails if the two languages do not have the
  same keys, or if a server or database error message has no Khmer translation.
- **The Khmer wording has not been reviewed by a native speaker.** Please read it before relying on
  it.

## Installing as an app

CashCompass ships a web app manifest and icons, so supporting browsers can install it on a computer
or phone. It then opens in its own window.

- The service worker is registered only in a production build, and needs HTTPS (or `localhost`).
- It stores three public files: an offline page, the icon and the favicon. It does **not** store
  pages, API responses, sign-in details or financial data.
- Without a connection you see the offline page. The app itself, including the demo, does not open
  offline.
- If you change one of those three files, change the cache name in `public/sw.js`.

## How figures are calculated

### Money

- Amounts are stored as `numeric(19,4)` and handled in JavaScript as decimal strings with
  [Big.js](https://github.com/MikeMcl/big.js), never as floating-point numbers.
- Balances and goal totals are always calculated from records, never stored.
- A transfer is one record, so it never counts as income or expense.
- A credit card balance that you owe is negative and is listed as a liability.
- Adding to a savings goal earmarks money you already hold. It creates no expense.
- An archived account counts in history up to the day it was archived, and not afterwards.

### Exchange rates

- You enter every rate. Nothing is fetched.
- A rate applies from its start date until a later rate for the same pair starts. An undated
  **opening** rate covers dates that no dated rate does.
- Income, expenses and budgets use the rate in force on each transaction's date. Current balances
  use today's rate. A rate works in both directions.
- **Add** a new rate to record a change. **Correcting** a rate changes every result it covers.
- Rates saved before this version became opening rates, so earlier results did not change. No
  historical rates were invented.
- When no rate applies, the amount is left out of totals and the screen says so.

### Forecast

- Starts from today's balances, then adds transactions you dated in the future and occurrences of
  active schedules. Nothing is estimated from past spending.
- An occurrence already recorded is not counted again. An overdue one counts today.
- Schedules that are paused, ended or on archived accounts are ignored.
- Transfers are included only when entered with a future date.
- Today's exchange rates are used for the whole period.
- A below-zero warning covers the combined balance and non-credit accounts.

### Reports

- A running period stops at today.
- The opening balance is the end of the previous day. Any change that is not income or expense
  (exchange rates, transfers, archiving) is shown separately.
- Budgets are compared over the whole months the period touches.

### Notifications

Notices are worked out from your records when the app is open: payments due within 3 days,
subscription renewals within 7, budgets at 80% or over, goals reached or due within 14 days, and
balances projected below zero within 30 days. Only what you have read and switched off is saved.
Nothing is sent by email, text or push.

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

#### Upgrading an existing database

If you applied an earlier version's migrations, apply only the new ones, in order, with
`npx supabase db push` or the SQL editor:

| File                                       | Change                                                        |
| ------------------------------------------ | ------------------------------------------------------------- |
| `20261127000600_exchange_rate_history.sql` | Adds a start date to exchange rates. Existing rates keep none |
| `20261127000700_privilege_hardening.sql`   | Removes database privileges the app never uses                |
| `20261127000800_notifications.sql`         | Adds read notices and the choice of notification groups       |

They change no existing rows and are safe to run more than once. Back up first, as for any schema
change. There are no new environment variables.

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
5. Set a budget, a goal, an exchange rate, and a second rate for the same pair with a later date.
6. Import a CSV file and export it again.
7. Download a report PDF, open the calendar and forecast, and mark a notification read.
8. Register a second user and confirm that neither can see the other's records.
9. Sign out, reset the password, then delete a test account from **Settings → Security**.

After changing the schema, regenerate the types:

```bash
npx supabase gen types typescript --linked > shared/types/database.types.ts
```

The checked-in file types money columns as `string`. Compare after regenerating.

## Automated health check

Supabase [pauses Free plan projects that show low activity over seven days](https://supabase.com/docs/guides/platform/free-project-pausing).
To reduce that risk, a GitHub Actions workflow reads one record from your database once a day. It
runs on GitHub, so it needs neither the app nor a Vercel deployment, and it installs nothing.

| Part                                                                                                          | File                                                  |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| A `health_check` table holding the single value `id = 1`. Anonymous requests can read it and cannot change it | `supabase/migrations/20261127000500_health_check.sql` |
| A scheduled job that sends one `GET` request with `curl` and fails if the record is not returned              | `.github/workflows/supabase-keep-alive.yml`           |

It runs at `0 0 * * *`: 00:00 UTC, 07:00 in Cambodia.

### 1. Apply the SQL migration

Use the same method as for the [other migrations](#2-apply-the-database-migrations):

- **Supabase CLI:** `npx supabase db push`
- **SQL editor:** paste the contents of `supabase/migrations/20261127000500_health_check.sql` and
  run it. It is safe to run again.

### 2. Add the GitHub secrets

In the repository, open **Settings → Secrets and variables → Actions → New repository secret**:

| Secret         | Value                                                 |
| -------------- | ----------------------------------------------------- |
| `SUPABASE_URL` | Your project URL, `https://<project-ref>.supabase.co` |
| `SUPABASE_KEY` | The **publishable** key, or the legacy **anon** key   |

These are the same values as `NUXT_PUBLIC_SUPABASE_URL` and `NUXT_PUBLIC_SUPABASE_KEY`, under
shorter names. GitHub does not read your local `.env`. Never use a secret or `service_role` key; the
workflow refuses them.

### 3. Enable GitHub Actions

1. Commit and push both files to the **default branch**. Schedules run only from that branch.
2. Open **Settings → Actions → General** and check that Actions are allowed. For a repository in an
   organization, the organization's Actions settings must allow it too.
3. If the **Actions** tab asks you to enable workflows, as it does in a fork, enable them.

The workflow names no account or repository, so it works under a personal account or an
organization. Secrets do not move with a repository you recreate elsewhere; add them again.

### 4. Run it the first time

Open **Actions → Supabase keep-alive → Run workflow**, choose the default branch and confirm. A
successful run is green and its summary reads **Passed**.

With the [GitHub CLI](https://cli.github.com):

```bash
gh workflow run supabase-keep-alive.yml
gh run list --workflow supabase-keep-alive.yml
```

### 5. Verify scheduled runs

After the next 00:00 UTC, the workflow's run list should contain a green run triggered by
**schedule**. It may start late. GitHub sends notifications about scheduled runs to the user who
last changed the `cron` line, according to that user's notification settings. Check the list now and
then, because a run that never starts produces no failure.

### Troubleshooting

| Message or symptom                                            | What to do                                                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `missing repository secret(s)`                                | Add the named secrets, with exactly those names                                                      |
| `SUPABASE_URL must be your project URL`                       | Use the `https://` project address, not a placeholder or dashboard link                              |
| `SUPABASE_KEY is still the placeholder` or `a privileged key` | Use the publishable or anon key                                                                      |
| `curl exit code 6`                                            | The host was not found. Check the URL and that the project still exists                              |
| `curl exit code 28`, or another code                          | Network problem or no answer in time. Check the project, then run the workflow again                 |
| `HTTP 401` or `403`                                           | Check the key belongs to this project. With code `42501`, run the migration                          |
| `HTTP 404`, often code `PGRST205`                             | The table is not visible. Run the migration and check the URL. Just after creating it, wait a minute |
| `HTTP 200, but the health_check record was not returned`      | Run the migration again to restore the row and its read policy                                       |
| `HTTP 540`                                                    | The project is paused. Resume it in the Supabase dashboard, then run the workflow                    |
| `HTTP 402` or another `5xx`                                   | Check the project dashboard and [status.supabase.com](https://status.supabase.com)                   |
| The workflow is not listed, or never runs                     | Check it is on the default branch, and that Actions and the workflow are enabled                     |

### Usage

- About 30 scheduled requests a month (one a day), plus any manual runs.
- Each request reads one tiny row and writes nothing. The response body is about 10 bytes, so
  database load and bandwidth are negligible.
- Standard runners are free for public repositories. A private repository uses its plan's included
  Actions minutes, so allow for about one minute per run.

### Health check limitations

- **It does not guarantee the project stays active.** Supabase says that, typically,
  [a few user requests each day](https://supabase.com/docs/guides/platform/free-project-pausing)
  over the previous week is enough. This sends one. If Supabase emails a pause warning, open the
  project in the dashboard, and consider a more frequent schedule such as `0 0,8,16 * * *`.
- GitHub may disable scheduled workflows in a **public** repository after 60 days without
  repository activity. Re-enable the workflow in the **Actions** tab.
- Scheduled runs can be delayed or occasionally missed. A failed check is not retried until the
  next day.
- It cannot resume a project that is already paused. The check fails, and you may need to restore
  the project manually in the dashboard.
- The `health_check` row is public to anyone holding the publishable key. It contains nothing
  private.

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
  composables/    app mode, repository, dialogs, filters, language
  layouts/        public, sign-in and application shells
  middleware/     route protection
  pages/          routes
  plugins/        language choice, service worker registration
  repositories/   demo and API data access
  stores/         Pinia finance store
server/
  api/            one file per endpoint
  middleware/     security headers, origin check, rate limit
  services/       database operations
  utils/          session handling, errors, file inspection
i18n/locales/     English and Khmer messages
shared/
  finance/        pure financial logic
  report/ pdf/    report layout and PDF writing
  demo/           demo engine and sample data
  schemas/        Zod schemas
  types/          domain and database types
supabase/         migrations and optional seed
.github/          daily Supabase health check
tests/            unit tests and database checks
public/           icons, manifest, service worker, offline page
docs/portfolio/   screenshots, covers, demo media and PORTFOLIO.md
```

## Database

| Table                                    | Holds                                                                |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `profiles`                               | Display name and onboarding state, one per user                      |
| `user_preferences`                       | Reporting currency, theme, date format, budget default, muted groups |
| `accounts`                               | Accounts and opening balances                                        |
| `categories`                             | Income and expense categories                                        |
| `transactions`                           | Income, expenses and the sending side of transfers                   |
| `transfers`                              | The receiving account and amount of a transfer                       |
| `budgets`                                | Monthly limits, overall or per category                              |
| `savings_goals`, `savings_contributions` | Goals and their allocation history                                   |
| `recurring_transactions`                 | Schedules                                                            |
| `exchange_rates`                         | Manual rates per currency pair, each with an optional start date     |
| `notification_reads`                     | Which notices a user has read                                        |
| `health_check`                           | One static value read by the daily health check; holds no user data  |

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

- Row Level Security is enabled on every table. Anonymous visitors can read only the single
  `health_check` value used by the [health check](#automated-health-check), and nothing else.
- Requests use the signed-in user's own Supabase client, so the database enforces ownership. No
  service-role key exists in the project.
- The user's identity comes from the verified session, never from the request body.
- JSON bodies and query strings are validated with Zod, and uploads are checked as described
  below. Database errors are replaced with safe messages,
  and logs record where a request failed without its contents.
- State-changing requests from other origins are refused, as are bodies over 5 MB or without a
  declared length.
- Privileges the app never uses, including `TRUNCATE` (which Row Level Security does not cover), are
  revoked.
- API responses are marked `private, no-store`, and the service worker never stores them.
- Requests are [rate limited](#rate-limits).
- Receipts go to a private bucket under the owner's folder. The server checks the file's actual
  bytes (JPEG, PNG, WebP or PDF, 4 MB maximum) and issues links that expire after 60 seconds.
- CSV export neutralises spreadsheet formulas in text fields.
- Deleting an account requires typing `DELETE` and entering the password again. It removes receipts
  and then the sign-in record, which removes all owned rows. This uses one narrowly scoped
  `security definer` database function that can only delete the caller.
- Responses set `nosniff`, frame denial, referrer, permissions and a limited content security policy,
  plus HSTS in production.

### Rate limits

| Scope                         | Limit                                                                 |
| ----------------------------- | --------------------------------------------------------------------- |
| Per signed-in user            | 600 reads and 180 writes a minute; 30 uploads, 20 exports, 10 imports |
| Per user, deleting an account | 5 attempts in 15 minutes                                              |
| Per client address            | 300 requests a minute; 20 for sensitive endpoints, per endpoint       |

The counters live in the memory of one server instance. They reset on restart and are not shared, so
on serverless hosting the real limit is higher. The address comes from `X-Forwarded-For`, which a
client can forge unless your proxy overwrites it; the per-user limits do not depend on it. Sign-in
and password requests go straight to Supabase and use its own limits. For strict limits, add
platform rules or a shared limiter.

This project has not had an independent security review.

## Testing

```bash
npm run test       # 152 unit tests
npm run test:db    # 56 database checks
```

Unit tests cover balances and income and expense totals, transfers, budgets, savings, current and
historical currency conversion, recurring schedules, calendar, forecast, notifications, reports and
PDF output, translations, duplicate detection, validation, CSV handling, the demo engine, the
service worker and server helpers.

`test:db` needs a local PostgreSQL 15 or later and a superuser connection through the usual `PG*`
variables. It creates a temporary database, applies every migration over small stand-ins for
Supabase's `auth` and `storage` schemas, checks ownership isolation and integrity rules, then drops
the database.

### What is verified

| Checked locally                                                                         | Needs your Supabase project or a person                 |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Type check, lint and formatting                                                         | Registration, confirmation, sign-in and password reset  |
| Unit tests                                                                              | Sessions and protected pages with a real user           |
| Migrations, upgrade from the first version, and ownership isolation on plain PostgreSQL | Migrations on Supabase itself                           |
| Production build; no console or hydration errors in the pages visited                   | Every account-mode API request, end to end              |
| Demo workflows, desktop and phone layouts, both themes, in Chrome                       | Receipt upload, viewing and removal in Storage          |
| Khmer screens and PDF layout in Chrome                                                  | Khmer wording, by a native speaker                      |
| Installability and the offline page in desktop Chrome                                   | Installing on real iPhone and Android devices           |
| Automated accessibility rules (axe) on the main screens                                 | Screen readers and a manual accessibility review        |
| API answers `503` when unconfigured                                                     | Account deletion and email delivery                     |
| Health-check migration, and its workflow script against a local stand-in                | The health check on GitHub Actions against your project |

Account-mode code is type checked and its database side is tested directly, but it has never talked
to a running Supabase service. Expect to fix issues on first connection. Safari and Firefox have not
been tested.

The accessibility scan reports one rule it still does not pass, `label-content-name-mismatch` (an
experimental rule): the account menu is labelled “Account menu” while showing initials, and each
calendar day is labelled with its date and item count, not the item titles drawn inside it.

## Deploying later

Nothing is deployed and no infrastructure exists. When you are ready for Vercel with Supabase:

1. Create a production Supabase project and apply the migrations.
2. Import the repository into Vercel. Nitro detects Vercel at build time.
3. Choose a Node.js version that satisfies `engines` in `package.json`.
4. Set the three environment variables, with `NUXT_PUBLIC_SITE_URL` set to the public address.
5. Add the production redirect URLs and a custom SMTP provider in Supabase.
6. Replace or supplement the in-memory [rate limiter](#rate-limits).
7. Repeat the checks in [step 5](#5-check-it-works).

To run the built server yourself:

```bash
npm run build
node --env-file=.env .output/server/index.mjs
```

## Known limitations

- Account mode has not been verified against a live Supabase project.
- [Rate limits](#rate-limits) are kept in memory, per server instance.
- Exchange rates are entered by hand.
- Forecasts include only future-dated entries and schedules, so everyday spending that is not
  entered ahead makes real balances lower than projected.
- Recurring payments are recorded, and notifications appear, only when the app is used.
- Offline, only an explanation page is shown.
- The language choice is remembered per browser, not per account.
- Khmer wording needs review by a native speaker.
- CSV import flags rows that match already recorded transactions. Identical rows inside one file are
  all kept, because repeated purchases can be real.
- A CSV import is limited to 2,000 rows.
- Email links must be opened in the browser that requested them.
- There is no bank connection or shared household access.
- Two JavaScript files are larger than 500 kB before compression: the application core (about
  255 kB compressed) and the chart library (about 185 kB compressed, loaded where charts appear).
- There are no automated browser tests in the repository.

## Screenshots

All captured from the running app in demo mode. Every name and amount is fictional. The exported PDF
image shows real report pages laid out on a plain background.

![Short demo: balance chart, adding a transaction and the forecast](docs/portfolio/demo/cashcompass-demo.gif)

[Watch the full demo video](docs/portfolio/demo/cashcompass-demo.mp4) (39 seconds, no sound). Covers,
originals and notes for a portfolio site are in [`docs/portfolio/`](docs/portfolio/PORTFOLIO.md).

![Landing page](docs/portfolio/screenshots/01-landing-page.webp)

| Overview, light                                                  | Overview, dark                                                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Overview, light](docs/portfolio/screenshots/02-dashboard.webp) | ![Overview, dark](docs/portfolio/screenshots/13-dark-dashboard.webp) |

| Transactions                                                     | Accounts                                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| ![Transactions](docs/portfolio/screenshots/03-transactions.webp) | ![Accounts](docs/portfolio/screenshots/04-accounts.webp) |

| Budgets                                                | Savings goals                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| ![Budgets](docs/portfolio/screenshots/05-budgets.webp) | ![Savings goals](docs/portfolio/screenshots/06-savings-goals.webp) |

| Analytics                                                  | Recurring payments                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Analytics](docs/portfolio/screenshots/07-analytics.webp) | ![Recurring payments](docs/portfolio/screenshots/08-recurring-payments.webp) |

| Cash flow forecast                                                           | Financial calendar                                                           |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Cash flow forecast](docs/portfolio/screenshots/09-cash-flow-forecast.webp) | ![Financial calendar](docs/portfolio/screenshots/10-financial-calendar.webp) |

| Financial reports                                                          | Exported PDF pages                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Financial reports](docs/portfolio/screenshots/11-financial-reports.webp) | ![Exported PDF pages](docs/portfolio/screenshots/15-pdf-export.webp) |

| Notifications                                                      | Overview in Khmer                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| ![Notifications](docs/portfolio/screenshots/12-notifications.webp) | ![Overview in Khmer](docs/portfolio/screenshots/14-khmer-dashboard.webp) |

### Mobile

<p>
  <img src="docs/portfolio/mobile/01-mobile-home.png" alt="Landing page on a phone" width="190">
  <img src="docs/portfolio/mobile/02-mobile-dashboard.png" alt="Overview on a phone" width="190">
  <img src="docs/portfolio/mobile/03-mobile-transactions.png" alt="Transactions on a phone" width="190">
  <img src="docs/portfolio/mobile/04-mobile-budgets.png" alt="Budgets on a phone" width="190">
  <img src="docs/portfolio/mobile/05-mobile-calendar.png" alt="Calendar on a phone" width="190">
</p>
