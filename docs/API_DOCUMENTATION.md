# API documentation

Base path: `/api`. All routes use cookie sessions from Supabase Auth.

Success: `{ "data": ..., "meta"?: { ... } }`
Failure: `{ "error": { "code", "message", "details"? } }`
Status codes: 400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict,
429 rate limited, 413 too large, 415 unsupported media, 500 internal, 503 service unavailable.

Pagination: `page` (≥1) and `pageSize` (1–50, default 10). Meta returns `page`, `pageSize`, `total`,
`totalPages`.
Filters: `status`, `category`, `severity`, `q`, `from`, `to`, `bbox` (`minLng,minLat,maxLng,maxLat`),
`sort` (`newest` | `oldest` | `priority` | `severity`).

## System

### GET /api/health
Public. Returns which environment variables are present. Never returns values.
`{ data: { status: "ok" | "degraded", env: { NAME: boolean } }, meta: { checkedAt } }`

### GET /api/me
Returns `{ data: { user, profile } }`. `user` is `null` when signed out.

### PATCH /api/profile
Auth. Body `{ full_name }`. Updates the caller's name only.

## Complaints

### POST /api/complaints
Auth. `multipart/form-data` with `photo` (required, JPEG/PNG/WebP, max 4 MB, magic bytes checked),
`title`, `description`, `category` (optional, defaults to `other`), `latitude`, `longitude`,
`address_text` (optional). Rate limit: 10 reports per user per hour.
201 with the saved complaint. 413 when the photo is too large, 415 for a wrong file type, 429 for the
limit.

### GET /api/complaints
Auth. The caller's own reports. Same filters and pagination.

### GET /api/complaints/my
Auth. Same as above, with `meta.scope = "mine"`.

### GET /api/complaints/{id}
Auth. Owner or admin. Returns the complaint with `image_url` (signed, about 1 hour) and
`reporter_name` (admins only in practice).

### PATCH /api/complaints/{id}
Auth. Owner only, `title` and/or `description` only, and only while `status = submitted`. 409
otherwise.

### DELETE /api/complaints/{id}
Auth. Owner only, only while `status = submitted`. Removes the row (children cascade) and the image.

### GET /api/complaints/{id}/history
Auth. Owner or admin. Ordered history rows.

### GET /api/complaints/{id}/duplicates
Auth. Owner or admin. Runs `find_duplicate_candidates`, stores the matches and returns them.
Possible duplicates are never merged.

## AI

### POST /api/ai/analyze
Auth. Owner or admin. Body `{ complaintId }`. `maxDuration = 30`.
Rate limits from the database: 1 per complaint per minute, 20 per user per hour (429).
200 `{ data: { analysis, severityUpdated } }`. 503 when Gemini fails; the complaint is kept and the
failure is stored.

### GET /api/ai/analysis/{complaintId}
Auth. Owner or admin. Latest analysis row, or `null`.

## Map

### GET /api/map/complaints
Auth optional. Public fields only: `id`, `title`, `category`, `status`, `severity`, `latitude`,
`longitude`, `created_at`, plus an `is_owner` flag. Rejected reports are excluded.
Query: `status`, `category`, `days`.

### GET /api/map/nearby
Auth. `latitude`, `longitude`, `radius` (10–5000, default 1000), `category`, `status`.
Returns public fields plus `distance_m`, ordered by distance.

### GET /api/map/hotspots
Auth. `min_reports` (default 3), `radius` (default 300 m), `days` (default 90). Takes only
non-rejected reports.

## Admin

All admin routes require the `admin` role; a citizen gets 403.

### GET /api/admin/complaints
All reports, with the same filters and pagination.

### PATCH /api/admin/complaints/{id}/status
Body `{ status, remarks? }`. Allowed moves:
`submitted → under_review | rejected`, `under_review → in_progress | resolved | rejected`,
`in_progress → under_review | resolved | rejected`, `resolved → in_progress`,
`rejected → under_review`. 409 for any other move. Writes history and a notification.

### PATCH /api/admin/complaints/{id}/priority
Body `{ severity?, priority_score?, remarks? }`. Stores the manual score with
`priority_source = 'admin'` and marks severity `admin_verified`.

### GET /api/admin/dashboard
Totals, counts by status, high-priority count, last 30 days, resolved in 30 days, five recent rows.

### GET /api/admin/analytics
Dashboard summary plus category distribution, severity distribution, 30-day trend and average
priority. Every count comes from the `complaint_stats(days)` SQL function, never from a page of
rows.

## Photo assist and Me too

### POST /api/ai/prefill
Signed-in only, multipart field `photo`. The server checks the magic bytes and the 4 MB limit,
asks Gemini for `title`, `description`, `category`, `confidence` and `is_civic_issue` (Zod), and
returns the result. The image is never stored. 25 s budget, one retry on 429/5xx, one model-name
fallback, and a database-based limit of 10 per user per hour (`ai_requests`). Fails with 503 when AI
is down; the report form then lets the person type everything and still submit.

### GET /api/complaints/similar?latitude=&longitude=&category=
Signed-in only. Open reports (not resolved, not rejected) of the same category within 150 m. Returns
`id, title, category, status, severity, created_at, distance_m, supporters_count, supported`. No
user, name, email or photo. Rate limited through `ai_requests` (kind `similar`).

### GET | POST | DELETE /api/complaints/{id}/support
GET returns `{ supporters, supported }`. POST adds Me too and is idempotent (a repeat click returns
the same state). DELETE removes it. Rules: signed in, not your own report, report still open. Each
supporter adds 3 priority points, capped at 15, and the total stays capped at 100. The count is kept
by a database trigger on `complaint_supports`.

## After-photo check (admin)

### POST /api/admin/complaints/{id}/resolution-check
Admin only, multipart field `photo`. Validates the image, stores it at
`resolution/{complaint_id}/{random}.{ext}`, sends the original and the new photo to Gemini and stores
the result in `resolution_checks` (`same_location`, `assessment`, `reason`, `confidence`,
`ai_model`). If AI fails the photo is still saved with `ai_status = failed` and the response
includes a warning. Rate limited to 10 per admin per hour.

### PATCH /api/admin/complaints/{id}/resolution-decision
Admin only. Body `{ checkId, decision: "confirmed_resolved" | "not_resolved", note? }`. Stores
`admin_decision`, `admin_note`, `decided_by`, `decided_at`. A confirmed resolution calls
`change_complaint_status(..., 'resolved')` with a remark; AI never changes a status by itself.
Resolving from the normal status form is still possible and records "No after-photo evidence was
recorded."

## Public home feed

### GET /api/home
No login. Revalidated every 60 seconds. Returns `counters` (`total`, `resolved`, `inProgress`,
`thisWeek`, `open`), anonymous `pins` (rounded coordinates, category, status, urgent flag; maximum
500; no id, title, photo, name or address) and `topReport` (category, status, severity, score,
supporter count, created_at, priority reasons) for the highest-priority open report. When no open
report exists or the data cannot be read, the page shows a clearly labelled example instead.

## Wording

Database status values did not change. The UI shows: `submitted` = Reported, `under_review` = Under
review, `in_progress` = Being fixed, `resolved` = Fixed, `rejected` = Closed. "Urgent" is shown on
open reports with priority 60 or more, or severity high/critical.

## Map popup link rules

Admin: `/admin/complaints/{id}`. Every signed-in person: `/complaints/{id}`. The anonymous home map
sets `anonymous` and shows no links at all.

## Community reports and report detail

### GET /api/complaints/{id}
Signed in only. Returns the whitelist DTO from `report-view`: title, description, category, status,
severity, priority score, address, coordinates, dates, supporters, signed photo URL, tracker history,
the AI summary and a confirmed after photo. It never returns `user_id`, name, email, remarks, verify
notes or the priority breakdown; those extras exist only for the owner and admins in the page data.
A rejected report answers 404 unless the caller is its owner or an admin.

### GET /api/notifications
Signed in only. Own rows only: the latest 20 with `unreadCount`.

### PATCH /api/notifications
Body `{ ids?: uuid[], all?: boolean }` (Zod). Marks own rows read; a foreign id cannot match because the
`user_id` filter is always applied.

### Dashboard
`dashboard_stats(p_user_id, p_days)` is called on the server; there is no public API for it. The
citizen dashboard uses the caller's id, the admin dashboard uses `null` for the whole city. A card
hides its delta when the previous equal period has no rows.

## Shared visibility rule

Every signed-in person can read a non-rejected report and say Me too (except on their own report).
Rejected reports stay visible to their owner and admins. The public home page stays anonymous.
