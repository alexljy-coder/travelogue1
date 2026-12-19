# Implementation status

Milestones 1–7 are complete per the owner. M7.3 Hotel simplification is implemented and locally verified on 2026-10-04. Stay is removed; Hotel owns current opinion and direct photography. Its new migration/deployment and hosted acceptance remain owner steps. Historical M6/M7/M7.1 descriptions below are superseded by the M7.3 section. No remote migration, deployment or infrastructure mutation was performed.

## Implemented

- Entire Build Bible read; product source unchanged. Owner's eight resolved decisions recorded before implementation.
- One TypeScript/Next.js App Router application with public photography pages and dynamic /admin/login + protected /admin shell.
- Supabase environment validation and separate cookie-free public/session server clients. No privileged API key, browser Auth client, signup route or development bypass.
- Password sign-in, validated session + singleton administrator check, sign-out and admin-only session-refresh proxy. HttpOnly/SameSite cookies, Secure in production; private/no-store admin responses. Protected layout/page/action independently enforce authorization.
- One atomic versioned migration: 20260930000100_v1_foundation.sql. Creates all ten archive tables plus private single-admin identity, date/rating/context/assignment/readiness/Featured constraints, RESTRICT relationships, timestamps, indexes, grants and RLS.
- Photo IDs rather than slugs; optional editorial ordering; distinct public review/private internal notes; preserved GPS excluded from public columns.
- Parent-aware anonymous reads and column privacy; authenticated archive access requires the singleton administrator. Unrelated authenticated users receive zero rows and cannot mutate. Private identity cannot be browser-managed.
- Typed publishing/cover eligibility preflight helpers for future photo/Stay workflows; Trip/Location status can now be edited in admin.
- Generated Supabase-compatible table/relationship types from migrated PostgreSQL catalog and drift-check script.
- 101 current automated tests, including real embedded PostgreSQL RPCs/constraints/grants/RLS, Sharp JPEG/WebP/EXIF processing, authenticated API boundaries and fake-R2 failure/retry/deletion scenarios. No production bucket access.
- Production-server smoke checks against the build's actual configuration, all admin route guards, private image/storage endpoints, unauthorized upload operations, cache/privacy headers, absent registration routes and public Photo/Trip/Location behavior. Missing configuration is separately covered by unit tests.
- Exact dependency pins/lockfile, Node 24/pnpm tooling, lint/typecheck/build scripts, CI workflow and local Supabase config with signup disabled.
- Setup guides explaining hosted Auth/migrations and private R2 credentials/CORS/controlled testing. .env.example contains empty variable names only; no real credentials committed.
- Hosted verification complete, as confirmed by the owner: the Supabase migration was applied successfully, the singleton administrator was provisioned, local authentication was verified, and the Vercel deployment was successfully tested against hosted Supabase.
- Admin Dashboard/Trips/Locations navigation; paginated lists, create/edit forms, optional historical dates, purpose/description/status and optional numeric editorial ordering.
- Inline Country/City creation and existing City selection, editable slug suggestions, optional manual coordinates and matching-identity reuse.
- Trip–City and Trip–Location membership management with optional sequence/visited_at. New Location creation can attach directly to a Trip; shared Location City edits maintain related Trip geography atomically.
- Safe confirmed deletion: Trip/joins only, preserving Countries/Cities/Locations; Photos/Stays block Trip deletion, and references block Location deletion or used membership removal.
- Milestone 2 migration 20260930000200_admin_geography_workflow.sql: seven narrow invoker-rights transaction functions. Applied and manually verified against hosted Supabase per the owner's Milestone 3 instruction.
- Clear field errors with preserved input, useful empty states and deferred cover selection. Milestone 2 added no public Trip/Photo, Hotel/Stay or Map features.
- Private Travel photo browser ingestion: ten eligible JPEGs per batch, folder classification, Personal exclusion before byte reads, explicit loose-file fallback/confirmation, source SHA-256 and per-photo results/retry.
- Server-side S3 SDK/credentials with a two-minute single-part upload capability, server-only multipart completion/abort, source-byte/hash/dimension verification, EXIF extraction and four metadata-free non-upscaled WebPs. UUID storage keys; source retained unchanged.
- Photos admin navigation/list/import/detail/edit, secure no-store previews/source download, private GPS display, Trip/Location assignment and publication/Featured validation using existing parent/membership rules.
- New migration 20261001000100_private_photo_ingestion.sql: admin-only import_items operation/recovery ledger and ten invoker-rights RPCs. Existing Photo model, public privacy/RLS and applied migrations unchanged. Applied and manually verified by the owner before Milestone 4; never applied remotely by the agent.
- Durable checksum/request idempotency, claims/leases, prompt upload cancellation, compensating cleanup with uncertain-commit protection, recoverable failures and safe storage-aware deletion. Deletion withdraws visibility and verifies all five objects gone before deleting the Photo row.
- Required server R2 environment names plus optional jurisdiction configuration; detailed owner setup and ten-photo manual procedure in r2-setup.md. No remote Cloudflare changes.

Milestone 3 verification run on 2026-10-01:

| Check | Result |
| --- | --- |
| pnpm lint | Pass |
| pnpm typecheck | Pass; generates Next route types first |
| pnpm test | Pass, 58/58 |
| pnpm db:types:check | Pass |
| pnpm build | Pass; public placeholder static, all admin routes dynamic |
| pnpm test:smoke | Pass; configured/no-session local production build, Photo pages/private media/storage and all import operations rejected without authentication |
| Build Bible Git diff | No changes |
| Applied migrations Git diff | No changes |

## In Progress

- Owner confirmation of migration history, M7.3 application/coordinated deployment and real-content acceptance; see m73-acceptance.md.

## Not Started

- Interactive Map remains deferred by the owner’s Milestone 7 brief; provider choice is still open.
- Trip/Location explicit cover selection and drag-and-drop ordering UI. Hotel cover selection is implemented.
- Importer refinements, grouping/suggestions and broader browser/performance work. Re-import/replacement remains Phase 2.
- Map, About, final visual design/branding, broader performance/accessibility work and final release checks.

## Known Issues

- Embedded PostgreSQL uses test-only Auth objects; automated ingestion/security tests use fake R2, not destructive production access. Milestones 1–3 hosted verification are owner-reported. Milestone 4 browser/production checks read existing anonymous-visible hosted Photos/derivatives without remote writes. Milestone 4 is deployed/accepted per the owner; Milestone 5 is also deployed/accepted per the owner; Milestones 6–7 are accepted per the owner; M7.1 hosted acceptance is pending.
- M1–M7 migrations are applied per the owner. M7.1 adds only 20261003000100_hotel_archive_refinement.sql; review/apply it manually. Do not rerun/reset applied migrations.
- Folder picker preserves paths where supported. Loose-file drag/drop requires explicit Nice/Record and Personal-exclusion confirmation; lost classification cannot be inferred. Recursive dropped-directory traversal is deferred. Exact-byte duplicates are reused, not replaced; different exports of the same image are not reconciled.
- Current source limit: ten eligible JPEGs, 25 MiB/file and 80 megapixels; no 4000px restriction, sequential bounded processing. The initial Vercel import proof is owner-verified; future larger-volume CPU/memory/runtime capacity still needs measurement. Export quality/sharpening and untagged source profile are not retrospectively verifiable. No automatic orphan sweeper/background recovery is introduced; hard interruptions retain traceable state for manual cleanup after lease expiry.
- Next's current lint dependencies require ESLint 9/TypeScript <6.1; ESLint 9.39.5 emits an upstream support/deprecation warning. Peer-compatible versions are pinned; review a compatible tooling upgrade when available. This is a development-tooling limitation, not a security bypass.
- Hotel cover selection now validates eligible ready Published Nice Hotel photos in the save RPC; public queries independently validate visibility/membership and fall back safely. Trip/Location selectors remain deferred.
- Map/tile selection remains deferred. Public delivery intentionally has no shared cache; it checks visibility per image and streams through Vercel. A later traffic/cost optimization must preserve parent-aware withdrawal. Already authorized/in-flight/downloaded bytes cannot be recalled. No unresolved product conflict was found.
- Canonical-domain/OG image configuration remains deferred. Hotel Photo detail now derives curated Hotel/City/Country geography directly from Hotel.
- The local Turbopack persistence cache failed during preview startup. Responsive verification used `pnpm dev --webpack`; the established Webpack production build passed. Next dev generated AGENTS.md/CLAUDE.md with its version-specific documentation guidance.

## Architecture Decisions Made During Development

See decisions.md and technical-plan.md for rationale:

- Authenticated rows are admin-only; anonymous safe-column grants prevent private GPS/notes from leaking to another authenticated user.
- Cookie-free public clients and validated HttpOnly server-side Auth keep public and admin access separate.
- Singleton database identity replaces any public roles/metadata authorization. is_admin exposes only a boolean.
- Atomic migration lands schema/grants/RLS together and revokes schema creation from browser-facing roles.
- Manual minimal Next initialization uses pnpm with exact dependency pins; supported Webpack production build, no custom bundler setup.
- PGlite provides real PostgreSQL security tests/type generation without Docker or production secrets. Test migration discovery excludes macOS AppleDouble files.
- Typecheck generates Next declarations first so CI/fresh checkouts do not require an existing build.
- Independently guarded Server Actions plus small invoker-rights RPCs handle multi-row content transactions under unchanged RLS.
- Explicit City membership is maintained on Location attachment/City edits; no automatic historical City removal.
- Country/City identities are reused without overwriting metadata; confirmed deletion never cascades archive records.
- Production smoke checks respect Next's build-time public environment configuration; catalog-derived database types include RPC signatures.
- Single-part multipart transport avoids Vercel's request-body ceiling while keeping finalization/abort and reusable R2 credentials server-side.
- UUID object prefixes follow the owner's Milestone 3 instructions. Original GPS-bearing JPEGs stay admin-only; derivatives strip metadata.
- Durable per-file state/leases and exact-byte checksum identity provide bounded recovery, not a job queue/replacement system.
- Missing Photo visibility alone is not proof of deletion; completion requires a readable deleted tombstone to avoid mistaking authorization loss for success.

## Milestone 3 files and manual acceptance

See r2-setup.md for exact Cloudflare permissions, variables, CORS, migration and controlled test steps. New/materially changed files:

- `.env.example`, `package.json`, `pnpm-lock.yaml`.
- `supabase/migrations/20261001000100_private_photo_ingestion.sql`, generated `src/types/database.ts`.
- `src/lib/photos/{model,image,ingestion,repository,api-boundary}.ts`, `src/lib/r2/{config,storage}.ts`, `src/lib/validation/photo.ts`.
- `src/app/admin/(protected)/photos/{page,import/page,[id]/page}.tsx`, `photos/actions.ts`, `photos/api/[operation]/route.ts`, `photos/storage/route.ts`, `photos/[id]/image/[variant]/route.ts`.
- `src/components/admin/{photo-importer,photo-form,import-recovery,navigation,trip-form}.tsx` (Trip cover deferral text clarified), `src/app/globals.css`.
- `scripts/generate-database-types.ts`, `scripts/smoke-production.ts`, `tests/{photos,ingestion,database,workflow}.test.ts`.
- `docs/{r2-setup,decisions,technical-plan,implementation-status}.md`.

Milestone 3 hosted proof is complete per the owner. The following Milestone 4 work builds on it.

## Milestone 2 manual acceptance checks

1. Apply the new migration, deploy and sign in as the singleton administrator. Verify Dashboard, Trips and Locations navigation.
2. Create a Draft Trip with dates/purpose empty; refresh to confirm persistence. Edit a single date endpoint, then try a reversed range and check the error and preserved input. Save a valid edit and Published/Draft changes.
3. Inline-create a Country (name, two-letter code, URL name) and City, then add the selected City to the Trip. Repeat matching creation to verify reuse. Select an existing Country/City; add a second City with optional position.
4. Create a Location from the Trip, using a City and optional paired coordinates. Confirm the Location and City associations persist. Edit Location and Trip fields. A single coordinate should show a validation error.
5. Create another Trip and attach the same Location. Edit the Location's City and verify both Trips gain the new City while old membership remains. Save/clear optional position and visit date; no chronology is required.
6. Try removing a City still used by a Location: it must fail. Remove the Location association, then the unused City association; underlying records remain.
7. Verify Location deletion is blocked while associated. Delete an unreferenced test Location with confirmation. Delete a test Trip with confirmation; its Locations/Cities/Countries remain. Photo/Stay references must block deletion (automated fixture coverage now; browser check when those records exist).
8. Sign out and visit every admin list/new/edit URL directly: redirect to login. An unrelated Auth account must receive forbidden access. No signup route is available.

## Milestone 4 implemented

- Photography-led homepage with effectively visible Featured Nice opening/selection and deterministic other-Nice fallback; no fabricated content/statistics or marketing hero.
- `/photos`: native-aspect editorial masonry, responsive 1/2/3 columns, small one/two-photo layouts, 24-item pagination, Nice default and explicit Record selection. Clear empty/unavailable states.
- `/photos/[id]`: large responsive derivative, real optional caption/description/EXIF, assigned Location/City/Country and Trip names, contextual back link, 404 for hidden/nonexistent UUIDs. Missing metadata is omitted rather than invented.
- Restrained scoped light public styles distinct from admin; semantic main/navigation, skip link, visible keyboard focus, accessible image labels and baseline titles/descriptions/OG text. Photos active; Trips/Stays/Map/About remain disabled labels without broken routes.
- Separate public derivative-only route checks cookie-free anonymous RLS on every request before touching R2. Source/unknown representations blocked; existing private source/admin delivery unchanged. Raw GPS, notes, source keys, hashes and operational fields absent from typed public queries.
- Existing metadata-free WebPs streamed unchanged; native srcSet uses real derivative widths including portrait/no-upscale cases, priority opening/detail and lazy gallery loading. No recompression, forced crops or public bucket exposure.
- Dynamic/no-store public HTML/data/images plus CDN-specific media no-store headers. Local Next optimizer disallowed to prevent its shared cache from retaining unpublished imagery. No new dependencies, migration, environment variable, credentials or remote configuration.
- Eight new tests exercise the actual supabase-js query builder against anonymous PostgreSQL RLS, safe projections, parent withdrawal, detail missing/Draft behavior, Nice/Record/empty selections, Featured fallback and derivative authorization/sizes/error handling.

### Verification on 2026-10-01

| Check | Result |
| --- | --- |
| pnpm lint | Pass |
| pnpm typecheck | Pass |
| pnpm test | Pass, 66/66 |
| pnpm db:types:check | Pass, no schema/type change |
| pnpm build | Pass, all public content/media and admin routes dynamic |
| pnpm test:smoke | Pass; public Nice/Record pages, actual published detail/WebP bytes, source/missing rejection, optimizer block and private route guards |
| Responsive Chrome checks | Pass at 1440px desktop, 768px tablet, 390px mobile and 320px narrow; hosted public home/gallery/detail load, no broken images/overflow/distortion |
| Mixed-aspect isolated layout fixtures | Pass desktop/tablet/mobile: landscape, portrait, panorama preserve composition; no production fixtures created |
| Build Bible/applied migration diff | No changes |

### New/materially changed files

- `src/app/(public)/{layout,page,error,not-found}.tsx`, `public.css`.
- `src/app/(public)/photos/page.tsx`, `photos/[id]/page.tsx`, `photos/[id]/image/[variant]/route.ts`.
- `src/components/public/photograph.tsx`.
- `src/lib/data/{public-photos,public-archive}.ts`, `src/lib/photos/public-image.ts`.
- `next.config.ts`, `scripts/smoke-production.ts`, `tests/public.test.ts`.
- `docs/{technical-plan,decisions,implementation-status}.md`.
- `AGENTS.md`, `CLAUDE.md`: Next dev-generated documentation guidance, no product behavior.

### Short manual acceptance plan

1. Deploy normally through GitHub/Vercel; keep existing Supabase/R2 variables. No SQL or Cloudflare change is required.
2. In a signed-out/private browser, visit `/`, `/photos`, `/photos?view=record` and a published photo. Check homepage Featured preference and fallback; Nice default excludes Record. Check zero/one/few-photo states using existing test content as appropriate, without inventing archive records.
3. At desktop/tablet/mobile widths, check landscape/portrait/panorama proportions, readable metadata, keyboard focus/skip link, usable navigation and no horizontal overflow. In network tools, confirm responsive WebP derivatives rather than source JPEGs.
4. Copy a Draft Photo UUID from admin. Public detail and `/photos/<id>/image/large` must return 404, even in an admin-signed-in browser. Unknown IDs and `/image/source` must also return 404. Private admin previews/source still require singleton authentication.
5. Unpublish a test Photo or its required Trip/Location in admin. In a fresh request/hard reload, verify it disappears from home/gallery/detail and all four derivative endpoints return 404. Restore only the intended test states; no publication cascade should occur.
6. Inspect public HTML/network payloads for absence of exact EXIF GPS, internal notes, source storage keys and credentials. Check photo responses' no-store headers and that `/_next/image` cannot optimize local image routes. Already downloaded images cannot be revoked.

Milestone 4 has been deployed and manually accepted on Vercel per the owner. Milestone 5 implements the travel layer below.

## Milestone 5 implemented

- `/trips`: published-only, photography-led summaries using existing Trip slugs, optional real dates and explicit City/Country membership. Twelve Trips per page; safe cover or intentional text-only presentation.
- `/trips/[slug]`: real identity/description/geography, large opening photograph, linked Places, contextual Nice photography and distinct The Record. Unknown dates remain absent; no itinerary/guide/timeline fields.
- `/locations/[slug]`: already-established Location slug route; curated City/Country labels, optional existing description, Nice photography and visible related Trips. Location remains independently Published when related Trips become Draft; those Trips/photos are hidden.
- Safe cover resolution: effectively visible Published Nice Travel photo for the exact Trip/Location, else deterministic eligible fallback, else text. Wrong-parent/Record/Hotel/Draft/stale pointers never authorize imagery. No stored pointer/Featured changes or admin cover UI.
- Photo detail now links to anonymously resolved Trip/Location slugs. Trip Places and Location Trip links complete contextual navigation; canonical Photo URLs remain UUIDs. Trips nav is active; Stays/Map/About remain disabled. City/Country remain labels, not guides.
- Reused native-aspect Milestone 4 components and scoped light visual language; responsive WebPs/no source, no new transform, no-store public delivery and optimizer block retained.
- Explicit public projections omit GPS, notes, source/hash/import/administrative fields. Existing parent-aware RLS and singleton administration remain unchanged; no privileged public client.
- Bounded contextual lists: 24 Nice + 24 Record + cover maximum per Trip page; cover excluded before Nice pagination. Independent section pages preserve other positions; Trip Places and Location Trips use 24 rows. Supporting City joins/IDs chunked to avoid silent PostgREST truncation; index cover reads cap concurrency at three.
- Nine new automated tests against actual anonymous PostgreSQL query/grant/RLS behavior, date presentation, cover selection, cross-link rendering, 50-photo pagination and supporting geography exceeding 200 records. Shared anonymous test transport now serializes role switching safely.

### Milestone 5 verification

| Check | Result |
| --- | --- |
| pnpm lint | Pass |
| pnpm typecheck | Pass |
| pnpm test | Pass, 75/75 |
| pnpm db:types:check | Pass, no schema/type changes |
| pnpm build | Pass; all new public content routes dynamic |
| pnpm test:smoke | Pass; published Trip/Location/Photo routes, missing routes 404, derivative bytes and private-route rejection |
| Browser verification | Pass 1440px desktop, 768px tablet, 390px mobile, 320px narrow: public Trip index/detail, Location/detail, Photo cross-links, loaded native-aspect derivatives, no overflow; missing routes 404 |
| Build Bible/applied migrations | Unchanged |

### Milestone 5 files

Created:

- `src/lib/data/{public-places,public-journeys}.ts`.
- `src/components/public/journey.tsx`.
- `src/app/(public)/trips/page.tsx`, `trips/[slug]/{page,not-found}.tsx`.
- `src/app/(public)/locations/[slug]/{page,not-found}.tsx`.
- `tests/{places.test,public-client}.ts`.

Materially changed:

- `src/lib/data/public-photos.ts`: public parent slugs.
- `src/app/(public)/{layout.tsx,public.css}`, `photos/[id]/page.tsx`.
- `scripts/smoke-production.ts`, `tests/public.test.ts`.
- `docs/{technical-plan,decisions,implementation-status}.md`.

No migrations, dependency/lockfile, environment example, R2 configuration or Build Bible changes.

### Milestone 5 manual acceptance

1. Deploy normally through GitHub/Vercel. Keep existing variables; no SQL/Cloudflare/CORS change.
2. Signed out, open `/trips`, then a Trip. Verify title, actual dates or intentional omission, City/Country context, valid cover/fallback, Places and photographs. A Trip with no suitable Nice photo must use text, never fake imagery.
3. Follow Trip → Location → related Trip and Photo → Trip/Location. Confirm only Photos/Trips nav is active and all Photo links keep `/photos/[id]`.
4. Check Nice vs The Record separation, missing description/EXIF, one-photo/undated Trips and section pagination on larger records. Photo/relationship pages preserve the other section parameters.
5. Check desktop/tablet/mobile native proportions, readable text/focus and no overflow. Confirm network delivery is existing WebP derivatives, not source JPEGs.
6. Use a Draft Trip/Location slug: 404 even while signed into admin. Unpublish a test Location: remove its public Places link and required-child photos/derivatives; unpublish a Trip: remove its index/detail and child photos. A reusable Published Location may remain, showing only other visible Trips/photos. Restore the intended test states.
7. Inspect public payloads for absence of GPS, notes, credentials/source storage keys and operational fields. Private admin/mutations remain protected. Changes are observed on new requests; downloaded/in-flight imagery cannot be recalled.

Limitations: no admin cover selector yet; offset pages can move during concurrent edits; supporting geography can grow for unusually large Trips; no shared CDN cache means database/read-stream cost remains. Hotel/Stay context, Map, Search, canonical-domain/OG imagery remain deferred. No unresolved product conflict or new schema decision.

The owner accepted Milestone 5 and expanded Milestone 6 to the end-to-end Hotel/Stay branch below.

## Milestone 6 implemented

- Protected Hotel and Stay list/new/edit/delete routes and navigation; inline Country/City infrastructure, optional coordinates/order, Hotel slug, required Stay Trip/Hotel, unknown historical dates, whole-star ratings and optional review/private notes. Existing Hotel recommendations retained; no separate Review or artificial Location.
- Trip → Stay creation/edit navigation. Shared Hotel City edits and Stay saves preserve explicit Trip Cities atomically. Duplicate normalized Hotel name in City is blocked; unique slug remains identity.
- Importer Travel/Hotel selector and optional Stay target, both-context Photo editor, parent-aware publication/Featured preflight, unchanged private previews/source and safe R2-aware Photo deletion. Hotel photos do not require Location.
- `/stays` lists each published Hotel once; property slug and visit UUID detail pages, Nice Hotel gallery across visits, separate Stay The Record, genuine optional editorial/context fields, deterministic eligible cover or text fallback.
- Public Photo → Hotel/Stay/Trip and Trip → Where I Stayed cross-links. Hotel photographs remain excluded from Trip Travel galleries. STAYS navigation active; MAP/ABOUT deferred.
- Explicit anonymous-safe queries retain existing RLS and private-note/GPS/source restrictions; same derivative-only private-R2 delivery/no-store/optimizer protection. No new environment variables/dependencies/external infrastructure.
- New migration `20261001000200_hotels_stays_workflow.sql`; no applied migration edits. Generated database types updated. Temporary import context/Stay assignment survives retries, completed/deleted/cleaned-failed operations release the temporary Stay FK; conflicting duplicate bytes never replace existing content.
- Seventeen additional tests: actual PostgreSQL admin CRUD/security/transactions, optional dates/ratings/categories, Hotel-photo fake-R2 failure/retry/deletion, anonymous public queries/relationships/covers, Hotel gallery pagination, private-field denial and cross-links. Existing tests retained.

### Milestone 6 verification (2026-10-02)

| Check | Result |
| --- | --- |
| pnpm lint | Pass, no warnings |
| pnpm typecheck | Pass; production build also checks TypeScript |
| pnpm test | Pass, 92/92 |
| pnpm db:types:check | Pass |
| pnpm build | Pass, new public/admin content routes dynamic |
| pnpm test:smoke | Pass; Hotel/Stay admin guards, public Stays/index/missing routes, existing published Trip/Photo and WebP reads, no signup/private-source access |
| Chrome responsive checks | Pass at 1440, 768, 390 and 320px: Hotel index/detail, Stay, Photo and Trip cross-navigation, readable headings/review, native aspect and no overflow |
| Isolated admin browser workflow | Pass: synthetic login, Hotel create/edit/delete, undated Stay create/edit/reversed-date errors with retained input/delete, Hotel import target and Hotel Photo edit |
| Build Bible/applied migrations/dependencies/env | Unchanged |

Browser populated-page checks used an isolated migrated PostgreSQL/Auth HTTP fixture and synthetic WebP responses, with no hosted mutations or bucket writes. Production smoke used the normal build configuration and read existing anonymous-visible hosted content only. Live Hotel/Stay PostgREST/R2 acceptance remains the manual owner step below. Local fixture servers were stopped after verification.

### Milestone 6 files

Created:

- `supabase/migrations/20261001000200_hotels_stays_workflow.sql`.
- `src/app/admin/(protected)/stay-actions.ts`, `hotels/{page,new/page,[id]/page}.tsx`, `stays/{page,new/page,[id]/page}.tsx`.
- `src/components/admin/{hotel-form,stay-form,trip-stays}.tsx`.
- `src/app/(public)/stays/page.tsx`, `stays/[hotelSlug]/{page,not-found}.tsx`, `stays/[hotelSlug]/[stayId]/page.tsx`.
- `src/components/public/stay.tsx`, `src/lib/data/{public-stays,public-lodging}.ts`, `tests/stays.test.ts`.

Materially changed:

- `src/types/database.ts`, `src/lib/validation/{content,photo}.ts`, `src/lib/admin/{catalog,queries,form-state}.ts`.
- `src/lib/photos/{model,repository}.ts`; storage/processing/ingestion engine unchanged.
- `src/components/admin/{navigation,photo-form,photo-importer}.tsx`.
- `src/app/admin/(protected)/photos/{page,import/page,[id]/page}.tsx`, `photos/actions.ts`, `trips/[id]/page.tsx`.
- `src/lib/data/{public-photos,public-places,public-journeys}.ts`, `src/components/public/{journey,photograph}.tsx`.
- `src/app/(public)/{layout.tsx,public.css}`, `photos/[id]/page.tsx`, `trips/[slug]/page.tsx`.
- `scripts/smoke-production.ts`, `tests/{public-client,public.test,ingestion.test,workflow.test}.ts`.
- `docs/{technical-plan,decisions,implementation-status}.md`.

### Milestone 6 manual hosted acceptance

1. Back up/inspect Supabase migration history. In SQL Editor, run **only** `20261001000200_hotels_stays_workflow.sql` in full, once. It changes no public privacy policies and creates no new content entity. Do not rerun the three applied migrations. The migration sends a PostgREST schema reload notification. If the schema cache is temporarily stale, wait briefly and retry. Deploy normally through GitHub/Vercel; keep all existing environment variables/R2/CORS settings.
2. Sign in. Create a Hotel with an existing/inline-created City; save optional brand/address/paired coordinates, general whole-star rating and Family/Business/Personal-Leisure recommendations. Verify duplicate detection and edits. Publish the Hotel when appropriate.
3. Create two Stays at that Hotel under a Trip. Leave dates/review empty for one; fill real optional fields for another. Try reversed dates, half stars and publishing under Draft Hotel/Trip: reject with preserved input. Confirm review and private notes are separate, and Hotel City is present in Trip Cities.
4. Import a small Nice/Record Hotel JPEG batch using Hotel context and a Stay. Verify Draft state, five existing R2 objects, private previews, exact-byte retry handling and Personal exclusion. Assign an existing Draft photo to Hotel/Stay in its editor. Publish only with Published Stay/Hotel/Trip; no Location needed. Test Featured restriction.
5. Signed out, visit `/stays`, Hotel, each Stay, Hotel Photo detail and Trip. Confirm Hotel appears once, dates/ratings/reviews are accurate, cover/Nice/Record separation and cross-links work. Hotel photos stay outside Trip Travel galleries. Empty/no-review/undated visits work without fake content.
6. Check desktop/tablet/mobile/320px, native image proportions, readable review/metadata, keyboard navigation and no horizontal overflow. Inspect network/HTML for no GPS/private notes/source paths; all normal public images are existing WebPs.
7. Try Draft Hotel/Stay and a wrong-Hotel Stay UUID: 404. Unpublish test Hotel, Stay or Trip and reload: dependent Stays/photos/image endpoints disappear; no cascade of stored flags. Restore intended states.
8. Delete an unreferenced test Stay/Hotel with confirmation; ensure parent/geography records remain. References block deletion. Delete a test Hotel Photo through Photos and confirm all five R2 objects disappear before its row; retry any surfaced partial failure. Pending imports must be resolved before deleting their Stay.

Limitations: recommendation ownership stays at Hotel as specified by the Bible; per-Stay recommendations would require an explicit later product decision. No explicit cover selector; covers use safe deterministic fallback. Offset pages can move during edits; images are uncached and already downloaded bytes cannot be revoked. Active/cleanup-required import assignments deliberately block Stay deletion until completed or successfully cleaned. Hosted migration/Auth/PostgREST/R2 acceptance is an owner step; local browser tests use synthetic database/Auth/image fixtures rather than real new Hotel data. No unresolved technical/product conflict.

The owner superseded the prior Map-first recommendation with Milestone 7 archive refinement below. Map has not begun.


## Milestone 7 — Found Along / archive refinement

Implemented locally after owner approval of the architecture assessment:

- FOUND ALONG identity, Photography and places by Alex Lim, licensed self-hosted Newsreader/Geist via next/font/local, FA utility icon, shared editorial type/spacing/rules across public routes, photography-first homepage and Trips/Singapore/Stays entry points. Admin styling remains separate. MAP/ABOUT retain existing disabled treatment.
- `/singapore`: ordinary code-SG geography, Featured/fallback Nice opening, paged Nice photography, published Places and distinct The Record. Travel-only filtering excludes Hotel photographs; no fake Trips, geographic seed records or new Home entity/flag. Global Photos and real Trip associations remain valid.
- Singapore Travel photos can publish without Trip. Singapore Hotel Stays can omit Trip; overseas equivalents still require it. Supplied Trip remains a publication parent. Row/geography guards, matching RLS and server-derived preflight preserve privacy. Nullable Trip links/selectors/queries handled throughout Photo/Stay context.
- Full-resolution JPEG ingestion up to 25 MiB / 80MP; tested 9520×6336. New non-upscaled WebPs 3200/1920/960/480, unchanged qualities and stripped metadata. Identical output dimensions reuse encoded bytes. Five UUID objects, source/checksum, Personal skip, duplicate protection and recoverable cleanup/deletion preserved.
- Technical derivative profile keeps older 2400/1600/600/300 objects accurately described; no old R2 object regeneration. Private sources and per-request public-image visibility/no-store/optimizer protection unchanged.
- New migration `20261002000100_found_along_home.sql`; existing migrations untouched. No hosted SQL, Cloudflare configuration, credentials or remote content writes performed. No new environment variables or package dependencies.

### Verification (2026-10-02)

| Check | Result |
| --- | --- |
| lint | Pass |
| typecheck | Pass |
| automated tests | Pass, 100/100 |
| database type-drift | Pass |
| production build | Pass; public content remains dynamic |
| production route smoke | Pass; includes Singapore, private guards/source rejection and no-store |
| responsive Chrome | Pass across ten populated public routes at 1440/768/390/320px, no overflow; Singapore empty state, keyboard skip link and isolated landscape/portrait/panorama proportions |

Browser verification uses disposable local migrated PostgreSQL and synthetic WebP responses. It does not prove hosted PostgREST/R2 deployment or real photographic Vercel resource capacity. Actual hosted M7 acceptance remains the owner step. The 60MP synthetic Sharp test verifies dimensions/metadata/derivatives without production bucket access.

### Material files

- New migration; generated `src/types/database.ts`; updated type generator to include the geography boolean RPC.
- `src/lib/data/public-{singapore,home}.ts` and `(public)/singapore/page.tsx`.
- Public layout/home/styles/metadata, `src/app/fonts.ts`, licensed font assets and `src/app/icon.svg`, shared Photograph/context-link components.
- Photo processing/model/ingestion messaging; public Photo/Stay/Recent query projections and nullable Trip handling.
- Photo server action/publication/schema validation; Photo/Stay admin forms/selectors/detail/list; safe validation messages.
- `tests/singapore.test.ts`, existing database/Photo/import regression assertions and anonymous transport adapter; production smoke script.
- Bible explicitly superseded rules, decisions/technical plan/status/R2 setup and README.

### Manual acceptance

1. Confirm M1–M6 migration history. Review/apply only `20261002000100_found_along_home.sql` manually, then deploy through GitHub/Vercel. Keep existing variables/bucket/CORS. Never run synthetic fixtures against hosted Supabase.
2. Create/select ordinary Country Singapore (code SG), City and real Locations. Publish a Travel Nice photo at a Published SG Location with no Trip; check `/singapore`, global Photos, Location and UUID detail. Add a real Published Trip/membership: it should appear in both contexts. A supplied Draft Trip must hide it.
3. Try publishing an overseas Location photo without Trip: reject. Test Draft Location/Photo exclusion and Featured + Record rejection. Unpublish a required parent; fresh public detail/image reads must return 404.
4. Create a Singapore Hotel Stay without Trip, publish only through Published Hotel/Stay and assign Hotel photography. Check Stays/Hotel/Photo routes and absence from `/singapore`. Overseas trip-less Stay must fail. Geography moves that invalidate existing home assignments must show an actionable error.
5. Import one genuine full-resolution JPEG under 25 MiB/80MP before a small batch. Compare source hash, four derivative dimensions/orientation/GPS removal, profile 2 and previews. Check old Photos still work at legacy profile 1. Oversized/Personal files must never upload. Exercise existing retry/deletion checks.
6. Inspect desktop/tablet/mobile/320px masthead, nav, portrait/landscape/panorama, metadata and review text. Check keyboard navigation, no overflow and no GPS/private notes/source/credential leakage.

Known limits: real high-entropy full-resolution processing on the actual Vercel plan still requires measurement; JPEGs above 25 MiB remain rejected. Older derivatives are retained rather than silently regenerated. Location counts, explicit cover selection, Map, Search and About content remain deferred. Offset pagination/no shared cache remain existing tradeoffs. No additional unresolved product decision. Recommend next: owner acceptance and bounded performance/accessibility refinement before selecting the next discovery feature; do not automatically start Map/Search.


## Milestone 7.1 — Hotels, Stays, performance and GPS audit

- Hotel owns current whole-star rating, existing recommendation booleans, new public review and explicit eligible cover. Hotel edit includes secure photos, import link, visit history and Add Stay. Featured remains the existing Photo-level control.
- Stay is Hotel + optional dates/Trip + private note, preserving identity/status/timestamps/internal order. Singapore may omit Trip; overseas stays retain the existing required-Trip rule. Independent visit rating/review/room/purpose removed; no historical review merge.
- Hotel Photos and pending import assignments reference Hotel directly. IDs, unchanged source bytes, derivatives and R2 keys remain intact. Previously parent-hidden Published Hotel Photos become Draft/unfeatured during migration to avoid accidental exposure. Hotel withdrawal hides its photos; Stay/Trip withdrawal hides relevant visit history without withdrawing independent Hotel photography.
- Canonical /stays/[hotelSlug] presents current opinion, Nice/Record photography and understated visit history. Eligible legacy Stay URLs redirect 307 to Hotel; Draft/nonexistent/wrong-Hotel visits return 404. Photo and Trip cross-links use Hotel URLs.
- Bounded RLS/invoker cover-ID RPC removes index HTTP N+1; direct Hotel context and parallel independent reads reduce waterfalls. Summary projections omit large unused Hotel fields. Contextual grids lazy-load; responsive sizes match breakpoints and portrait height bounds. No shared public image caching or image processing change.
- GPS audit confirms optional private EXIF storage, anonymous column denial, explicit public projections, stripped WebP metadata and private sources. No map/GPS-entry feature. Hosted real-photo GPS coverage remains unknown; owner-only audit SQL and M8 considerations are documented.
- New migration: 20261003000100_hotel_archive_refinement.sql. All applied migrations untouched. No dependency, environment, R2/CORS or remote infrastructure changes.

### Verification (2026-10-03)

| Check | Result |
| --- | --- |
| pnpm test | Pass, 106/106; includes forward M7→M7.1 migration and populated twelve-cover regression |
| pnpm lint | Pass |
| pnpm typecheck | Pass |
| pnpm db:types:check | Pass |
| pnpm build | Pass; isolated missing-config environment, no hosted queries |
| pnpm test:smoke | Pass against production build: missing config, private redirects, no registration |
| Populated Chrome route checks | Pass 36 checks: nine public paths at 1440/768/390/320px; no overflow/broken loaded previews, private payload sentinel exclusion, legacy 307 and hidden 404 |
| Migration validation | Fresh local migrated SQL + upgrade from M7 fixtures pass; no remote dry-run/apply |

Browser checks use disposable anonymous PostgreSQL and synthetic WebPs, not real R2 transfer timing. Real Sharp/source/privacy tests remain in the full suite. Admin form mutations are verified through validation/PostgreSQL tests; the authenticated real-content admin workflow is a manual acceptance step. Local measured index HTTP reads changed Trips 16→5, Stays 15→4; Hotel Photo detail 6→4. These are fixture component counts, not measured production speedups. Per-image authorization/R2/Vercel streaming remains uncached. Production TTFB/LCP/bytes/regions and hosted GPS coverage are unknown.

### Files and manual acceptance

See m71-acceptance.md for the complete file manifest, evidence, precise cutover/migration instructions, data re-entry and production acceptance checklist. Existing Hotel ratings/recommendations and visit identities/dates/Trips/private notes survive. Current Hotel review must be re-entered; obsolete Stay editorial fields are intentionally discarded. No R2 object is moved/deleted by migration. No unresolved product decision was introduced. Before M8, complete hosted acceptance, re-enter current opinions, verify withdrawal/imports and measure production performance/GPS coverage.


## M7.3 — Hotel simplification (current)

Stay was removed after real-world use demonstrated that individual visit records added maintenance friction without sufficient archival value.

Hotel = persistent property + current opinion + Hotel photography. No Stay/Visit/history or Hotel–Trip replacement. New migration 20261004000100_remove_stays.sql drops Stay table/RPC/dependencies and replaces Hotel/Trip/Singapore functions that referenced it. Stay rows/dates/notes/status/Trip links are deliberately discarded. Full-row upgrade comparison proves Hotels, Photos, pending imports and their publication/cover/EXIF/storage identities unchanged; no R2 operation.

Canonical /hotels index and /hotels/[hotelSlug] replace Stays. Anonymous-visible Hotel legacy routes redirect 308; Draft/missing Hotels return 404. Obsolete visit ID ignored. Public nav says HOTELS; Map label omitted; About stays disabled. Hotel photography excluded from normal /photos/home/Singapore/Trip/Location; secure UUID detail and Hotel galleries remain.

Hotel editor visibly includes Photos, prominent Add Photos, lazy private previews and cover selection. Targeted importer validates and locks existing Hotel/context, preserving all ingestion/recovery/privacy limits. Stay admin/types/validation/history and Trip lodging sections removed. Bounded cover/parallel/lazy/responsive performance retained; local Hotel detail reads 12→9, Hotel index remains four. Production latency unknown.

| Verification | Result |
| --- | --- |
| Full suite | 101/101 pass; obsolete visit tests updated/removed, historical upgrade test retained |
| Lint / typecheck | Pass |
| Database type drift | Pass |
| Production build / smoke | Pass; missing-config build smoke plus separate populated local routes |
| Responsive | 28 public/admin checks at 1440/768/390/320px, including Hotel→Add Photos; no overflow |
| Legacy routes | Actual local 308 and private/missing 404 verified |
| Hosted changes | None |

See m73-acceptance.md for complete file manifest, data-loss/preservation, schema/code cutover, security/performance evidence and manual acceptance. No environment/dependency/R2 changes. Complete hosted acceptance before M8; Map/Search remain deferred.

## City-first photo workflow (2026-11-14)

Normal photo uploads use a batch Country/City picker and Nice/Record review table. City replaces Trip/Location as a publication requirement. Older Trip and Location pages remain a historical archive; their existing photo links and parent visibility checks are retained. Hotel and storage behavior are unchanged. See [rollout and unresolved City audit](city-photo-workflow.md). No hosted changes were made.

## Public photo collections (2026-11-15)

Photos → Cities → City Gallery uses /photos and /photos/[countryCode]/[citySlug].
Homepage → Featured Photos retains the editorial opening and recent Nice fallback.
Singapore → dedicated SG photography through the direct City/Country relationship.
Hotels → separate hotel archive. Trips → legacy read-only archive.

City covers use published normal photography under existing RLS. Prefer Featured,
then Nice, editorial position, capture date, creation date and UUID. The invoker
RPC returns at most 24 cities plus lookahead; covers are loaded in one batched read.
UUID detail and private derivative delivery remain unchanged. See
[rollout and incident evidence](public-city-collections.md).

## Photo editing regression fix (2026-11-23)

Confirmed by a local browser/SQL trace: Draft→Published committed to the database, while the uncontrolled status select reset to Draft. Reload revealed Published. Photo editor fields now use controlled state and reset from the returned persisted snapshot only after confirmed success. Failed saves show errors and retain input. Current-page/list revalidation is explicit; City-only publication and Hotel rules remain unchanged.

Validation: 110/110 tests pass, including six new SQL-backed editor regressions. A reusable browser script checks publish/unpublish, City/classification/metadata persistence, reload, visible SQL/validation failures, Hotel editing and public withdrawal against an isolated fixture. No hosted data, R2 objects, schema or publication policies were changed. See [photo editor verification](photo-editor-regression.md) for rollout and reproduction commands.

## Import waiting safeguards (2026-11-24)

After a Safari upload-hang report, inspection found unbounded browser file reads and network/JSON waits. The Safari-specific cause has not been reproduced directly. Import UI now announces its current stage, uses abortable FileReader reads, and limits local read/hash waits to 30 seconds, metadata waits to 45 seconds, source uploads to 120 seconds and server processing responses to 150 seconds (existing server duration is 120). An uncertain server response pauses the batch without claiming rollback/success or automatically deleting objects; Recent import status remains the recovery path. Upload failures retain multipart cancellation, and unconfirmed cleanup pauses further imports. Duplicate-run guarding, one final refresh and disabled result-link prefetch avoid redundant work.

Five new browser-boundary tests pass; full suite 115/115. A local Chromium smoke verifies a 5 MiB read/hash/unchanged upload with fake endpoints, immediate progress, interrupted-request pausing and uncertain cleanup recovery. Actual Safari and real hosted uploads remain owner verification. No database migration, credentials, import limits, server authorization, R2 configuration or object changes.

## World public frontend (2026-11-29)

Implemented canonical World nav/directory/City routes, safe legacy directory/City redirects, SG exclusion before pagination, responsive three/two/one-column cards and bounded Featured cover rotation. Homepage Featured photography, Singapore identity, Hotels, legacy Trips and admin import/edit workflows remain. Existing UUID media routes, RLS/privacy and derivatives are unchanged. No migration, credentials or remote mutation. See world-frontend.md for verification/rollout and the four-cover-per-city bound.

World verification: 119/119 tests; lint/typecheck/database type drift/production build and production smoke pass. Chromium fixture checks pass at 1440/768/390/320px, plus rotation, reduced motion, offscreen pause, lazy additional images and safe failed-image handling. Existing applied migrations remain untouched; no new migration.

## Admin photo productivity (2026-12-18)

Implemented 30-photo review/import with three bounded workers, per-file stages and overall progress, failure-only retry, duplicate-submit guarding and uncertain-operation pause/drain. Country/City classification and Hotel contexts retain existing behavior. Added paginated Photo Manager with shared table/grid selection, geography/status/classification/Featured/filename filters, import/capture sorting, inline confirmed saves and per-photo bulk results. No bulk deletion or public frontend changes.

New forward migration `20261218000100_admin_photo_batches.sql` raises only the existing authenticated import batch RPC limit. No hosted migration/deployment, credentials or Cloudflare changes were made. Local automated/browser results and manual owner acceptance are recorded in [admin photo productivity](admin-photo-productivity.md). Hosted thirty-photo full-resolution capacity, real R2 and Safari acceptance remain manual verification.

Verification: 126/126 automated tests passed with bounded test-process concurrency; lint, typecheck, database type drift, production build and production route smoke passed. Chromium manager/import checks passed at 1440/768/390/320px, including three-worker thirty-file batches, partial failure/retry, selection/pagination/filters, inline rollback and bulk changes. Existing detailed photo editor/Hotel/public-withdrawal browser regression passed. Real hosted full-resolution thirty-file throughput and Safari remain controlled owner acceptance.

## Map preparation M1 — Geographical foundation (2026-12-18)

Implemented source-tracked optional City coordinates, a server-only versioned GeoNames lookup snapshot/service, and `/admin/cities` coordinate status/missing filter/individual and bulk lookup/review approval/manual editing. New City creation gains optional country-scoped lookup with explicit ambiguous selection, manual/blank fallback and preserved in-progress import state. Existing nullable coordinates/range/pair checks were already present and are reused.

New migration: `20261219000100_city_geographical_foundation.sql`. It adds provenance and safe coordinate RPCs; no existing points, identities, Country assignments, Photos or R2 objects are changed. No public map/library/UI, hosted migration, deployment or production backfill was performed. See [dataset/licensing, validation and manual rollout](geographical-foundation.md). Hosted destination coverage and production cold-start behavior remain owner verification.

M1 verification: 135/135 tests passed; lint, typecheck, database type drift and production build passed. Geography and existing World browser suites passed at 1440/768/390/320px, including inline import preservation, offline lookup fallback and safe anonymous rejection. Bundle tracing places country shards in admin routes and none in World/homepage routes. Exact hosted coverage and production cold-starts remain manual acceptance.

Final M1 production route smoke passed, including `/admin/cities` authentication redirect. Verified trace payload is 246 country files (~10.4 MiB) on admin routes, excluding external-disk metadata; public World/homepage traces contain zero dataset files. All local preview/fixture servers were stopped.

## M2 — Interactive World Map

Implemented Map-default World view and explicit Map/Grid URLs/history, preserving the alphabetical 4:3/Featured Grid. Added a minimalist, self-hosted MapLibre map with Natural Earth map units, approved City markers, native clusters/coincident-point popups, country focus/highlighting, real archive totals, SG grouping, accessible gallery navigation and Grid fallbacks. No photo previews, Hotels, search, public GeoNames dataset or homepage redesign.

Public data uses a narrow anonymous/RLS-filtered City projection and no-store metadata endpoint, with current-state publication/coordinate refresh. No database migration, environment variable, paid map service, Cloudflare change or hosted deployment is required/performed. See [M2 implementation, geography licensing and manual rollout](interactive-world-map.md). Actual Safari remains unverified because Remote Automation is disabled; settings were not changed.

M2 verification: 142/142 tests passed; lint/typecheck/database type drift/production build passed. Chromium development and optimized-production Map suites passed at 1440/768/390/320px, including page scroll, world fitting, clusters/overlap links, no-coordinate country view, publication withdrawal, self-hosted assets, lazy engine loading and failure/empty states. Existing Grid/rotation/public-route checks passed. Public map server traces contain zero M1 dataset files. Safari remains explicitly unverified (Remote Automation disabled).

Configured production route fixture smoke passed with explicit localhost-only expected-unavailable R2 mode; the default suite retains strict successful-WebP assertions. Real bucket delivery was not tested remotely. No runtime configuration variable was added.

## M2 production World Map ACL regression

Confirmed empty PostgREST Photo embed expands to internal `SELECT photos.*`, denied by intentional anonymous column-only privileges. Replaced it with one explicit public Photo ID witness per City, filtered by the existing normal/Published anonymous RLS and discarded from the returned map data. Fixed the test adapter's inaccurate `EXISTS SELECT 1` translation and added an actual-anon ACL regression. No migration, grant, RLS change, service-role use, storage change or hosted action. See [investigation and rollout](world-map-permissions-regression.md).

ACL repair verification: 144/144 tests passed, including actual-anon 42501 reproduction, corrected query/Grid parity, unchanged restricted-column denials, SG/Hotel/Draft separation, missing points and withdrawal. Lint/typecheck/database type drift/production build passed. Code-only deployment; no database push or grant changes required/performed.


## M1.1 — Expanded destination geography

Admin geography is called Destination while the existing cities table, identities,
relations, admin routes and public gallery URLs remain unchanged. The server-only
GeoNames snapshot expands selected L/T/H natural features (plus natural caves)
for US/AU/JP and existing supplements. Country-scoped matching adds generic
feature-aware abbreviations, with explicit selection for multiple source IDs.
Lookup/review does not overwrite existing/manual coordinates or change publication.
No migration, new credentials, runtime provider, public map asset change or remote
operation. See [scope, dataset measurements, coverage, licensing and rollout](expanded-destination-geography.md).

M1.1 final snapshot: 528,304 records / 246 shards / 20,010,383 gzip bytes
(previously 201,324 / 10,903,947 bytes). All requested destination probes return
candidates; genuine ambiguities require selection. Complete automated suite:
146/146; lint/typecheck/type-drift/build and local geography/World browser
regressions pass. Hosted lookup latency/memory and Safari remain unverified.

M1.1 production route smoke also passes. Traces confirm zero GeoNames country
files on homepage/World/map-data routes, versus 246 / 20,010,383 bytes on admin
routes. No public map download increase. Local fixture/preview servers stopped;
no production backfill, hosted migration or deployment performed.


## World Grid-default presentation refinement

World now defaults to Grid with Grid / Map toggle ordering. Explicit Map URLs
retain existing functionality. Removed public statistics/missing-coordinate
notice markup and obsolete statistics CSS. Map engine/worker/boundaries remain
unloaded in default Grid. No migration, dependency, infrastructure or hosted action.

Verification: 146/146 automated tests passed; lint, typecheck and production
build passed. Chromium development and optimized-production browser suites
passed at 1440/768/390/320px: Grid default/4:3 covers, no initial map engine/
worker/boundary/data downloads, Grid→Map/history, absent counters/notices,
country highlighting/clusters/popups/gallery links, Singapore, withdrawal,
empty/missing-coordinate states and asset/WebGL Grid fallbacks. Safari was
not re-tested. No hosted migration/deployment or infrastructure changes.


## Homepage World Map

The homepage opening photo is replaced with the existing lazy World map.
Brand/tagline and the existing non-hero Recent selection/query/layout stay
unchanged. Homepage map data loads once through the existing anonymous no-store
endpoint after hydration, independently of photo rendering; no duplicate server
map query or new assets. Homepage-only frame heights/reserved loading space
keep the layout compact and stable, with discreet Grid fallback on failure.
World remains Grid-default; Featured covers, publication/privacy and admin remain
unchanged. No migration/env/dependency/hosted change. See [architecture,
performance and rollout](homepage-world-map.md).


Verification: 147/147 automated tests passed; lint, typecheck and production
build passed. Development and optimized-production homepage checks passed at
1440/768/390/320px (touch-emulated mobile), including stable reserved height,
Recent before map data, exactly one production initial data request, normal
scrolling, Singapore/reset/photo links and data/asset/WebGL failure isolation.
Existing World Map/Grid interactions and Featured rotation suites passed.
Homepage, World and map-data production traces contain zero admin GeoNames files.
Safari remains unverified: Remote Automation is disabled; no settings changed.
Actual iOS Safari and hosted performance remain owner acceptance. All local
servers stopped; no hosted migration, production-data mutation or deployment.
