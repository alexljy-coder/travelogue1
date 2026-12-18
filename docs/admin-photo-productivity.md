# Admin photo productivity

## Import limits and recovery

A batch accepts **30 eligible JPEGs**. Personal-folder exclusions do not consume the eligible limit. Client scan, API Zod validation and `admin_create_import_batch` enforce the same limit. Each JPEG still has a **25 MiB / 80 MP** maximum. Sources remain unchanged/private; derivatives remain 3200/1920/960/480 with legacy profile support. New records are Draft.

Three workers cover reading, SHA-256, prepare, direct signed R2 PUT and derivative processing. Each worker handles one file at a time; there is no thirty-original Next.js request. Metadata endpoints retain their 16 KiB body cap and per-photo 120-second server duration. Browser read/hash deadlines remain 30 seconds, metadata 45 seconds, uploads 120 seconds and processing responses 150 seconds. Signed upload authorization, leases, idempotent identities, checksum duplicate protection and compensating cleanup are unchanged.

Only three files are read/hashed at once (at most 75 MiB of source bytes, plus transient copies/browser overhead). No batch-wide byte buffers or image previews are constructed. This is a per-tab concurrency bound, not a global deployment quota. Actual Vercel CPU/memory capacity and full-resolution thirty-photo timing must be verified with the owner's hosting plan; local synthetic tests cannot establish those limits.

Rows show queued, detailed processing stage, completed or failed. Overall progress counts completed + failed settled tasks; the summary distinguishes successful imports, existing duplicates and failures. Retry skips completed/existing entries and retains request IDs. An uncertain request stops dequeuing, waits for already-started workers, leaves the batch unfinished and points to Recent import status. It never assumes a timed-out operation rolled back. The synchronous submission lock prevents double-click submission. Country/City and Hotel context remain locked after work begins, so retries cannot silently reassign successful photos.

## Photo Manager

`/admin/photos` offers table and thumbnail grid modes over the same current-page selection, filters and mutations. Country/City, status, classification, Featured and literal filename substring filters execute in Supabase. Import/capture ordering uses a UUID tie-breaker; unknown capture dates sort last. Pages contain 30, 60 or 100 records, with exact counts. Only the current page is sent to the browser. Supporting Country/City/Hotel catalogs use the existing bounded catalog reader; geography filters derive Hotel geography through its Hotel without altering photo ownership. There are four logical list/catalog reads, not a per-photo query pattern. Very large geography catalogs could eventually warrant a joined admin query rather than UUID filters; this change adds no new query RPC.

Table shows filenames, thumbnails, geography, publication/classification/Featured, captions and detailed editor links. Grid prioritizes thumbnails and exposes geography/caption under details. Both views provide the same updates. Switching views preserves selection; filter/page URL changes reset selection. Select-all and every bulk request are limited to the current page (server maximum 100 unique UUIDs). There is no bulk deletion.

Status/classification/Featured/City changes persist immediately. Country is not an independent photo field: choose Country, then City to persist. Captions require explicit confirmation. Hotel geography is edited on its Hotel, never through a photo City assignment. Draft/Record demotion clears Featured; requesting Featured never automatically publishes or changes classification.

The server action independently requires the singleton administrator, validates a strict field allowlist and uses at most three update workers. Each row reads fresh values and delegates to the detailed editor's `savePhotoEdit`, preserving City-only normal publication, Hotel validation, RLS and confirmed UPDATE-returning snapshots. Bulk responses report each success/failure. Validation/DB failures return persisted state; uncertain transport outcomes block further changes until a reload. No public caching, storage delivery or privacy rules change. Public pages and media authorization already recheck current state without shared caching.

## Migration and rollout

New migration: `20261218000100_admin_photo_batches.sql`. It only replaces the existing invoker/admin-only batch RPC with a thirty-file check. Existing table checks already allow thirty; reservation capacity comes from the immutable batch row. Existing RPC grants remain in place. No objects, records, photo IDs, relationships, R2 keys, policies or credentials change. Generated types are unchanged because signatures/tables are unchanged.

1. Commit/review this change. Confirm hosted migration history matches all earlier repository migrations.
2. From the linked repository, run `supabase migration list --linked` and `supabase db push --linked --dry-run`. The only new pending migration should be the file above. Stop and reconcile any unexpected migration.
3. Run `supabase db push --linked` yourself. Alternatively run the new file once in Supabase SQL Editor and reconcile CLI migration history before subsequent CLI pushes. Never rerun old migrations or reset hosted data.
4. Push the reviewed Git branch through the normal GitHub → Vercel workflow after the migration. No new environment variables, dependencies or Cloudflare settings are required. The old client remains compatible with the raised DB cap.
5. Verify the acceptance checklist below before using large real batches. No hosted migration, push, deployment or Cloudflare change is performed by this implementation.

## Acceptance checklist

- Select 30 controlled Lightroom JPEGs; choose Country/City once; set Nice, override some Record. Confirm review, progress and Draft results. A 31st eligible file must block import. Confirm Personal-folder files are skipped without upload.
- Induce a controlled failure using a local/test environment; successful photos remain, retry processes only failures, checksum duplicates are reused without reassignment. Do not disrupt the production bucket to test cleanup.
- Check Hotel-preselected Add Photos still assigns directly to Hotel, with no normal geography association.
- At `/admin/photos`, exercise filters, import/capture sorting and 30/60/100 pagination. Select individual/all page records, switch table/grid, then change page/filter and confirm selection resets.
- Inline publish a City-assigned normal photo, change caption/classification/City and reload. Publish without City: actionable error and persisted Draft. Withdraw Published immediately and check anonymous detail/image access becomes unavailable.
- Bulk publish eligible and unassigned photos together; check exact per-row successes/failures. Try Featured on Draft/Record, then on Published Nice. Check homepage/World cover eligibility and existing rotating covers after reload.
- Check bulk City assignment rejects Hotel photos rather than moving them into normal geography. Confirm Hotel galleries remain separate.
- Check desktop/tablet/390/320px, private GPS/source protection, detailed editor and existing public routes.

## Local verification

Use `node --import tsx --test --test-concurrency=1 tests/*.test.ts` for the complete suite on memory-constrained machines (parallel PGlite processes can exhaust local memory). Run `pnpm lint`, `pnpm typecheck`, `node --import tsx scripts/generate-database-types.ts --check`, and `pnpm build`.

Browser scripts: `scripts/smoke-photo-manager.mjs` and `scripts/smoke-photo-batch.mjs`. Use the existing disposable `scripts/preview-fixture.ts` with `LOCAL_FIXTURE_ADMIN_TOKEN=fixture-edit-token LOCAL_FIXTURE_PHOTO_EDIT=1 LOCAL_FIXTURE_MANAGER=1 LOCAL_FIXTURE_WORLD=1`, a local Next instance at port 3031 pointed only at fixture port 54329, and `PLAYWRIGHT_MODULE_PATH` pointing to an installed Playwright. Private thumbnails/API/R2 are mocked only in browser tests; SQL/RLS/Sharp/cleanup are exercised separately in automated tests. Actual Safari/hosted R2 behavior remains manual acceptance.

### Results for this change

- Full suite: **126/126 passed** with test concurrency 1 (119 existing + 7 new regressions). New coverage includes thirty real small JPEGs through Sharp, SQL ledger and fake R2; mixed classification/City persistence; partial failure/cleanup/retry; request limits; bounded workers and pause/drain; manager persisted snapshots/validation/authorization; public World/withdrawal behavior.
- Chromium manager fixture: passed table/grid selection, current-page selection, pagination/filter reset, publish/draft, Featured demotion, caption rejection/rollback and reload, mixed bulk publication, bulk City/classification/Featured and no viewport overflow at 1440/768/390/320px. Table scroll stays inside its horizontal container.
- Chromium importer fixture: passed thirty files, rejected thirty-one, one City, Nice/Record override, three active files maximum, duplicate-click guard, individual/overall progress, partial success and failed-only retry; all four responsive widths passed. Browser transport is mocked; no hosted or bucket traffic.
- Initial default parallel test execution exhausted a local test process; bounded full-suite execution passed. One existing cap assertion was intentionally updated from eleven to thirty-one. This does not change application concurrency.
- Final lint, typecheck, migration-derived type-drift check and webpack production build passed. Production route smoke passed against a build with hosted credentials intentionally unset (fail-closed/private redirect checks).
- Existing detailed-editor Chromium regression passed: City/classification/metadata persistence, publish/withdrawal, visible SQL/validation failures, reload and Hotel editing. Actual hosted sources/derivatives were not requested.
