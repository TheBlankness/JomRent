# JomRent

JomRent is a SvelteKit rental operations workspace for Malaysian landlords and tenants. It manages organizations, properties, units, tenancies, invitations, monthly rent, payment declarations and allocation, property expenses, maintenance/damage cases, reporting, and notification preferences.

## Stack

- SvelteKit 2 and Svelte 5, TypeScript, Tailwind CSS 4
- Neon PostgreSQL through `@neondatabase/serverless`
- Neon Auth for email/password sessions, recovery, and landlord organizations
- Drizzle ORM/Kit with reviewed SQL migrations
- SvelteKit Node adapter for Docker and Coolify
- Vitest and Playwright

## Environment

Copy `.env.example` to `.env` only when configuring a new environment. This repository already uses the existing private variable `CONNECTION_STRING`; do not introduce `DATABASE_URL` for the same database.

Required values:

- `CONNECTION_STRING`: private Neon PostgreSQL URL
- `NEON_AUTH_BASE_URL`: Neon Auth API base URL
- `NEON_AUTH_JWKS_URL`: Neon Auth JWKS URL reserved for token-verification integrations
- `CRON_SECRET`: long random bearer secret for scheduled endpoints
- `ORIGIN`: production HTTPS origin when running through adapter-node/Coolify

Never commit `.env` or expose these through `$env/static/public`.

## Local development

```sh
yarn install
yarn dev
```

The app uses the existing Neon branch, so use test accounts and data intentionally. Landlords create a Neon Auth organization during onboarding; tenants can onboard directly and later accept a secure tenancy invitation matching their account email.

## Database workflow

The schema is in `src/lib/server/db/schema.ts`. The reviewed migrations are `drizzle/0000_dizzy_elektra.sql` (the application schema) and `drizzle/0001_lively_malcolm_colcord.sql` (the one-active-tenancy-per-unit guard). Both were applied to the linked branch, are additive, and leave the Neon Auth-owned `neon_auth` schema untouched.

For a future change:

```sh
yarn db:generate
# Review every statement in drizzle/ before applying.
yarn db:migrate
```

Do not use schema push/reset commands against important branches. The existing connection remains `CONNECTION_STRING` in `drizzle.config.ts` and server-only database code.

Optional demo data can be added only after real Neon Auth landlord organization and tenant IDs exist:

```sh
psql "$CONNECTION_STRING" -v organization_id='YOUR_ORG_UUID' -v tenant_user_id='YOUR_TENANT_UUID' -f scripts/demo-data.sql
```

The script is idempotent for its named demo property and never deletes data.

## Validation

```sh
yarn format
yarn lint
yarn test
```

The browser smoke suite expects the development server at `http://127.0.0.1:5173` by default:

```sh
yarn playwright install chromium
yarn test:e2e
```

Set `PLAYWRIGHT_BASE_URL` to use another running URL. The smoke tests cover the public landing page, account recovery navigation, and unauthenticated workspace protection. Full landlord/tenant E2E journeys require dedicated disposable auth accounts and are intentionally not seeded into the shared Neon Auth project.

## Scheduled jobs and providers

Both job routes require `Authorization: Bearer <CRON_SECRET>` and accept `POST` only:

- `/api/jobs/monthly-rent`: generates idempotent monthly charges, applies configured late fees, updates overdue status, and queues rent reminders/late warnings.
- `/api/jobs/notifications`: dispatches queued messages after checking per-user email/WhatsApp consent.

The provider interface lives in `src/lib/server/notifications.ts`. WhatsApp delivery uses WAHA when `WAHA_API_KEY` is configured, with `WAHA_API_URL` and `WAHA_SESSION` available as overrides. Rent reminders are queued for WhatsApp only after the recipient opts in and saves a valid number. Email remains a safe placeholder until a provider is configured. Configure a Coolify scheduled task or external scheduler to call the monthly job daily and the notification job every few minutes.

## Vercel

The build selects `@sveltejs/adapter-vercel` whenever Vercel exposes `VERCEL=1`; local and Docker builds continue to use adapter-node. `vercel.json` also pins the framework preset to SvelteKit.

In Vercel Project Settings -> Build and Deployment, use:

- Framework Preset: **SvelteKit**
- Root Directory: repository root
- Build Command: `yarn build` (or leave the detected default)
- Install Command: `yarn install --frozen-lockfile` (or leave the detected default)
- Output Directory: **leave blank**; remove any `dist` override

Add `CONNECTION_STRING`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, and `CRON_SECRET` to both Production and Preview environments, then redeploy. After the first deployment, add the production domain and any preview domain pattern you intend to use to Neon Auth's trusted origins; otherwise browser sign-in requests can be rejected even though the site itself deploys.

## Docker and Coolify

The production image uses adapter-node:

```sh
docker build -t jomrent .
docker run --rm -p 3000:3000 --env-file .env jomrent
```

For Coolify, deploy from the `Dockerfile`, expose port `3000`, set all required environment variables in the dashboard, set `ORIGIN` to the public HTTPS URL, and use `/` as the health path. Apply database migrations as a separate reviewed release step before switching application traffic.

## Security model

- Auth cookies are handled by Neon Auth through a same-origin server proxy.
- Every protected server load/action checks the current session and role.
- Organization records require both Neon Auth membership and an application permission record.
- Tenant records require explicit `tenancy_members` membership.
- Invitation tokens are random, stored only as SHA-256 hashes, expire, and require an email match.
- Cross-organization form IDs are rechecked server-side.
- Database and auth credentials never enter browser bundles.

## Integration boundaries

Receipt and issue attachments currently accept validated hosted URLs. Add a private object-storage upload flow before relying on user-supplied files in production. Email and WhatsApp credentials/provider code are also intentionally left unconfigured because no vendor was selected.

See `IMPLEMENTATION_PLAN.md` for the repository assessment, phase status, migration strategy, and file inventory.
