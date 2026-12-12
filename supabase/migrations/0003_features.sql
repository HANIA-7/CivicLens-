-- CivicLens 0003: supports ("Me too"), resolution checks, AI usage log,
-- priority support columns, count functions and index additions.
-- Additive only: no table, column or row is dropped.

-- ------------------------------------------------------------ new columns
alter table public.complaints
  add column if not exists supporters_count integer not null default 0
    check (supporters_count >= 0);

alter table public.complaints
  add column if not exists severity_rank smallint not null default 0
    check (severity_rank between 0 and 4);

create or replace function public.complaints_set_severity_rank()
returns trigger
language plpgsql
as $$
begin
  new.severity_rank := case new.severity
    when 'critical' then 4
    when 'high' then 3
    when 'medium' then 2
    when 'low' then 1
    else 0
  end;
  return new;
end;
$$;

drop trigger if exists complaints_set_severity_rank on public.complaints;
create trigger complaints_set_severity_rank
before insert or update of severity on public.complaints
for each row execute function public.complaints_set_severity_rank();

-- Backfill existing rows once.
update public.complaints
set severity_rank = case severity
  when 'critical' then 4
  when 'high' then 3
  when 'medium' then 2
  when 'low' then 1
  else 0
end
where severity_rank is distinct from case severity
  when 'critical' then 4
  when 'high' then 3
  when 'medium' then 2
  when 'low' then 1
  else 0
end;

-- ------------------------------------------------------------- new tables
create table if not exists public.complaint_supports (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint complaint_supports_unique unique (complaint_id, user_id)
);

create index if not exists complaint_supports_complaint_idx
  on public.complaint_supports (complaint_id);
create index if not exists complaint_supports_user_idx
  on public.complaint_supports (user_id, created_at desc);

create table if not exists public.resolution_checks (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  after_image_path text not null,
  uploaded_by uuid references public.profiles (id) on delete set null,
  same_location text check (same_location in ('same', 'different', 'unclear')),
  assessment text check (assessment in (
    'likely_resolved', 'partially_resolved', 'still_visible', 'inconclusive'
  )),
  reason text,
  confidence double precision check (confidence is null or (confidence >= 0 and confidence <= 1)),
  ai_model text,
  ai_status text not null default 'completed' check (ai_status in ('completed', 'failed')),
  error_message text,
  admin_decision text check (admin_decision in ('confirmed_resolved', 'not_resolved')),
  admin_note text,
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists resolution_checks_complaint_idx
  on public.resolution_checks (complaint_id, created_at desc);

create table if not exists public.ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('prefill', 'analysis', 'resolution_check', 'similar')),
  complaint_id uuid references public.complaints (id) on delete set null,
  status text not null check (status in ('ok', 'failed', 'rate_limited')),
  latency_ms integer,
  model text,
  created_at timestamptz not null default now()
);

create index if not exists ai_requests_user_kind_idx
  on public.ai_requests (user_id, kind, created_at desc);

-- ------------------------------------------------- support count trigger
create or replace function public.sync_supporters_count()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    update public.complaints
    set supporters_count = supporters_count + 1
    where id = new.complaint_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.complaints
    set supporters_count = greatest(0, supporters_count - 1)
    where id = old.complaint_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists complaint_supports_count_insert on public.complaint_supports;
create trigger complaint_supports_count_insert
after insert on public.complaint_supports
for each row execute function public.sync_supporters_count();

drop trigger if exists complaint_supports_count_delete on public.complaint_supports;
create trigger complaint_supports_count_delete
after delete on public.complaint_supports
for each row execute function public.sync_supporters_count();

-- ------------------------------------------------------- count functions
-- Open reports of the same category within 150 m, excluding the report itself.
create or replace function public.nearby_open_count(p_complaint_id uuid)
returns integer
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with base as (
    select c.id, c.category, c.location
    from public.complaints c
    where c.id = p_complaint_id
  )
  select count(*)::integer
  from public.complaints o
  join base b on true
  where o.id <> b.id
    and o.category = b.category
    and o.location is not null
    and b.location is not null
    and o.status in ('submitted', 'under_review', 'in_progress')
    and st_dwithin(o.location, b.location, 150);
$$;

-- Ids of the same nearby open reports, used to refresh their priority too.
create or replace function public.nearby_open_ids(p_complaint_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with base as (
    select c.id, c.category, c.location
    from public.complaints c
    where c.id = p_complaint_id
  )
  select o.id
  from public.complaints o
  join base b on true
  where o.id <> b.id
    and o.category = b.category
    and o.location is not null
    and b.location is not null
    and o.status in ('submitted', 'under_review', 'in_progress')
    and st_dwithin(o.location, b.location, 150)
  order by st_distance(o.location, b.location) asc
  limit 25;
$$;

create or replace function public.public_complaint_stats()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'total', (select count(*) from public.complaints where status <> 'rejected'),
    'resolved', (select count(*) from public.complaints where status = 'resolved'),
    'in_progress', (
      select count(*) from public.complaints where status in ('under_review', 'in_progress')
    ),
    'this_week', (
      select count(*) from public.complaints
      where status <> 'rejected' and created_at >= now() - interval '7 days'
    ),
    'open', (
      select count(*) from public.complaints
      where status in ('submitted', 'under_review', 'in_progress')
    )
  );
$$;

-- All admin chart and KPI numbers in one round trip.
create or replace function public.complaint_stats(p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with trend as (
    select
      to_char(d::date, 'YYYY-MM-DD') as date,
      count(c.id)::integer as count
    from generate_series(
      current_date - (greatest(p_days, 1) - 1),
      current_date,
      interval '1 day'
    ) as d
    left join public.complaints c
      on c.created_at::date = d::date
      and c.status <> 'rejected'
    group by d
    order by d
  )
  select jsonb_build_object(
    'total', (select count(*) from public.complaints where status <> 'rejected'),
    'byStatus', (
      select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
      from (
        select status, count(*)::integer as n
        from public.complaints
        group by status
      ) s
    ),
    'byCategory', (
      select coalesce(jsonb_object_agg(s.category, s.n), '{}'::jsonb)
      from (
        select category, count(*)::integer as n
        from public.complaints
        where status <> 'rejected'
        group by category
      ) s
    ),
    'bySeverity', (
      select coalesce(jsonb_object_agg(s.severity, s.n), '{}'::jsonb)
      from (
        select severity, count(*)::integer as n
        from public.complaints
        where severity is not null
        group by severity
      ) s
    ),
    'trend', (
      select coalesce(
        jsonb_agg(jsonb_build_object('date', t.date, 'count', t.count) order by t.date),
        '[]'::jsonb
      )
      from trend t
    ),
    'lastNDays', (
      select count(*) from public.complaints
      where created_at >= now() - make_interval(days => greatest(p_days, 1))
    ),
    'resolvedLastNDays', (
      select count(*) from public.complaints
      where status = 'resolved'
        and updated_at >= now() - make_interval(days => greatest(p_days, 1))
    ),
    'highPriority', (
      select count(*) from public.complaints
      where priority_score >= 60
        and status in ('submitted', 'under_review', 'in_progress')
    ),
    'avgPriority', (
      select coalesce(round(avg(priority_score)::numeric, 1), 0)
      from public.complaints
      where status <> 'rejected'
    )
  );
$$;

-- ---------------------------------------------------- hotspot report ids
-- Replace civic_hotspots so each hotspot also returns the report ids inside it.
-- The counts.category_count fix is preserved.
drop function if exists public.civic_hotspots(int, double precision, int);

create or replace function public.civic_hotspots(
  p_min_reports int default 3,
  p_radius_m double precision default 300,
  p_days int default 90
)
returns table (
  cluster_id int,
  latitude double precision,
  longitude double precision,
  report_count bigint,
  latest_report timestamptz,
  max_severity text,
  avg_severity_rank double precision,
  category_counts jsonb,
  complaint_ids uuid[]
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with recent as (
    select c.*
    from public.complaints c
    where c.status <> 'rejected'
      and c.location is not null
      and c.created_at >= now() - make_interval(days => p_days)
  ),
  projected as (
    select
      r.*,
      st_clusterdbscan(
        st_transform(r.location::geometry, 3857),
        eps := p_radius_m,
        minpoints := p_min_reports
      ) over () as cluster_id
    from recent r
  )
  select
    p.cluster_id::int,
    st_y(st_transform(st_centroid(st_collect(st_transform(p.location::geometry, 3857))), 4326)) as latitude,
    st_x(st_transform(st_centroid(st_collect(st_transform(p.location::geometry, 3857))), 4326)) as longitude,
    count(*)::bigint as report_count,
    max(p.created_at) as latest_report,
    (array_agg(p.severity order by case p.severity
      when 'critical' then 4 when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end desc))[1] as max_severity,
    avg(case p.severity
      when 'critical' then 4 when 'high' then 3 when 'medium' then 2 when 'low' then 1 else 0 end)::double precision as avg_severity_rank,
    jsonb_object_agg(p.category, counts.category_count) as category_counts,
    (array_agg(p.id order by p.created_at desc))[1:25] as complaint_ids
  from projected p
  join lateral (
    select count(*) as category_count
    from projected p2
    where p2.cluster_id = p.cluster_id and p2.category = p.category
  ) counts on true
  where p.cluster_id is not null
  group by p.cluster_id
  having count(*) >= p_min_reports
  order by report_count desc;
$$;

revoke all on function public.civic_hotspots(int, double precision, int) from public, anon, authenticated;

-- --------------------------------------------------------------- indexes
create index if not exists complaints_priority_idx
  on public.complaints (priority_score desc, severity_rank desc, created_at desc);
create index if not exists complaints_open_category_idx
  on public.complaints (category, created_at desc)
  where status in ('submitted', 'under_review', 'in_progress');
create index if not exists complaints_user_status_idx
  on public.complaints (user_id, status);

-- ------------------------------------------------------------------- RLS
alter table public.complaint_supports enable row level security;
alter table public.resolution_checks enable row level security;
alter table public.ai_requests enable row level security;

drop policy if exists complaint_supports_select_own on public.complaint_supports;
create policy complaint_supports_select_own on public.complaint_supports
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists resolution_checks_select_owner on public.resolution_checks;
create policy resolution_checks_select_owner on public.resolution_checks
for select to authenticated
using (
  exists (
    select 1 from public.complaints c
    where c.id = resolution_checks.complaint_id
      and (c.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists ai_requests_select_own on public.ai_requests;
create policy ai_requests_select_own on public.ai_requests
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

revoke all on public.complaint_supports, public.resolution_checks, public.ai_requests
  from anon, authenticated;
grant select on public.complaint_supports, public.resolution_checks, public.ai_requests
  to authenticated;

-- ------------------------------------------------------- server functions
revoke all on function public.nearby_open_count(uuid) from public, anon, authenticated;
revoke all on function public.nearby_open_ids(uuid) from public, anon, authenticated;
revoke all on function public.public_complaint_stats() from public, anon, authenticated;
revoke all on function public.complaint_stats(integer) from public, anon, authenticated;

-- ------------------------------------------------------------- grants
grant execute on function public.nearby_open_count(uuid) to service_role;
grant execute on function public.nearby_open_ids(uuid) to service_role;
grant execute on function public.public_complaint_stats() to service_role;
grant execute on function public.complaint_stats(integer) to service_role;
grant execute on function public.civic_hotspots(int, double precision, int) to service_role;
grant select, insert, update, delete on public.complaint_supports to service_role;
grant select, insert, update, delete on public.resolution_checks to service_role;
grant select, insert, update, delete on public.ai_requests to service_role;
