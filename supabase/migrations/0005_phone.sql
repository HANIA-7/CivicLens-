-- CivicLens 0005: reporter phone numbers (typed by the user, not OTP-verified).
-- Additive only. Functions are replaced, never dropped data.
-- Existing reports keep reporter_phone null. A later profile edit never
-- changes a report: the number is a snapshot taken when the report is created.

-- ---------------------------------------------------------------- profiles
alter table public.profiles add column if not exists phone text;
alter table public.profiles
  add column if not exists phone_verified boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_phone_format'
  ) then
    alter table public.profiles
      add constraint profiles_phone_format
      check (phone is null or phone ~ '^\+91[6-9][0-9]{9}$');
  end if;

  -- phone_verified may only be true when a number exists. There is no OTP yet,
  -- so nothing in the app ever sets it to true.
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_phone_verified_check'
  ) then
    alter table public.profiles
      add constraint profiles_phone_verified_check
      check (phone_verified = false or phone is not null);
  end if;
end
$$;

-- -------------------------------------------------------------- complaints
alter table public.complaints add column if not exists reporter_phone text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'complaints_reporter_phone_format'
  ) then
    alter table public.complaints
      add constraint complaints_reporter_phone_format
      check (reporter_phone is null or reporter_phone ~ '^\+91[6-9][0-9]{9}$');
  end if;
end
$$;

-- --------------------------------------------------------- create_complaint
-- The new parameter is last and defaults to null, so an old call still works.
drop function if exists public.create_complaint(
  uuid, uuid, text, text, text, text, double precision, double precision, text, double precision, jsonb
);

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
  p_priority_breakdown jsonb,
  p_reporter_phone text default null
)
returns public.complaints
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_row public.complaints;
  v_phone text;
begin
  -- Snapshot the profile number now. An invalid or missing profile number
  -- stores null rather than failing the report.
  if p_reporter_phone is null then
    select pr.phone into v_phone from public.profiles pr where pr.id = p_user_id;
  else
    v_phone := p_reporter_phone;
  end if;

  if v_phone is not null and v_phone !~ '^\+91[6-9][0-9]{9}$' then
    v_phone := null;
  end if;

  insert into public.complaints (
    id, user_id, title, description, category, image_path,
    latitude, longitude, address_text, priority_score, priority_breakdown, reporter_phone
  )
  values (
    p_id, p_user_id, p_title, p_description, coalesce(p_category, 'other'), p_image_path,
    p_latitude, p_longitude, p_address_text, coalesce(p_priority_score, 0), p_priority_breakdown, v_phone
  )
  returning * into v_row;

  insert into public.complaint_history (complaint_id, changed_by, old_status, new_status, remarks)
  values (v_row.id, p_user_id, null, v_row.status, 'Report submitted');

  return v_row;
end;
$$;

revoke all on function public.create_complaint(
  uuid, uuid, text, text, text, text, double precision, double precision, text, double precision, jsonb, text
) from public, anon, authenticated;

grant execute on function public.create_complaint(
  uuid, uuid, text, text, text, text, double precision, double precision, text, double precision, jsonb, text
) to service_role;
