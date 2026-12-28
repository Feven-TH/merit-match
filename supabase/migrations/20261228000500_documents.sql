-- 05: Metadata only; actual files stay in private object storage.
create table public.documents (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    user_opportunity_id uuid,
    project_id uuid,
    document_type text not null check (document_type in (
        'resume','cover_letter','transcript','certificate','readme','personal_statement','other'
    )),
    name text not null,
    storage_path text not null unique,
    parsed_content jsonb not null default '{}'::jsonb check (jsonb_typeof(parsed_content) = 'object'),
    content_hash text,
    generated_by_ai boolean not null default false,
    approval_status text not null default 'not_required' check (
        approval_status in ('not_required','draft','approved','rejected')
    ),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (user_id, user_opportunity_id) references public.user_opportunities(user_id, id)
        on delete set null (user_opportunity_id),
    foreign key (user_id, project_id) references public.projects(user_id, id)
        on delete set null (project_id),
    check (split_part(storage_path, '/', 1) = user_id::text and position('/' in storage_path) > 0),
    check (generated_by_ai = false or approval_status <> 'not_required')
);
alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select, insert, update, delete on public.documents to service_role;
grant select on public.documents to authenticated;
create policy documents_read_own on public.documents for select to authenticated
using (user_id = (select auth.uid()));
create trigger documents_updated before update on public.documents
for each row execute function public.set_updated_at();
