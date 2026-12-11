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
priority.
