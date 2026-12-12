-- CivicLens initial schema
-- Extensions, tables, triggers, RLS, SQL functions.
-- Safe to run once; scripts/migrate.mjs tracks applied files.

create extension if not exists postgis;
create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- On Supabase, PostGIS and pg_trgm are installed in the `extensions` schema.
-- Without it in the path, `geography` and `gin_trgm_ops` cannot resolve.
set search_path = public, extensions, pg_temp;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default 'Citizen' check (char_length(full_name) between 1 and 80),
  email text,
  role text not null default 'citizen' check (role in ('citizen', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -------------------------------------------------------------- complaints
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 10 and 2000),
  category text not null default 'other' check (category in (
    'roads_potholes','garbage_sanitation','streetlights','waterlogging_drainage',
    'public_infrastructure','water_supply','other'
  )),
  image_path text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location geography(Point, 4326),
  address_text text check (address_text is null or char_length(address_text) <= 300),
  severity text check (severity in ('low','medium','high','critical')),
  severity_source text check (severity_source in ('ai_suggested','admin_verified')),
  priority_score double precision not null default 0 check (priority_score >= 0 and priority_score <= 100),
  priority_breakdown jsonb,
  priority_source text not null default 'system' check (priority_source in ('system','admin')),
  priority_updated_by uuid references public.profiles (id) on delete set null,
  priority_updated_at timestamptz,
  status text not null default 'submitted' check (status in (
    'submitted','under_review','in_progress','resolved','rejected'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists complaints_location_idx on public.complaints using gist (location);
create index if not exists complaints_status_idx on public.complaints (status);
create index if not exists complaints_category_idx on public.complaints (category);
create index if not exists complaints_created_at_idx on public.complaints (created_at desc);
create index if not exists complaints_user_id_idx on public.complaints (user_id);
create index if not exists complaints_title_trgm_idx on public.complaints using gin (title gin_trgm_ops);
create index if not exists complaints_description_trgm_idx on public.complaints using gin (description gin_trgm_ops);

-- ------------------------------------------------------------- ai_analyses
create table if not exists public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  predicted_category text check (predicted_category in (
    'roads_potholes','garbage_sanitation','streetlights','waterlogging_drainage',
    'public_infrastructure','water_supply','other'
  )),
  summary text check (summary is null or char_length(summary) <= 300),
  evidence_description text,
  inferred_notes jsonb,
  suggested_severity text check (suggested_severity in ('low','medium','high','critical')),
  severity_reason text,
  confidence_score double precision check (confidence_score is null or (confidence_score >= 0 and confidence_score <= 1)),
  verify_notes jsonb,
  ai_model text,
  analysis_status text not null default 'pending' check (analysis_status in ('pending','completed','failed','skipped')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists ai_analyses_complaint_idx on public.ai_analyses (complaint_id, created_at desc);

-- ------------------------------------------------------- complaint_history
create table if not exists public.complaint_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  changed_by uuid references public.profiles (id) on delete set null,
  old_status text check (old_status is null or old_status in ('submitted','under_review','in_progress','resolved','rejected')),
  new_status text not null check (new_status in ('submitted','under_review','in_progress','resolved','rejected')),
  remarks text check (remarks is null or char_length(remarks) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists complaint_history_complaint_idx on public.complaint_history (complaint_id, created_at);

-- ---------------------------------------------------------- notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  complaint_id uuid references public.complaints (id) on delete cascade,
  title text not null check (char_length(title) <= 160),
  message text not null check (char_length(message) <= 600),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ------------------------------------------------------- duplicate_matches
create table if not exists public.duplicate_matches (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  similar_complaint_id uuid not null references public.complaints (id) on delete cascade,
  similarity_score double precision not null check (similarity_score >= 0 and similarity_score <= 1),
  match_reason text,
  created_at timestamptz not null default now(),
  constraint duplicate_pair_unique unique (complaint_id, similar_complaint_id),
  constraint duplicate_pair_distinct check (complaint_id <> similar_complaint_id)
);

-- ------------------------------------------------------------- utilities
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists complaints_set_updated_at on public.complaints;
create trigger complaints_set_updated_at
before update on public.complaints
for each row execute function public.set_updated_at();

-- Keep location in sync with lat/lng.
create or replace function public.set_complaint_location()
returns trigger
language plpgsql
as $$
begin
  if new.latitude is not null and new.longitude is not null then
    new.location = st_setsrid(st_makepoint(new.longitude, new.latitude), 4326)::geography;
  end if;
  return new;
end;
$$;

drop trigger if exists complaints_set_location on public.complaints;
create trigger complaints_set_location
before insert or update of latitude, longitude on public.complaints
for each row execute function public.set_complaint_location();

-- Every new auth user gets a citizen profile. Role in metadata is ignored.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'Citizen'), '@', 1)),
    new.email,
    'citizen'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Users can never change their own role, even with a direct update.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if new.role is distinct from old.role then
    if current_setting('request.jwt.claim.role', true) = 'service_role'
       or current_user in ('postgres', 'supabase_admin', 'service_role') then
      return new;
    end if;
    raise exception 'Changing a role is not allowed';
  end if;
  if new.id is distinct from old.id then
    raise exception 'Changing the profile id is not allowed';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_profile_role();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- ------------------------------------------------------------ RLS setup
alter table public.profiles enable row level security;
alter table public.complaints enable row level security;
alter table public.ai_analyses enable row level security;
alter table public.complaint_history enable row level security;
alter table public.notifications enable row level security;
alter table public.duplicate_matches enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists complaints_select_own on public.complaints;
create policy complaints_select_own on public.complaints
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists ai_analyses_select_own on public.ai_analyses;
create policy ai_analyses_select_own on public.ai_analyses
for select to authenticated
using (
  exists (
    select 1 from public.complaints c
    where c.id = ai_analyses.complaint_id
      and (c.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists complaint_history_select_own on public.complaint_history;
create policy complaint_history_select_own on public.complaint_history
for select to authenticated
using (
  exists (
    select 1 from public.complaints c
    where c.id = complaint_history.complaint_id
      and (c.user_id = auth.uid() or public.is_admin())
  )
);

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists duplicate_matches_select_own on public.duplicate_matches;
create policy duplicate_matches_select_own on public.duplicate_matches
for select to authenticated
using (
  exists (
    select 1 from public.complaints c
    where c.id = duplicate_matches.complaint_id
      and (c.user_id = auth.uid() or public.is_admin())
  )
);

-- No direct writes from the browser role. All writes go through the server.
revoke insert, update, delete on public.complaints from anon, authenticated;
revoke insert, update, delete on public.ai_analyses from anon, authenticated;
revoke insert, update, delete on public.complaint_history from anon, authenticated;
revoke insert, update, delete on public.duplicate_matches from anon, authenticated;
revoke insert, delete on public.notifications from anon, authenticated;
revoke insert, delete on public.profiles from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
grant select on public.profiles, public.complaints, public.ai_analyses,
  public.complaint_history, public.notifications, public.duplicate_matches to authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
grant update (is_read) on public.notifications to authenticated;

-- ------------------------------------------------------------- functions
create or replace function public.create_complaint(
  p_id uuid,
  p_user_id uuid,
  p_title text,
  p_description text,
  p_category text,
  p_image_path text,
  p_latitude double precision,
  p_longitude double precision,
  p_address_text text,
  p_priority_score double precision,
  p_priority_breakdown jsonb
)
returns public.complaints
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_row public.complaints;
begin
  insert into public.complaints (
    id, user_id, title, description, category, image_path,
    latitude, longitude, address_text, priority_score, priority_breakdown
  )
  values (
    p_id, p_user_id, p_title, p_description, coalesce(p_category, 'other'), p_image_path,
    p_latitude, p_longitude, p_address_text, coalesce(p_priority_score, 0), p_priority_breakdown
  )
  returning * into v_row;

  insert into public.complaint_history (complaint_id, changed_by, old_status, new_status, remarks)
  values (v_row.id, p_user_id, null, v_row.status, 'Report submitted');

  return v_row;
end;
$$;

create or replace function public.change_complaint_status(
  p_complaint_id uuid,
  p_new_status text,
  p_changed_by uuid,
  p_remarks text default null
)
returns public.complaints
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_row public.complaints;
  v_old_status text;
begin
  select * into v_row from public.complaints where id = p_complaint_id for update;
  if not found then
    raise exception 'Complaint not found';
  end if;

  v_old_status := v_row.status;
  if v_old_status = p_new_status then
    raise exception 'The report already has this status';
  end if;

  update public.complaints
  set status = p_new_status
  where id = p_complaint_id
  returning * into v_row;

  insert into public.complaint_history (complaint_id, changed_by, old_status, new_status, remarks)
  values (p_complaint_id, p_changed_by, v_old_status, p_new_status, p_remarks);

  insert into public.notifications (user_id, complaint_id, title, message)
  values (
    v_row.user_id,
    p_complaint_id,
    'Report status updated',
    format('Your report "%s" is now %s.', v_row.title, replace(p_new_status, '_', ' '))
  );

  return v_row;
end;
$$;

create or replace function public.nearby_complaints(
  p_lat double precision,
  p_lng double precision,
  p_radius_m double precision default 1000,
  p_category text default null,
  p_status text default null
)
returns table (
  id uuid,
  title text,
  category text,
  status text,
  severity text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz,
  distance_m double precision
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select
    c.id, c.title, c.category, c.status, c.severity,
    c.latitude, c.longitude, c.created_at,
    st_distance(
      c.location,
      st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
    ) as distance_m
  from public.complaints c
  where c.location is not null
    and st_dwithin(
      c.location,
      st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography,
      p_radius_m
    )
    and (p_category is null or c.category = p_category)
    and (p_status is null or c.status = p_status)
  order by distance_m asc
  limit 50;
$$;

create or replace function public.find_duplicate_candidates(p_complaint_id uuid)
returns table (
  similar_complaint_id uuid,
  title text,
  category text,
  status text,
  created_at timestamptz,
  distance_m double precision,
  similarity_score double precision,
  match_reason text
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with base as (
    select c.* from public.complaints c where c.id = p_complaint_id
  )
  select
    o.id as similar_complaint_id,
    o.title,
    o.category,
    o.status,
    o.created_at,
    st_distance(o.location, b.location) as distance_m,
    round((
      0.5 * greatest(0, 1 - (st_distance(o.location, b.location) / 150.0)) +
      0.35 * greatest(0, least(1, similarity(b.title || ' ' || b.description, o.title || ' ' || o.description))) +
      0.15 * greatest(0, least(1, 1 - (extract(epoch from (now() - o.created_at)) / 86400.0) / 60.0))
    )::numeric, 3)::double precision as similarity_score,
    format(
      '%s m away, %s, reported %s days ago',
      round(st_distance(o.location, b.location))::int,
      case
        when similarity(b.title || ' ' || b.description, o.title || ' ' || o.description) >= 0.8 then 'very similar description'
        when similarity(b.title || ' ' || b.description, o.title || ' ' || o.description) >= 0.55 then 'similar description'
        else 'some matching words'
      end,
      greatest(0, round(extract(epoch from (now() - o.created_at)) / 86400.0)::int)
    ) as match_reason
  from public.complaints o
  join base b on true
  where o.id <> b.id
    and o.category = b.category
    and o.status <> 'rejected'
    and o.location is not null
    and b.location is not null
    and o.created_at >= now() - interval '60 days'
    and st_dwithin(o.location, b.location, 150)
  order by similarity_score desc
  limit 10;
$$;

-- 0003 replaces this function with one more output column. Dropping the old
-- signature first keeps this file safe to run on a database that already has it.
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
  category_counts jsonb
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
      st_clusterdbscan(st_transform(r.location::geometry, 3857), eps := p_radius_m, minpoints := p_min_reports) over () as cluster_id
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
    jsonb_object_agg(p.category, counts.category_count) as category_counts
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

create or replace function public.user_ai_analysis_count(p_user_id uuid, p_since timestamptz)
returns bigint
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select count(*)
  from public.ai_analyses a
  join public.complaints c on c.id = a.complaint_id
  where c.user_id = p_user_id
    and a.created_at >= p_since;
$$;

-- Server-only functions.
revoke all on function public.create_complaint(uuid, uuid, text, text, text, text, double precision, double precision, text, double precision, jsonb) from public, anon, authenticated;
revoke all on function public.change_complaint_status(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.nearby_complaints(double precision, double precision, double precision, text, text) from public, anon, authenticated;
revoke all on function public.find_duplicate_candidates(uuid) from public, anon, authenticated;
revoke all on function public.civic_hotspots(int, double precision, int) from public, anon, authenticated;
revoke all on function public.user_ai_analysis_count(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('complaint-images', 'complaint-images', false, 4194304, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = 4194304,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists complaint_images_owner_select on storage.objects;
create policy complaint_images_owner_select on storage.objects
for select to authenticated
using (
  bucket_id = 'complaint-images'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);
