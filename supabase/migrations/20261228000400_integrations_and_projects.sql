-- 04: Connected accounts and cached project analysis.
create table public.integrations (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    provider text not null check (length(trim(provider)) > 0),
    external_account_id text not null,
    granted_scopes text[] not null default '{}',
    secret_reference text,
    status text not null default 'connected' check (status in ('connected','disconnected','error','expired')),
    metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
    last_synced_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, provider, external_account_id),
    unique (user_id, id)
);
alter table public.integrations enable row level security;
revoke all on public.integrations from anon, authenticated;
grant select, insert, update, delete on public.integrations to service_role;
-- Only the backend can read secret references or unsanitized integration metadata.
create trigger integrations_updated before update on public.integrations
for each row execute function public.set_updated_at();

create table public.projects (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    integration_id uuid,
    external_id text,
    name text not null check (length(trim(name)) > 0),
    description text,
    repository_url text check (repository_url is null or repository_url ~ '^https?://'),
    technologies text[] not null default '{}',
    analysis jsonb not null default '{}'::jsonb check (jsonb_typeof(analysis) = 'object'),
    content_hash text,
    last_synced_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, id),
    unique (integration_id, external_id),
    foreign key (user_id, integration_id) references public.integrations(user_id, id)
        on delete set null (integration_id),
    check (integration_id is null or external_id is not null)
);
alter table public.projects enable row level security;
revoke all on public.projects from anon, authenticated;
grant select, insert, update, delete on public.projects to service_role;
grant select on public.projects to authenticated;
create policy projects_read_own on public.projects for select to authenticated
using (user_id = (select auth.uid()));
create trigger projects_updated before update on public.projects
for each row execute function public.set_updated_at();
