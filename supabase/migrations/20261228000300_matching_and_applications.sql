-- 03: Shortlist cache and durable user/application activity.
create table public.matches (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    opportunity_id uuid not null references public.opportunities(id) on delete cascade,
    relevance_score numeric(5,2) not null check (relevance_score between 0 and 100),
    eligibility_status text not null check (eligibility_status in ('eligible','not_eligible','needs_review')),
    match_result jsonb not null default '{}'::jsonb check (jsonb_typeof(match_result) = 'object'),
    matched_profile_revision integer not null check (matched_profile_revision > 0),
    matched_opportunity_revision integer not null check (matched_opportunity_revision > 0),
    algorithm_version text not null,
    evaluated_at timestamptz not null default now(),
    expires_at timestamptz,
    unique (user_id, opportunity_id),
    check (expires_at is null or expires_at >= evaluated_at)
);
alter table public.matches enable row level security;
revoke all on public.matches from anon, authenticated;
grant select, insert, update, delete on public.matches to service_role;
grant select on public.matches to authenticated;
create policy matches_read_own_visible on public.matches for select to authenticated
using (
    user_id = (select auth.uid())
    and exists (select 1 from public.opportunities o where o.id = opportunity_id)
);

create table public.user_opportunities (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    opportunity_id uuid not null references public.opportunities(id) on delete cascade,
    is_saved boolean not null default false,
    application_status text check (application_status in (
        'preparing','applied','interview','accepted','rejected','withdrawn'
    )),
    application_checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(application_checklist) = 'array'),
    notes text,
    saved_at timestamptz,
    applied_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, opportunity_id),
    unique (user_id, id)
);
alter table public.user_opportunities enable row level security;
revoke all on public.user_opportunities from anon, authenticated;
grant select, insert, update, delete on public.user_opportunities to service_role;
grant select on public.user_opportunities to authenticated;
create policy user_opportunities_read_own_visible on public.user_opportunities for select to authenticated
using (
    user_id = (select auth.uid())
    and exists (select 1 from public.opportunities o where o.id = opportunity_id)
);
create trigger user_opportunities_updated before update on public.user_opportunities
for each row execute function public.set_updated_at();

-- A service-role writer must not attach another user's private opportunity.
create function public.validate_user_opportunity_access()
returns trigger language plpgsql set search_path = '' as $$
begin
    if not exists (
        select 1 from public.opportunities o
        where o.id = new.opportunity_id and (o.visibility = 'shared' or o.owner_id = new.user_id)
    ) then
        raise exception 'Opportunity not accessible for this profile';
    end if;
    return new;
end;
$$;
revoke all on function public.validate_user_opportunity_access() from public;
create trigger matches_access before insert or update of user_id, opportunity_id
on public.matches for each row execute function public.validate_user_opportunity_access();
create trigger user_opportunities_access before insert or update of user_id, opportunity_id
on public.user_opportunities for each row execute function public.validate_user_opportunity_access();
