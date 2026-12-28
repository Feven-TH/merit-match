-- 06: Minimal execution history, not an agent queue.
create table public.agent_runs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.profiles(id) on delete cascade,
    agent_type text not null,
    task_type text not null,
    status text not null default 'running' check (status in ('queued','running','succeeded','failed','cancelled')),
    execution_summary jsonb not null default '{}'::jsonb check (jsonb_typeof(execution_summary) = 'object'),
    model_usage jsonb not null default '[]'::jsonb check (jsonb_typeof(model_usage) = 'array'),
    estimated_cost_usd numeric(14,6) not null default 0 check (estimated_cost_usd >= 0),
    attempt_count integer not null default 1 check (attempt_count >= 0),
    error_message text,
    created_at timestamptz not null default now(),
    started_at timestamptz,
    completed_at timestamptz,
    check (completed_at is null or (started_at is not null and completed_at >= started_at))
);
alter table public.agent_runs enable row level security;
revoke all on public.agent_runs from anon, authenticated;
grant select, insert, update, delete on public.agent_runs to service_role;
-- Backend-only: avoid exposing raw errors, prompts or provider diagnostics.
