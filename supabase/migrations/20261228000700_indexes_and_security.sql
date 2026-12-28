-- 07: Indexes for real access paths; private document bucket.
-- PK and UNIQUE constraints already supply indexes; do not duplicate them.
create index opportunities_search_idx on public.opportunities using gin (search_vector);
create index opportunities_active_type_idx on public.opportunities (opportunity_type, created_at desc)
    where status = 'active';
create index opportunities_active_deadline_idx on public.opportunities (deadline)
    where status = 'active' and deadline is not null;
create index opportunities_owner_idx on public.opportunities (owner_id) where owner_id is not null;
create index opportunity_sources_opportunity_idx on public.opportunity_sources (opportunity_id);
create index matches_opportunity_idx on public.matches (opportunity_id);
create index matches_user_score_idx on public.matches (user_id, relevance_score desc);
create index matches_expiry_idx on public.matches (expires_at) where expires_at is not null;
create index user_opportunities_opportunity_idx on public.user_opportunities (opportunity_id);
create index user_opportunities_saved_idx on public.user_opportunities (user_id, saved_at desc)
    where is_saved;
create index user_opportunities_status_idx on public.user_opportunities (user_id, application_status)
    where application_status is not null;
create index projects_user_integration_idx on public.projects (user_id, integration_id)
    where integration_id is not null;
create index documents_user_created_idx on public.documents (user_id, created_at desc);
create index documents_user_application_idx on public.documents (user_id, user_opportunity_id)
    where user_opportunity_id is not null;
create index documents_user_project_idx on public.documents (user_id, project_id)
    where project_id is not null;
create index agent_runs_user_created_idx on public.agent_runs (user_id, created_at desc);
create index agent_runs_created_idx on public.agent_runs (created_at);

-- This bucket is private. Only backend-mediated writes are allowed.
-- Deliberately fail if a bucket of this name already exists; investigate first.
insert into storage.buckets (id, name, public, file_size_limit)
values ('merit-match-documents', 'merit-match-documents', false, 20971520);

create policy merit_match_documents_read_own on storage.objects
for select to authenticated
using (
    bucket_id = 'merit-match-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
);
