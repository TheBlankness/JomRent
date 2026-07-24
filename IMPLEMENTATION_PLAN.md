# JomRent implementation plan

## Baseline assessment

The repository started as an existing minimal SvelteKit 2.63/Svelte 5.56 application using Yarn, TypeScript, Tailwind CSS 4 through Vite, and `adapter-auto`. It contained a public starter route and no application database client, authentication integration, schema, migrations, tests, or deployment artifacts. The existing `.env` already used the private variable `CONNECTION_STRING`.

Neon agent onboarding linked the repository to the existing JomRent project and branch. The live database contained only the Neon Auth-managed `neon_auth` schema and no users or application data. Neon Auth was already provisioned with email/password, account recovery, and organization support. Those tables and the existing connection variable were preserved.

## Delivered phases

1. **Foundation and access control ? complete**
   - Reused Neon Auth through a same-origin SvelteKit proxy and server-side session loader.
   - Added portal, organization, permission, and tenancy guards.
   - Added Drizzle and the Neon serverless driver without adding a second connection variable.
   - Generated, reviewed, and applied two additive migrations. They create only `public` JomRent tables/enums, foreign keys to existing auth IDs, and an active-tenancy integrity index.
2. **Rental records ? complete**
   - Landlord organizations, properties, units, tenancies, secure expiring tenant invitations, tenant acceptance/onboarding, profiles, and memberships.
3. **Rent and payments ? complete**
   - Idempotent monthly charges, global/property payment QR instructions, tenant declarations and receipt links, landlord review, oldest-charge allocation, partial payments, late fees, and activity records.
4. **Costs and issues ? complete**
   - Malaysian property cost categories, receipt links, maintenance/damage reporting, attachments, assignment, costs, status workflow, and activity timeline data.
5. **Dashboards and reports ? complete**
   - Landlord and tenant dashboards, collection/outstanding/cash-flow figures, operational summaries, and CSV rent export.
6. **Notifications ? integration-ready**
   - Queue, user consent, email/WhatsApp provider abstraction, rent reminders, late warnings, payment alerts, maintenance alerts, and protected job endpoints. Provider delivery remains an explicit placeholder until credentials/vendor selection are supplied.
7. **Production readiness ? complete for handoff**
   - Unit and access-policy tests, Playwright public/security smoke tests, opt-in demo SQL, responsive workspace styling, Node adapter, Dockerfile, Coolify notes, migration documentation, and security notes.

## Database changes

`drizzle/0000_dizzy_elektra.sql` creates the JomRent-prefixed enums and 23 `public` tables. `drizzle/0001_lively_malcolm_colcord.sql` adds the partial unique index that prevents concurrent active tenancies for one unit. Both are additive and do not create, modify, drop, or seed `neon_auth` tables. Future schema changes should be made in `src/lib/server/db/schema.ts`, generated with `yarn db:generate`, reviewed, and then applied with `yarn db:migrate`.

## Principal modified files

- `package.json`, `vite.config.ts`, `src/routes/+page.svelte`, `src/routes/+layout.svelte`, `src/routes/layout.css`
- Neon metadata and private environment handling (`.neon`, `.env` locally, `.env.example`)

## Principal new files

- `drizzle.config.ts`, `drizzle/`, `src/lib/server/db/`, `src/lib/server/auth/`, `src/hooks.server.ts`
- Authentication, onboarding, invitation, landlord, tenant, settings, job, and report routes under `src/routes/`
- `Dockerfile`, `.dockerignore`, `playwright.config.ts`, `tests/e2e/`, `scripts/demo-data.sql`

## Intentional boundaries

Receipt and maintenance attachments are stored as validated hosted URLs; no object-storage vendor was selected. Email and WhatsApp dispatchers deliberately fail closed until provider implementations are configured. These integrations require external vendor credentials and should not be guessed or embedded in the repository.
