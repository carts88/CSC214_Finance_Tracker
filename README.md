# CSC214 Finance Tracker

A TypeScript and React finance tracker built with TanStack Start and Router.
Database queries use Neon Postgres, and authentication uses Neon Auth.

## Run locally

```bash
npm install
npm run dev
```

The development server runs on port `3000`. Configure local environment values
in `.env.local` (copy `.env.example` for the list of variables); never commit
that file or paste its secrets into source code.

To build the production bundle and open a local production preview, run
`npm run build`. The terminal prints a clickable URL (normally
`http://127.0.0.1:4173/`) and keeps the preview server running until you stop it
with Ctrl+C.

## Project layout

```text
db/
  init.sql                  Complete database schema (run with npm run db:init)
  run-sql.mjs               Runs a SQL file in db/ against DATABASE_URL
src/
  routes/                   File-based TanStack routes and route layouts
  components/
    <feature>/              Feature-specific UI, such as goals or dashboard
    ui/                     Reusable primitive components
    form/                   Reusable form controls
    common/                 Shared components not tied to one feature
  hooks/
    <feature>/              Feature-specific React Query hooks
    auth/                   Authentication-specific React hooks
  database/
    <feature>/               Queries, schemas, and server functions by domain
    client.ts               Server-only Neon database client
    schemas.recurrence.ts   Recurrence types shared by incomes and expenses
  integrations/             Third-party library adapters and integrations
  lib/
    auth/                   Authentication clients, middleware, and helpers
    utils/                  Shared formatting and domain-independent helpers
    cn.ts                   Shared Tailwind class-name utility
neon.ts                     Neon CLI configuration
```

For example, the Goals feature keeps database queries in
`src/database/goals/queries.goals.ts`, its validation schema alongside them,
server functions in `src/database/goals/server-fn/`, UI in
`src/components/goals/`, data hooks in `src/hooks/goals/`, and its route in
`src/routes/goals-management/`.

Keep route entry points in `src/routes/`; put reusable page UI in
`src/components/`. Add feature-specific queries, hooks, and components to the
matching feature folder rather than placing them at the top level.

## Implemented features

- Personal and business finance accounts, including account-member roles and
  starting cash balances.
- Income, expenses, assets, loans, subscriptions, and savings goals, with
  dashboard summaries and net-worth calculations.
- Recurring savings plans using a fixed monthly amount or a percentage of
  recurring income. Contributions are recorded when the goals page loads.
- Currency, light/dark theme, font-size, and font-family preferences.
- Signup phone number plus optional age and address, editable later in Settings.
- JSON backup download and non-destructive restore into newly created account
  copies. Restored business copies belong to the importing user; members and
  preferences aren't restored. Printable reports can be saved as PDF through
  the browser's print dialog.
- Business account invitations using expiring, copyable links. The recipient
  must sign in or register with the invited email; invitations are not emailed
  automatically.
- Form validation for password complexity at signup, and a limit of 3 active
  loans per account.

The app does not currently provide bank syncing, offline editing, a scheduled
background job for savings contributions, or PDF generation independent of the
browser. Password complexity is checked in the signup UI; authoritative password
policy and 2FA must be configured in the authentication provider. Deleting a
business account is supported, but fully deleting a user's authentication
identity depends on provider capabilities.

## Database setup

`db/init.sql` defines the complete schema. Subscriptions and loan payments are
stored as expenses, and a trigger limits each account to 3 active loans.

Enable Neon Auth on the Neon project first (the schema references its
`neon_auth."user"` table), then, with `DATABASE_URL` set in `.env.local`, run
it once on an empty database:

```bash
npm run db:init
```

## Important limitations

The application requires a network connection. Its ability to serve large user
volumes, meet a sub-200 ms response target, provide 2FA, or guarantee real-time
updates depends on hosting, database, and authentication-provider configuration
and has not been independently load-tested or audited.

## Checks

```bash
npm run check
npx tsc --noEmit
npm run build
```

TanStack generates `src/routeTree.gen.ts`; do not edit that file manually.
Build output, dependencies, and generated framework files belong in their
existing ignored directories (`dist/`, `node_modules/`, and `.tanstack/`).
