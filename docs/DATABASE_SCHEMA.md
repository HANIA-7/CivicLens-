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
