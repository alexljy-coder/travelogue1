> Current dataset and admin terminology are superseded by [M1.1 expanded destination geography](expanded-destination-geography.md). The schema and coordinate approval protections below remain unchanged.

# M1 — Geographical foundation

## Existing model and migration

The foundation already provided nullable `cities.latitude` / `longitude` as PostgreSQL `numeric`, range checks (-90…90, -180…180), and an all-or-neither check. The inline City creator already accepted optional coordinates. There was no standalone City management page. This milestone reuses those fields/constraints rather than adding duplicates.

Forward migration **20261219000100_city_geographical_foundation.sql** adds:

- Nullable `coordinate_source text`, limited to `manual` / `geonames`.
- Nullable positive `geonames_id bigint`, capped at JavaScript's safe integer limit.
- Provenance checks: no source/identifier without coordinates; GeoNames source requires an ID, and IDs require GeoNames source. Existing coordinate pairs may retain an unknown/null source. Their provenance is never guessed.
- An expanded `admin_create_city` invoker RPC with defaulted provenance arguments. Existing argument shapes continue working. New coordinates and provenance save in the same transaction. Reused identities retain their existing coordinates/provenance; creation is not an overwrite path.
- `admin_set_city_coordinates`, also invoker/admin-only. Locks the City, compares the reviewed coordinate/source/ID snapshot and requires explicit approval before replacing/clearing any existing point. Updates only coordinate fields.

No existing coordinates, names, slugs, Country assignments, City IDs, Photo IDs, R2 objects or relationships are migrated/backfilled. Anonymous City grants remain narrow and exclude the new provenance columns. Exact Photo GPS grants/RLS are unchanged. Coordinates are optional for City creation, imports and publication. No Map entity, PostGIS dependency or public map is added.

## Dataset selection and measured size

Source: [GeoNames daily downloads](https://download.geonames.org/export/dump/), [format/license](https://download.geonames.org/export/dump/readme.txt). Base: `cities1000` (populated places over the threshold plus administrative seats). It includes UTF-8 primary names, ASCII names, alternate names, ISO-style country codes, feature codes and WGS84 points.

Supplement with **GB, MY, VN, GU, HK** country extracts, retaining administrative features plus islands/island groups, regions and named hills (`A.*`, `ISL`, `ISLS`, `RGN`, `HLLS`). These resolve the brief's region/island/territory examples without downloading the entire worldwide gazetteer. `countryInfo`, `admin1CodesASCII` and `featureCodes_en` provide Country/region/type labels.

The checked-in snapshot generated **2026-12-18** contains **201,324 features**, **246 country shards**, **10,903,947 packaged bytes (~10.4 MiB)** and **61,327,612 total JSON bytes (~58.5 MiB)**. Largest country JSON is US at ~7.0 MB; files are decompressed only on demand, not all together. Source Last-Modified dates and hashes are recorded individually in `data/geography/manifest.json`; it is a recorded download snapshot, not a fixed upstream release. Filesystem allocation can exceed logical sizes for many small shards on external disks.

## Node/Vercel architecture and alternatives

Country-sharded gzip JSON lives outside `public/`, is loaded by Node `fs`/`zlib` after admin authorization, and is explicitly traced for `/admin/**` server routes in `next.config.ts`. A lazy per-process LRU retains at most eight country indexes; pending reads are shared. Each index provides normalized alias→candidate and ID→record maps. Results are capped at 20 candidates while preserving total match count, so a truncated ambiguous set can never become unique.

Lookup happens only during City workflows, never per photograph. Bulk lookup operates on at most 50 current-page Cities and reuses the country indexes. There is no external request, key, API quota, subscription, extra database table or runtime dependency. Existing Supabase/Vercel resource usage still applies; no claim is made that compute/storage is universally free. Actual hosted cold-start/heap behavior is not measured locally. The small packaged dataset targets the standard [Vercel function size limits](https://vercel.com/docs/functions/limitations) without needing a large-function opt-in.

Rejected for M1: paid/external geocoding (credentials, cost, availability); whole `allCountries` / alternateNamesV2 (unnecessary size); browser gazetteer (large public assets); a new database search catalog (database storage/import/index maintenance); build-time live downloads (non-reproducible deployments). Smaller `cities15000` misses more towns. `cities1000` still omits small settlements without administrative-seat status; manual points remain valid. More country supplements may be added deliberately if actual archive coverage justifies them.

## Matching and territories

Name AND Country code are required. Match primary/ASCII/published alternate names after Unicode NFKD, combining-mark removal, case folding and limited Latin-character folding/punctuation normalization. Chinese/Cyrillic/other names work where GeoNames publishes the name or an alias. No edit-distance, population ranking, fuzzy auto-acceptance, implicit region/city substitution, border inference or cross-country fallbacks.

One distinct exact ID is unambiguous; more than one is ambiguous; zero is no match. Duplicate aliases for the same ID count once. Every candidate exposes its name, Country/code, administrative region, feature/type label, coordinates and GeoNames ID. Aliases are used server-side, not sent wholesale to the browser. Selection of ambiguous candidates is explicit. Save re-verifies ID, coordinates and current City Country against the packaged data; browser-tampered/cross-country candidates are rejected.

Use the stored Country code literally. GU and HK are separate GeoNames country/territory contexts, not silently changed to US/CN. UK/GB or disputed-territory differences are not automatically rewritten. GeoNames secondary country codes do not broaden matching. Unknown/country-mismatched contexts remain unchanged and can use a manual point. Names and Country assignments in Found Along are never renamed to the source's conventions.

Locally verified examples:

| Destination/context | Result | Review implication |
| --- | --- | --- |
| Kaunas / LT | One exact populated-place match | Can preselect |
| Beijing / CN and 北京 / CN | Same exact place | Published aliases/transliteration work |
| Munich or München / DE | Same exact place | Can preselect |
| São Paulo / BR | Multiple published name/alias matches | Accent folding works; choose explicitly |
| London / GB | Four city/admin/region candidates | Choose the intended feature; no population guess |
| London / CA | Country-scoped Canadian result(s) | Never mixed with GB |
| Guam / GU | Island and territory | Choose the representative feature |
| Hong Kong / HK | City, island and administrative alternatives | Explicit choice |
| Cotswolds / GB | Cotswold Hills, T.HLLS, published alias | Representative region point; not a boundary |
| Langkawi / MY | Administrative/place alternatives | Review geography carefully; manual point allowed |
| Phu Quoc / VN | Island/place alternatives | Explicit choice |
| Misspelling / wrong Country / invented name | No match unless an actual exact alias exists there | No write; manual/blank allowed |

This verifies repository examples and synthetic/local fixtures. Hosted archive contents have **not** been read or backfilled; real existing-destination coverage is determined by the admin review screen. Small towns, nonstandard editorial names and areas without an exact published alias are likely manual-review cases. No-match does not mean invalid destination.

## Admin workflow

Navigation now includes **Cities** → `/admin/cities` (50 per page). Rows show Country, Assigned/Missing, coordinates, source and source ID. “Show missing coordinates” filters server-side. Individual lookup can review a replacement; “Look up missing coordinates on this page” skips assigned points.

Lookup produces a review table without writing. Unique missing matches are preselected; “Select all unambiguous matches” is available. Ambiguous results are disabled until a candidate is chosen. Unmatched/error rows remain unchanged. “Approve N selected destinations” is the write step. Existing points require a separate explicit replacement checkbox, including manual/legacy points. Every operation reports destination-level success/failure. A stale review is rejected, not silently applied.

Manual editing supports an optional coordinate pair, replacement/clearing approval and immediate pair/range feedback. A separate City creation form reuses the existing inline creator.

Inline City creation debounces name/Country lookup, shares in-flight server dataset reads, caches recent successful UI lookups, and ignores superseded asynchronous responses. Unique candidates are suggested/preselected; ambiguous candidates require choice. Values are not written until Create City is submitted. Manual/blank creation works without lookup availability. Changing the query invalidates an old source suggestion. Adding a City during import updates the selector without resetting selected files, classification or batch identity.

## Privacy and authorization

Every lookup/read/write Server Action independently calls `requireAdmin`; every SQL RPC uses invoker privileges and checks `is_admin`. Lookup has no anonymous route. Coordinate saves use a bounded strict schema and safe source verification. It never reads `photos`, EXIF, source JPEGs or R2. Public pages/queries, per-request image authorization, withdrawal, private sources and derivative metadata stripping are unchanged.

## Licensing and attribution

GeoNames data is **CC BY 4.0**, allows commercial use with attribution, and is supplied without accuracy/completeness warranty. Credit and license links appear beside the admin lookup. `data/geography/README.md` and the manifest identify GeoNames, URLs, source hashes/dates and adaptations (selection/sharding/indexes). Keep this notice with redistributed data. When M2 renders source-derived geography publicly, provide visible GeoNames/CC BY attribution in that map experience. No public visual changes are introduced now.

## Updating the snapshot

1. Use Python 3 + curl on a development machine: `python3 scripts/build-geography.py` from repository root. Downloads use verified HTTPS; no API key. Do not run on each Vercel build/request.
2. Inspect the manifest's source dates/hashes, counts, sizes and coverage differences. The script uses deterministic gzip content (mtime 0). Review new/removed source IDs rather than silently changing saved Cities.
3. Run geography/full tests, lint, typecheck, type drift, build and local browser smoke. Existing saved points are not automatically refreshed after a dataset update.
4. Commit the generated `data/geography` snapshot with code and attribution, then deploy through the normal reviewed workflow. Add country supplements only with evidence/size review.

## Manual rollout (no remote changes performed)

1. Review/commit the change, including generated dataset and database types. Confirm earlier migrations are applied.
2. Run `supabase migration list --linked` and `supabase db push --linked --dry-run`. Only the intended pending new migration should appear; stop/reconcile unexpected history.
3. Run `supabase db push --linked` yourself, or execute the new SQL file once in Supabase SQL Editor and reconcile migration history before later CLI pushes. Do not reset the database or rerun old migrations. The new City RPC accepts old argument shapes, allowing migration-first rollout.
4. Push/merge through GitHub → Vercel. No new environment variables, paid services, credentials, R2 settings or external API keys are required. Python/curl are refresh tooling only, not runtime requirements.
5. Open `/admin/cities`, filter Missing, run lookup and review. Approve unique matches, explicitly select ambiguous candidates, manually handle missing names, then move through further pages. Confirm assigned/manual points are untouched unless deliberately replaced. No bulk operation automatically traverses unseen pages or backfills production.
6. Create a City inline while an import batch is selected; verify files/classification remain. Check blank/manual creation when lookup is unavailable. Verify import/publication and World galleries/4:3 covers remain unchanged.

## Future M2 inputs

M2 may consume curated representative City points (Country→City→Photos) and publication-safe photo counts. Coordinates remain optional, so missing Cities need a graceful map omission/list fallback. Coordinate source/ID aids review and updates. These points are not city boundaries or exact shooting locations. Exact EXIF GPS remains private and is not an input to this lookup. Map libraries, tiles, marker clustering, polygons, public GPS precision and public map presentation are deliberately deferred.

## Verification results

Full suite: **135/135 passed**, including nine new geographical regressions. SQL tests cover existing nullable/ranged/paired coordinates, provenance, atomic/reused City creation, explicit replacement/stale review guards, migration preservation and anonymous/unrelated-user rejection. Lookup tests cover Unicode/ASCII aliases, country collision, ambiguity, no-match, territories/islands/regions, candidate verification and packaged shard hashes.

Lint, typecheck, migration-derived database type drift and production build passed. Chromium geography fixture passed lookup-without-writing, unique approval, explicit ambiguous choice, manual replacement guard, Missing filter, 1440/768/390/320px overflow checks, inline importer City creation/batch preservation, lookup-failure blank creation and anonymous lookup rejection. The existing World fixture passed all four widths, 4:3 covers, rotation/reduced-motion/offscreen behavior, gallery navigation, homepage/Singapore/Hotels/legacy Trip routes and safe withdrawn-image behavior. Browser data is synthetic; no production backfill or R2 writes occurred.

Production trace inspection confirms country data is included for admin City/import routes and **zero geography files** are traced into the public World/homepage routes. Public browser chunks contain no dataset manifest/count/source content. Production hosting cold-start timings and real archive coverage remain unmeasured; local fixture timings are not Vercel benchmarks.

Final packaging check: **246 country files / 10,903,947 bytes** are traced into each applicable admin City/import server route; public World/homepage traces contain zero. macOS AppleDouble metadata is excluded from tracing. The final production route smoke passed with hosted credentials intentionally unset, including the new `/admin/cities` fail-closed redirect. No geographical runtime environment variable is required.
