# Merit Match — Supabase migrations

Seven timestamped migrations create nine app tables (Supabase Auth owns users), indexes, RLS policies and a private document bucket.

## Install and apply

From your local Merit Match project, initialize Supabase if no configuration exists, then copy these migrations to `supabase/migrations/` (or run the accompanying shell script from your project root). Do not run both approaches. Review any existing schema and migrations before applying; this is a fresh-schema baseline, not an upgrade from an already populated schema.

```bash
supabase --version
supabase init # only if not already initialized
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase migration list --remote
supabase db push --dry-run
supabase db push
```

If migration history differs, tables already exist, or a bucket named merit-match-documents exists, stop and reconcile; do not repair migrations or reset the linked remote database casually. If Docker and the Supabase CLI are available you can first run `supabase start` to apply migrations to a disposable local development database.

## Security and backend integration

- All application tables have RLS; authenticated clients may read their own public-facing records and shared opportunities. All application writes are backend-only, using the server-side privileged Supabase client. Implement mandatory authentication, trusted user ID binding and authorization in FastAPI before deploying. Privileged access bypasses RLS; never expose the secret/service-role key to the frontend.
- Profiles are created explicitly by the backend after signup. OAuth configuration is separate.
- Sources, integration credential references, and agent logs are backend-only. Never put raw access tokens in these tables or sensitive prompts in logs. Use a secure provider and store references only.
- Scope source keys to provider and board, e.g. greenhouse:example. The source's owner must equal the opportunity's owner. Shared listings have no owner. Private ingestion data is never automatically promoted.
- Match rows are a cache. Check profile and opportunity revisions, algorithm version and optional expiration before serving results. Recalculate only shortlisted results. The database does not automatically run matching or enforce cache expiration.
- Use soft closure of opportunities (status='closed'); hard deletion cascades cached matches and associated activity. The schema assumes one application per user per opportunity. Do not hard-delete an opportunity with application history unless intentional.
- Document paths are `user-uuid/file-uuid.ext`, in private bucket merit-match-documents (20 MiB maximum). The backend must validate file types/content and perform upload/delete via Storage API. Database metadata cascades do not delete actual storage objects. Implement cleanup and account deletion of files and secrets in the backend before production.
- Configuration, schedules, model calls and background task execution are not implemented by these migrations.
- The existing SQLite backend is unchanged; it must be connected to Supabase in the next step.

## Validation

The migrations were applied in PGlite (embedded PostgreSQL), with lightweight stand-ins for Supabase Auth and Storage schemas. Checks passed for creation of all nine tables, authenticated data isolation, search, revision increments, private source and match scope, duplicate identity protection, cross-owner project references and account deletion of database rows. Real Supabase Auth, Storage and CLI deployment remain untested.
