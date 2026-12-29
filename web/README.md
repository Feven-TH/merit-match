# Merit Match frontend

Next.js App Router with TypeScript, Tailwind CSS, local shadcn/ui primitives,
TanStack Query, Supabase Auth, React Hook Form and Zod.

## Run locally

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to your
project’s public configuration. Never put a Supabase secret or service-role key
in a `NEXT_PUBLIC_` variable. Without public configuration, the sample workspace
is available and the authentication form explains that sign-in is unavailable.

Run the existing FastAPI backend on port 8000. `BACKEND_URL` defaults to
`http://127.0.0.1:8000`; Next.js rewrites `/api/backend/*` to that server. This
keeps browser profile requests same-origin without changing backend CORS.
Restart Next.js after changing environment configuration. Keep the backend URL
under operator control; it is never accepted from a browser request.

Configure Supabase email/password sign-in and add your frontend `/auth` URL to
the project's allowed redirect URLs. Email confirmation returns to `/auth`; the
user can then sign in and complete onboarding. Existing Supabase browser clients
handle sessions and token refresh. API calls carry the session access token in
the Authorization header; FastAPI remains the authority for identity and access.
The frontend never uses privileged database credentials or writes directly to tables.

## What is connected

- `/auth`: real Supabase email/password sign-in, registration and email confirmation messaging.
- `/onboarding`: creates a profile with `PUT /api/v1/profile` after sign-in.
- `/settings`: reads `GET /api/v1/profile`, updates existing editable fields using
  `PATCH /api/v1/profile`, and supports signing out. A 404 offers a new profile form.
- Profile fields use client validation and the existing backend contract.
  Education, experience and other fields outside this editor are preserved on update.

The overview, discovery listings and details, saved opportunities, application
tracker, portfolio and notification preview are **clearly labeled sample data**.
Their backend endpoints do not exist yet. Saving, tracking, changing application
status and adding/removing project links operate only on local demo data, under
`merit-demo-v1` in browser storage. This demo data is shared by users of the same
browser and is separate from account profile data. No application is submitted,
no project files are uploaded, no live notifications are fetched, and no matching
scores or eligibility claims are fabricated. Reset demo data in Settings.

Demo state is validated when loaded; if browser storage is blocked, interactions
continue for the current visit and a notice explains the limitation.

## Design and structure

The supplied colors and typography guide the implementation; no design reference
image was attached in the conversation. Light and dark tokens live in
`app/globals.css`, including surfaces, borders, text, accents and the evergreen
sidebar. Instrument fonts are bundled locally through Fontsource, so builds and
page loads do not fetch Google Fonts. The theme defaults to the system preference
and persists per device. An inline initializer avoids a theme flash.

- `components/ui`: reusable shadcn-style Button (Radix Slot + CVA), Input and Badge.
- `components/shell.tsx`: shared navigation, heading, theme control and demo notice.
- `components/opportunities.tsx`: shared discovery and saved split views and details.
- `components/profile-form.tsx`: onboarding/settings profile editor.
- `components/states.tsx`: loading, empty and error states; route-level fallbacks
  are also provided. Search and filters offer a reset when nothing matches.
- `lib/api.ts`: authenticated backend requests and sanitized error messages.
- `lib/demo.ts` and `lib/workspace-store.ts`: sample content and device-local state.

On mobile, the sidebar becomes a compact horizontal navigation bar. Selecting a
listing opens its details with a back button. Dedicated opportunity detail URLs
also work on desktop and mobile. Settings remain accessible through the account
button in the top bar. Focus styles, form labels, a skip link, live status messages
and reduced-motion styling are included.

## Checks

```bash
npm run lint
npm run build
# If the environment blocks Turbopack worker sockets:
npm run build -- --webpack
npm run typecheck
npx playwright install chromium
npm run test:e2e
# Or use an existing Google Chrome installation:
PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
```

Run build and typecheck sequentially: Next.js regenerates `.next` types during a
build. Browser tests use the webpack compiler and start an isolated development server on port 3100 with dummy
Supabase configuration and mock authentication/profile responses. They never
contact your real Supabase project or database. Tests cover desktop and mobile,
both themes and persistence, navigation, search/filter/empty states, saving,
application tracking, portfolio link validation, signup messaging and profile
error/retry/save flows. Screenshots are written to ignored `test-results` output.
