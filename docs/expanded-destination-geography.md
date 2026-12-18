# M1.1 — Expanded destination geography

## Scope and model

Destination is the admin-facing name for the existing `cities` entity. Cities,
parks, islands, mountains, lakes and regions share the same optional representative
point. Database names, IDs, country assignments, photo relationships, admin URLs
and canonical public gallery URLs are unchanged. No migration or destination-type
field is required. No existing coordinates are written or refreshed automatically.

## Source selection

Keep worldwide GeoNames `cities1000` and the existing GB/MY/VN/GU/HK supplements.
Add selected features from the US/AU/JP country extracts. This is deliberately
bounded geographic coverage, not a worldwide natural-feature gazetteer. Other
countries retain their existing populated-place coverage and manual-coordinate
fallback. Add future supplements only after measuring size/coverage.

The generator records its exact allowlist in the manifest:

- L: parks, nature/wildlife/forest reserves and regions.
- T: islands/groups, mountains/ranges/peaks, named hills groups, valleys/canyons,
  plateaus, capes, cliffs, rocks and volcanoes.
- H: lakes/groups, crater lakes, waterfalls, bays and lagoons.
- S: natural caves only; buildings and other infrastructure are excluded.

New US/AU/JP administrative supplements retain only country/territory and first/
second-order divisions. Existing administrative supplements are preserved.
GeoNames PRK includes many playground/neighbourhood parks; retain parks with a
published national/state/provincial/regional/country/nature/natural/conservation/
wilderness/forest/scenic/recreation designation. This generic designation rule
can miss differently named local parks: manual points remain available. Ordinary
roads, airports, utilities, businesses, economic areas and minor individual hills
are not added. No example-specific IDs, coordinates or names are injected.

The preliminary broad trial had 685,686 records / 24,052,965 gzip bytes, with a
100,639,420-byte US JSON shard. It was narrowed before acceptance rather than
shipping every park, minor hill and administrative division.

## Matching and review

Match normalized primary/ASCII/published alternate names within the selected
Country. Existing Unicode/accent folding remains. Generic park/reserve suffix
abbreviations support names such as Zion; they do not displace an equally named
town. Feature-specific island abbreviations also remove English Island/Islands suffixes
and Malay/Indonesian Pulau/Pulo/Kepulauan prefixes, so the natural island
candidates are available alongside similarly named towns/administrative areas.
Japanese mountain/volcano `-san/-zan/-yama/-dake` and lake `-ko` names also
support feature-specific English Mount/Lake forms. These are conservative derived
aliases, not fuzzy matching or coordinates inferred from names.

One distinct source ID is unambiguous; multiple IDs require explicit choice even
when they may describe the same geographic feature. There is no populated-place
priority and no automatic cross-country/territory substitution. Up to 20
candidates are shown with the full match count; refine the name or enter a manual
point if the intended result is outside that bounded list. Candidates show source
name, Country/code, administrative region, type, coordinates and GeoNames ID.
GeoNames is explicitly identified as the source.

Country codes remain literal: GU and HK are not reassigned to US/CN. Review a
representative point carefully for extended regions/islands; it is not a boundary.
Manual and existing points retain the original guarded replacement/approval
workflow. Lookup itself never writes. Import creation keeps selected files and
classification; unavailable lookup still permits blank/manual coordinates.

## Deployment and privacy

Only authenticated admin Server Actions load the country gzip files. The existing
Node lookup uses shared pending reads and country alias/ID indexes. Its LRU now
limits both country count (8) and aggregate source JSON weight (64 MiB); a country
larger than that may occupy the cache alone. This is a cache-weight proxy, not a
heap guarantee; parsed objects/aliases/indexes consume additional memory. Actual
Vercel cold-start and peak memory need hosted acceptance, especially for US lookup.

The snapshot remains outside `public/`, traced only into admin server routes.
World Map assets, public geography payloads and public appearance do not change.
Lookup uses names and countries only, never Photo EXIF GPS. RLS, public image
withdrawal authorization, private sources and Hotel separation are unchanged.
No paid provider, runtime external call, API key or environment variable is added.

## Licensing and updates

GeoNames: https://www.geonames.org/, CC BY 4.0:
https://creativecommons.org/licenses/by/4.0/. Official format and source:
https://download.geonames.org/export/dump/readme.txt and feature dictionary:
https://www.geonames.org/export/codes.html. Preserve attribution in the admin UI,
README and manifest, identifying selection, derived aliases and compression as
adaptations. Data is supplied without a completeness/accuracy guarantee.

GeoNames covers the requested feature set; no NPS or Australian Composite
Gazetteer data is incorporated, so no additional source/license is introduced.

Run `python3 scripts/build-geography.py` on a development machine, not during
Vercel builds or requests. Python 3 and curl are required. Optional
`--source-directory /path/outside/repository` reuses pre-downloaded source files;
use a fresh directory for an upstream refresh. The manifest hashes every input,
records HTTP modification dates when downloaded (null for supplied local files),
and records output counts/sizes/hashes. Never commit raw source archives.

Run `node --import tsx scripts/check-geography-coverage.ts` for the requested
real-snapshot probes. Review generated changes and the complete verification
suite before committing. Updating files never changes saved destination points.

## Manual rollout

1. Commit/push the implementation and generated `data/geography` files through
   the normal reviewed GitHub/Vercel workflow. No database migration or env change.
2. In `/admin/cities` (navigation: Destinations), try a full park name and its
   short alias; explicitly choose ambiguous matches and review type/region.
3. Review missing coordinates before approving; existing/manual points require
   explicit replacement approval. Do not perform an automatic production backfill.
4. During photo import create a Destination inline and confirm files/classifications
   remain selected. Test unavailable lookup with manual/blank coordinates.
5. Check World Map/Grid, a city gallery, Singapore and Hotels. Verify public
   requests do not download the GeoNames shards. Monitor admin US lookup memory
   and latency on Vercel; local timings do not establish production performance.

No remote changes, migration application or deployment are performed by this work.

## Final snapshot and coverage measurements

Snapshot: 2026-12-18T16:17:56.403491+00:00.

| Metric | Before | Final |
| --- | ---: | ---: |
| Records | 201,324 | 528,304 |
| Country shards | 246 | 246 |
| Packaged gzip bytes | 10,903,947 | 20,010,383 |
| Total JSON bytes (not all loaded together) | 61,327,612 | 138,504,572 |
| Largest country JSON | US: 7,031,083 | US: 72,353,082 |

Final US: 294,656 records / 9,104,920 gzip bytes; AU: 31,144 /
837,890; JP: 12,564 / 674,477. The compressed increase is about 8.7 MiB
per traced admin function, not public transfer. GeoNames input archives are
not deployment assets. No dataset download occurs at runtime.

These results are actual packaged-data queries, not hardcoded seed matches:

| Country | Query | Result | Candidate count |
| --- | --- | --- | ---: |
| US | Zion National Park | One candidate | 1 |
| US | Yosemite National Park | One candidate | 1 |
| US | Yellowstone National Park | One candidate | 1 |
| US | Grand Canyon National Park | One candidate | 1 |
| US | Bryce Canyon National Park | One candidate | 1 |
| US | Death Valley National Park | One candidate | 1 |
| US | Monument Valley | Explicit selection | 4 |
| US | Zion | Explicit selection | 3 |
| AU | Blue Mountains | Explicit selection | 7 |
| AU | Uluru | Explicit selection | 3 |
| AU | Kakadu National Park | Explicit selection | 2 |
| AU | Grampians National Park | One candidate | 1 |
| AU | Cradle Mountain | One candidate | 1 |
| AU | Rottnest Island | One candidate | 1 |
| AU | Margaret River | One candidate | 1 |
| AU | Great Ocean Road | One candidate | 1 |
| GB | Cotswolds | One candidate | 1 |
| MY | Langkawi | Explicit selection | 4 |
| VN | Phu Quoc | Explicit selection | 3 |
| JP | Mount Fuji | Explicit selection | 3 |
| JP | Lake Toya | One candidate | 1 |

No requested destination remains unsupported. Multiple IDs can be genuinely
different features or duplicate source points; this implementation does not
automatically merge them. Mount Fuji includes published/derived Fuji aliases
for other Japanese peaks, so choose Fujiyama (GeoNames 1864094) explicitly.
Kakadu has two source park IDs and also requires selection. Great Ocean Road
is present as a region, without bundling ordinary road infrastructure.

The full candidate names, source IDs, regions, types and coordinates can be
reproduced with the coverage command above. This does not establish coverage
of unpublished/production archive records, which were not read.

## Local verification and runtime observation

An isolated Node/tsx cold US lookup took approximately 1.55 seconds and reported
~745 MiB RSS / ~336 MiB used JavaScript heap immediately afterward, including
transient decompression/JSON buffers and the tool runtime. This is a measured
local observation, not a Vercel latency/peak-memory benchmark. The larger index
is admin-only; monitor hosted function memory and cold starts during acceptance.

The complete suite passes 146/146 tests, including generated-snapshot coverage,
feature-aware aliases, genuine ambiguity, existing coordinate validation/approval/
manual protection, admin authorization and photo/publication/privacy regressions.
Lint, typecheck, database type drift and production build pass. Chromium admin
geography and existing World Grid suites pass at 1440/768/390/320px, including
inline importer state preservation/offline lookup fallback and public cover
rotation/reduced motion/withdrawn-image rejection. Safari was not re-tested.

Production trace verification: homepage, `/world` and `/world/data` contain
zero GeoNames country files. Admin geography/import traces contain 246 files /
20,010,383 bytes. Public map asset files are unchanged. Local optimized-production
route smoke passes for missing configuration, private redirects and absent
registration routes. Fixture-backed browser checks do not establish hosted
Supabase/R2 performance; no production data or storage was accessed or changed.
All local preview/fixture servers started for this work were stopped.
