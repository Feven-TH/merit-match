-- 01: Profile and preferences; Supabase Auth owns the account.
create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text,
    country_of_residence text,
    citizenships text[] not null default '{}',
    professional_summary text,
    career_stage text check (career_stage in ('student','new_graduate','early_career','other')),
    education jsonb not null default '[]'::jsonb check (jsonb_typeof(education) = 'array'),
    experience jsonb not null default '[]'::jsonb check (jsonb_typeof(experience) = 'array'),
    skills jsonb not null default '[]'::jsonb check (jsonb_typeof(skills) = 'array'),
    languages jsonb not null default '[]'::jsonb check (jsonb_typeof(languages) = 'array'),
    preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
    profile_revision integer not null default 1 check (profile_revision > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to service_role;
grant select on public.profiles to authenticated;

create function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
    new.updated_at := now();
    return new;
end;
$$;
revoke all on function public.set_updated_at() from public;

create function public.bump_profile_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
    new.profile_revision := old.profile_revision;
    if (to_jsonb(new) - 'profile_revision' - 'updated_at' - 'created_at')
       is distinct from
       (to_jsonb(old) - 'profile_revision' - 'updated_at' - 'created_at') then
        new.profile_revision := old.profile_revision + 1;
    end if;
    new.updated_at := now();
    return new;
end;
$$;
revoke all on function public.bump_profile_revision() from public;
create trigger profiles_revision before update on public.profiles
for each row execute function public.bump_profile_revision();

create policy profiles_read_own on public.profiles
for select to authenticated using (id = (select auth.uid()));
