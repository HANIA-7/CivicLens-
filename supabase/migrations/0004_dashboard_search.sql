-- CivicLens 0004: dashboard statistics, search index and hardening.
-- Additive only. Every statement can run twice without harm.

-- ---------------------------------------------------- dashboard statistics
-- One round trip for the four cards, their deltas and their sparklines.
-- p_user_id = null means "every report" (admin dashboard).
-- "Previous" means the equal period directly before the selected one.
-- A null previous count is returned as null so the UI hides the delta.
create or replace function public.dashboard_stats(p_user_id uuid, p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with params as (
    select greatest(coalesce(p_days, 30), 1)::int as days
  ),
  scoped as (
    select c.*
    from public.complaints c
    where (p_user_id is null or c.user_id = p_user_id)
      and c.status <> 'rejected'
  ),
  bounds as (
    select
      now() - make_interval(days => days) as current_start,
      now() - make_interval(days => days * 2) as previous_start,
      now() - make_interval(days => 7) as week_start,
      now() - make_interval(days => 14) as previous_week_start
    from params
  ),
  total_now as (
    select count(*)::int as n from scoped, bounds where scoped.created_at >= bounds.current_start
  ),
  total_previous as (
    select count(*)::int as n
    from scoped, bounds
    where scoped.created_at >= bounds.previous_start and scoped.created_at < bounds.current_start
  ),
  resolved_now as (
    select count(*)::int as n
    from scoped, bounds
    where scoped.status = 'resolved' and scoped.updated_at >= bounds.current_start
  ),
  resolved_previous as (
    select count(*)::int as n
    from scoped, bounds
    where scoped.status = 'resolved'
      and scoped.updated_at >= bounds.previous_start and scoped.updated_at < bounds.current_start
  ),
  in_progress_now as (
    select count(*)::int as n
    from scoped, bounds
    where scoped.status = 'in_progress' and scoped.updated_at >= bounds.current_start
  ),
  in_progress_previous as (
    select count(*)::int as n
    from scoped, bounds
    where scoped.status = 'in_progress'
      and scoped.updated_at >= bounds.previous_start and scoped.updated_at < bounds.current_start
  ),
  week_now as (
    select count(*)::int as n from scoped, bounds where scoped.created_at >= bounds.week_start
  ),
  week_previous as (
    select count(*)::int as n
    from scoped, bounds
    where scoped.created_at >= bounds.previous_week_start and scoped.created_at < bounds.week_start
  ),
  total_daily as (
    select to_char(d::date, 'YYYY-MM-DD') as date, count(c.id)::int as count
    from params
    cross join generate_series(current_date - (params.days - 1), current_date, interval '1 day') d
    left join scoped c on c.created_at::date = d::date
    group by d
    order by d
  ),
  resolved_daily as (
    select to_char(d::date, 'YYYY-MM-DD') as date, count(c.id)::int as count
    from params
    cross join generate_series(current_date - (params.days - 1), current_date, interval '1 day') d
    left join scoped c on c.updated_at::date = d::date and c.status = 'resolved'
    group by d
    order by d
  ),
  in_progress_daily as (
    select to_char(d::date, 'YYYY-MM-DD') as date, count(c.id)::int as count
    from params
    cross join generate_series(current_date - (params.days - 1), current_date, interval '1 day') d
    left join scoped c on c.updated_at::date = d::date and c.status = 'in_progress'
    group by d
    order by d
  ),
  week_daily as (
    select to_char(d::date, 'YYYY-MM-DD') as date, count(c.id)::int as count
    from generate_series(current_date - 6, current_date, interval '1 day') d
    left join scoped c on c.created_at::date = d::date
    group by d
    order by d
  ),
  status_counts as (
    select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb) as counts
    from (select status, count(*)::int as n from scoped group by status) s
  )
  select jsonb_build_object(
    'periodDays', (select days from params),
    'total', jsonb_build_object(
      'value', (select n from total_now),
      'previous', (select n from total_previous),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', date, 'count', count) order by date), '[]'::jsonb) from total_daily)
    ),
    'resolved', jsonb_build_object(
      'value', (select n from resolved_now),
      'previous', (select n from resolved_previous),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', date, 'count', count) order by date), '[]'::jsonb) from resolved_daily)
    ),
    'inProgress', jsonb_build_object(
      'value', (select n from in_progress_now),
      'previous', (select n from in_progress_previous),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', date, 'count', count) order by date), '[]'::jsonb) from in_progress_daily)
    ),
    'thisWeek', jsonb_build_object(
      'value', (select n from week_now),
      'previous', (select n from week_previous),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', date, 'count', count) order by date), '[]'::jsonb) from week_daily)
    ),
    'trend', (select coalesce(jsonb_agg(jsonb_build_object('date', date, 'count', count) order by date), '[]'::jsonb) from total_daily),
    'statusCounts', (select counts from status_counts)
  );
$$;

revoke all on function public.dashboard_stats(uuid, integer) from public, anon, authenticated;
grant execute on function public.dashboard_stats(uuid, integer) to service_role;

-- --------------------------------------------------------------- indexes
-- Header search matches title, description and address_text.
create index if not exists complaints_address_trgm_idx
  on public.complaints using gin (address_text gin_trgm_ops);

-- Unread badge and bell list.
create index if not exists notifications_unread_idx
  on public.notifications (user_id, created_at desc)
  where is_read = false;

-- Community list defaults to newest first and hides rejected reports.
create index if not exists complaints_visible_created_idx
  on public.complaints (created_at desc)
  where status <> 'rejected';

-- ------------------------------------------------------------- hardening
-- Trigger functions never need to be callable through the API roles.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.set_complaint_location() from public, anon, authenticated;
revoke all on function public.complaints_set_severity_rank() from public, anon, authenticated;
revoke all on function public.sync_supporters_count() from public, anon, authenticated;
revoke all on function public.protect_profile_role() from public, anon, authenticated;

-- The support counter trigger is server-side only.
grant execute on function public.complaints_set_severity_rank() to service_role;
grant execute on function public.sync_supporters_count() to service_role;
