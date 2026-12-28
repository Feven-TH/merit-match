-- 02: Shared catalog and source-level identities.
create table public.opportunities (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid references public.profiles(id) on delete cascade,
    visibility text not null default 'shared' check (visibility in ('shared','private')),
    title text not null check (length(trim(title)) > 0),
    organization text not null check (length(trim(organization)) > 0),
    opportunity_type text not null check (opportunity_type in ('job','internship','scholarship')),
    description text not null default '',
    category text,
    locations jsonb not null default '[]'::jsonb check (jsonb_typeof(locations) = 'array'),
    work_mode text check (work_mode in ('remote','hybrid','on_site','unknown')),
    experience_level text check (experience_level in ('internship','entry','mid','senior','unknown')),
    deadline timestamptz,
    application_url text not null check (application_url ~ '^https?://'),
    requirements jsonb not null default '[]'::jsonb check (jsonb_typeof(requirements) = 'array'),
    details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
    content_hash text,
    status text not null default 'active' check (status in ('active','closed','unverified')),
    revision integer not null default 1 check (revision > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    last_verified_at timestamptz,
    search_vector tsvector generated always as (
        to_tsvector('pg_catalog.english'::regconfig,
            title || ' ' || organization || ' ' || coalesce(category,'') || ' ' || description)
    ) stored,
    check ((visibility = 'shared' and owner_id is null) or
           (visibility = 'private' and owner_id is not null))
);
alter table public.opportunities enable row level security;
revoke all on public.opportunities from anon, authenticated;
grant select, insert, update, delete on public.opportunities to service_role;
grant select on public.opportunities to authenticated;

create policy opportunities_read_visible on public.opportunities
for select to authenticated
using (visibility = 'shared' or owner_id = (select auth.uid()));

create function public.bump_opportunity_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
    new.revision := old.revision;
    if row(new.title,new.organization,new.opportunity_type,new.description,
           new.category,new.locations,new.work_mode,new.experience_level,new.deadline,
           new.application_url,new.requirements,new.details,new.status,new.visibility,new.owner_id)
       is distinct from
       row(old.title,old.organization,old.opportunity_type,old.description,
           old.category,old.locations,old.work_mode,old.experience_level,old.deadline,
           old.application_url,old.requirements,old.details,old.status,old.visibility,old.owner_id) then
        new.revision := old.revision + 1;
    end if;
    new.updated_at := now();
    return new;
end;
$$;
revoke all on function public.bump_opportunity_revision() from public;
create trigger opportunities_revision before update on public.opportunities
for each row execute function public.bump_opportunity_revision();

create table public.opportunity_sources (
    id uuid primary key default gen_random_uuid(),
    opportunity_id uuid not null references public.opportunities(id) on delete cascade,
    owner_id uuid references public.profiles(id) on delete cascade,
    source_type text not null check (source_type in ('api','feed','website','manual','integration')),
    source_name text not null,
    source_key text not null check (length(trim(source_key)) > 0),
    external_id text not null check (length(trim(external_id)) > 0),
    source_url text not null check (source_url ~ '^https?://'),
    content_hash text,
    last_fetched_at timestamptz not null default now(),
    is_active boolean not null default true,
    unique nulls not distinct (owner_id, source_key, external_id)
);
alter table public.opportunity_sources enable row level security;
revoke all on public.opportunity_sources from anon, authenticated;
grant select, insert, update, delete on public.opportunity_sources to service_role;
-- Source bookkeeping is backend-only, including private integration metadata.

create function public.validate_source_owner()
returns trigger language plpgsql set search_path = '' as $$
declare parent_owner uuid;
begin
    select owner_id into parent_owner from public.opportunities
    where id = new.opportunity_id for key share;
    if not found or parent_owner is distinct from new.owner_id then
        raise exception 'Source and opportunity ownership must match';
    end if;
    return new;
end;
$$;
revoke all on function public.validate_source_owner() from public;
create trigger opportunity_sources_owner before insert or update of owner_id, opportunity_id
on public.opportunity_sources for each row execute function public.validate_source_owner();

-- Prevent accidental public/private reclassification of existing source relationships.
create function public.prevent_opportunity_owner_change()
returns trigger language plpgsql set search_path = '' as $$
begin
    if new.owner_id is distinct from old.owner_id then
        raise exception 'Opportunity ownership is immutable; create a separately verified listing';
    end if;
    return new;
end;
$$;
revoke all on function public.prevent_opportunity_owner_change() from public;
create trigger opportunities_owner_immutable before update of owner_id
on public.opportunities for each row execute function public.prevent_opportunity_owner_change();
