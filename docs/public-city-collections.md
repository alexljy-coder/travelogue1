# Public city collections rollout

On 2026-11-15 the live homepage showed “The archive is temporarily unavailable.”
An anonymous read using the project's configured public Supabase endpoint returned
HTTP 200 for `photos.select(id)`, but HTTP 400 / PostgreSQL 42703 for the photo
projection including `city_id`: “column photos.city_id does not exist”. The
frontend expects the direct City column; this points to unapplied schema on the
configured database. Confirm Vercel targets that same project and inspect its
migration history before applying anything.

1. Pause imports and back up the correct hosted Supabase database.
2. Review `supabase migration list --remote` and
   `supabase db push --remote --dry-run` (older CLI: use `--linked`).
   If the City migration is absent, the expected pending order is
   20261114000100_city_photo_workflow.sql, then
   20261115000100_public_city_collections.sql. If City is already applied,
   only the latter should be pending. Stop on unexpected earlier versions
   or schema/history discrepancies.
3. Apply with `supabase db push --remote`, verify both versions in remote
   history, then push the matching code to the Vercel production branch.
   No environment or R2 change is needed.
4. Check the homepage, city index, a city-only photo in its gallery and UUID
   detail, Singapore, a legacy Trip, and a Hotel. A city with no public
   normal photos should not appear. Unpublish a test photo and confirm
   a fresh image request and gallery no longer expose it; restore its status.

The collection RPC is read-only and security invoker. It adds a partial lookup
index, not a cover field, policy exception, or change to media authorization.
The homepage no longer queries legacy context for display. Operational failures
get an unavailable state; successful zero-row queries get empty states.
