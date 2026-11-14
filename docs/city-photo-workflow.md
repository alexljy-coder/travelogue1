# Country → City → Photos

In Admin → Photos → Import Lightroom JPEGs, select files, choose a Country and City once, and review Nice/Record in the batch table. Create missing geography inline without losing the file selection. Recognized folder classifications are retained and Personal files are skipped before any upload. The selected City is locked once processing begins. Imported photos remain Draft; publish a ready photo using its saved City. Hotel imports still use Hotel geography.

New normal photos have no Trip or named Location requirement. Existing Trip and Location public URLs remain available as a historical archive. Existing photo links stay in place when City and context are unchanged; changing a legacy photo's City or context detaches its historical links. A legacy cover still uses the existing cover eligibility checks. Former Trip/Location admin pages lead back to the dashboard.

## Hosted rollout

1. Back up the database and pause imports. Confirm all earlier migrations are applied. Review `supabase migration list` and `supabase db push --dry-run`; only `20261114000100_city_photo_workflow.sql` should be pending.
2. Apply the new migration, then deploy the matching app. No R2 or environment changes are needed. Finish or clean up old in-flight batches before switching; retries from the new City workflow cannot reassign old reservations made without City.
3. In the Supabase SQL Editor, list photos that still need a City:

   ```sql
   select id, filename, status, trip_id, location_id
   from public.photos
   where context = 'travel' and city_id is null
   order by created_at, id;
   ```

   The migration derives City only from existing Location records and leaves unresolved photography Draft. The local upgrade fixture has one unresolved Draft. The hosted count is unknown.
4. Import a mix of Nice and Record JPEGs into one City; confirm each Draft shows that City. Publish a photo without Trip or Location and check Photos and, for SG, Singapore. Check a legacy Trip URL, verify a legacy photo under a Draft parent remains hidden, and try a Hotel import. No source key or exact GPS should be public.

The migration preserves photo IDs, R2 objects, derivative profiles and private EXIF. Legacy parent visibility remains in force; city-only photos are checked against their own publication and processing state. The public media endpoint still checks visibility for each request.
