-- CivicLens 0006: AI model fallback chain state.
-- Additive only. The table survives serverless cold starts, so a model that
-- answered 429 stays blocked across instances and returns to first place when
-- its block expires.

create table if not exists public.ai_model_state (
  model text primary key,
  blocked_until timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);

alter table public.ai_model_state enable row level security;

-- No policy for anon or authenticated: only the server (service_role) reads it.
revoke all on public.ai_model_state from anon, authenticated;
grant select, insert, update, delete on public.ai_model_state to service_role;

-- Every AI call records which provider and which error code it hit.
alter table public.ai_requests add column if not exists provider text;
alter table public.ai_requests add column if not exists error_code text;

create index if not exists ai_requests_created_idx
  on public.ai_requests (created_at desc);
