# Database schema

File: `supabase/migrations/0001_init.sql`. Extensions: `postgis`, `pg_trgm`, `pgcrypto`.

## Enumerated values

- category: `roads_potholes`, `garbage_sanitation`, `streetlights`, `waterlogging_drainage`,
  `public_infrastructure`, `water_supply`, `other`
- status: `submitted`, `under_review`, `in_progress`, `resolved`, `rejected`
- severity: `low`, `medium`, `high`, `critical`
- role: `citizen`, `admin`
- severity_source: `ai_suggested`, `admin_verified`
- priority_source: `system`, `admin`
- analysis_status: `pending`, `completed`, `failed`, `skipped`

## Tables

### profiles
`id` uuid pk → auth.users(id) on delete cascade, `full_name`, `email`, `role` (default citizen),
`avatar_url`, `created_at`, `updated_at`.
A trigger on `auth.users` insert always creates a citizen profile and ignores any role in signup
metadata. Another trigger raises an exception on any role change that does not come from the
service role.

### complaints
`id` uuid pk, `user_id` → profiles, `title` (3–120), `description` (10–2000), `category`,
`image_path` (storage path, not a URL), `latitude`, `longitude` (range checked), `location`
geography(Point,4326) set by trigger, `address_text`, `severity`, `severity_source`,
`priority_score` (0–100), `priority_breakdown` jsonb, `priority_source`, `priority_updated_by`,
`priority_updated_at`, `status`, `created_at`, `updated_at`.
Indexes: GIST on `location`; btree on `status`, `category`, `created_at`, `user_id`; GIN trigram on
`title` and `description`.

### ai_analyses
One row per attempt. `complaint_id` cascade, `predicted_category`, `summary` (≤300),
`evidence_description`, `inferred_notes` jsonb, `suggested_severity`, `severity_reason`,
`confidence_score` (0–1), `verify_notes` jsonb, `ai_model`, `analysis_status`, `error_message`
(sanitised), `created_at`. The newest row is the current analysis.

### complaint_history
`complaint_id` cascade, `changed_by`, `old_status`, `new_status`, `remarks`, `created_at`. Written
on creation and on every status change.

### notifications
`user_id`, `complaint_id`, `title`, `message`, `is_read`, `created_at`. Written by the status
change function.

### duplicate_matches
`complaint_id`, `similar_complaint_id`, `similarity_score`, `match_reason`, `created_at`.
Unique pair, and the two ids must differ. All child rows cascade on complaint delete.

## SQL functions

| Function | Purpose |
| --- | --- |
| `create_complaint(...)` | Inserts the complaint and its first history row atomically. |
| `change_complaint_status(...)` | Updates status, adds a history row and a notification atomically. |
| `nearby_complaints(lat, lng, radius_m, category, status)` | `ST_DWithin` search that returns distance. |
| `find_duplicate_candidates(complaint_id)` | Same category, within 150 m, last 60 days, not rejected, not itself. Score = 0.5 × distance + 0.35 × text similarity + 0.15 × recency; keeps ≥ 0.4. |
| `civic_hotspots(min_reports, radius_m, days)` | `ST_ClusterDBSCAN` in Web Mercator over non-rejected complaints; returns centroid, count, category counts, latest report and severity. |
| `user_ai_analysis_count(user_id, since)` | Rate-limit helper used by the AI service. |

All functions are `security definer` with `set search_path = public`, and `EXECUTE` is revoked from
`public`, `anon` and `authenticated`. Only the server (secret key) calls them.

## RLS summary

- Authenticated users select their own complaints, history, analyses and notifications; admins
  select all.
- No direct insert, update or delete for `anon` or `authenticated` on complaints, ai_analyses,
  complaint_history or duplicate_matches.
- Profiles: select own or admin; update `full_name` and `avatar_url` only (column grants).
- Storage: signed URLs only; the bucket is private and objects are readable by the owner folder or
  an admin.

## Migration 0002 — server grants

`GRANT USAGE ON SCHEMA public`, `EXECUTE` on all functions, `SELECT/INSERT/UPDATE/DELETE` on all
tables and `USAGE/SELECT` on all sequences to `service_role`, plus `ALTER DEFAULT PRIVILEGES` for
functions, tables and sequences so a fresh database works. `anon` loses direct write rights.

## Migration 0003 — supports, after-photo checks and usage

| Object | Details |
| --- | --- |
| `complaints.supporters_count` | integer, default 0, kept by a trigger on `complaint_supports`. |
| `complaints.severity_rank` | smallint 0–4, set by a trigger from `severity`; used to sort the priority queue. |
| `complaint_supports` | `id`, `complaint_id` (cascade), `user_id` (cascade), `created_at`, unique `(complaint_id, user_id)`. |
| `resolution_checks` | `id`, `complaint_id` (cascade), `after_image_path`, `uploaded_by`, `same_location`, `assessment`, `reason`, `confidence`, `ai_model`, `ai_status`, `error_message`, `admin_decision`, `admin_note`, `decided_by`, `decided_at`, `created_at`. |
| `ai_requests` | `id`, `user_id`, `kind` (`prefill`, `analysis`, `resolution_check`, `similar`), `complaint_id`, `status` (`ok`, `failed`, `rate_limited`), `latency_ms`, `model`, `created_at`. Database-based rate limits and usage. |

Indexes: `complaints(priority_score desc, severity_rank desc, created_at desc)`, a partial index on
open reports by category, `complaints(user_id, status)`, and one index per new table's lookup
columns.

RLS is on for all three new tables. Citizens select only their own support rows, checks on their own
reports and their own usage rows; admins select all. No direct writes for `anon` or `authenticated`;
the server (secret key) writes after its own checks.

## Migration 0003 — functions

| Function | Purpose |
| --- | --- |
| `nearby_open_count(complaint_id)` | count of open reports of the same category within 150 m, excluding itself. |
| `nearby_open_ids(complaint_id)` | ids of those reports, so their priority is refreshed too. |
| `public_complaint_stats()` | public counters: total (not rejected), resolved, in progress, this week, open. |
| `complaint_stats(days)` | JSON with total, by status, by category, by severity, daily trend, last N days, resolved in N days, high priority, average priority. |
| `civic_hotspots(min_reports, radius_m, days)` | updated to also return `complaint_ids uuid[]`; the `counts.category_count` fix is unchanged. |
| `sync_supporters_count()` | trigger that keeps `supporters_count` correct. |

All keep `search_path = public, extensions, pg_temp` where they use PostGIS, are `security definer`,
and `EXECUTE` is revoked from `public`, `anon` and `authenticated` and granted to `service_role`.

## Migration 0004 — dashboard, search and hardening

- `dashboard_stats(p_user_id uuid, p_days integer)` returns JSON: `periodDays`, four cards
  (`total`, `resolved`, `inProgress`, `thisWeek`) with `value`, `previous` and a daily `daily` array,
  the period `trend` and `statusCounts`. `p_user_id = null` means the whole city. Server only.
- New indexes: `complaints_address_trgm_idx` (search on address), `notifications_unread_idx` (partial,
  unread bell), `complaints_visible_created_idx` (partial, community list).
- Trigger functions (`set_updated_at`, `set_complaint_location`, `complaints_set_severity_rank`,
  `sync_supporters_count`, `protect_profile_role`) are no longer executable by `anon` or `authenticated`.
- 0001-0003 are idempotent: `search_path = public, extensions, pg_temp` at the top of 0001 for
  `geography` and `gin_trgm_ops`, and every function that uses PostGIS carries the same path.
  `civic_hotspots` is dropped before it is replaced, and the `counts.category_count` fix is in 0001 too.
Priority scoring itself stays in TypeScript (`src/server/services/priority.ts`), so there is one
source of truth. `npm run recalc:priority` refreshes every system-scored report and never touches
`priority_source = 'admin'`.
