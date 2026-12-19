# M2 — Interactive World Map

## Public experience and URLs

`/world` and `/world?view=grid` show the existing alphabetically ordered, paginated City directory. `/world?view=map` explicitly opens Map. The toggle reads Grid / Map. Native Next Links support shareable URLs and back/forward navigation, with prefetch disabled for view switches. Grid pagination carries `view=grid`. Navigation remains WORLD/SINGAPORE/HOTELS/ABOUT; no Map nav item or homepage redesign.

Grid retains its 4:3 covers, Nice/Record fallback, Featured rotations and existing canonical `/world/[countryCode]/[citySlug]` routes. Singapore remains excluded from Grid. Map never fetches Grid covers or photographic previews. WebGL/worker/boundary failures offer a functional Grid link, distinct from a genuine empty archive or failed data query.

MapLibre GL JS **6.22.0** is dynamically loaded through a client-only component only in Map mode. It uses a self-hosted matching module worker, native GeoJSON clustering and locally rendered numeric cluster labels. No glyph server, sprites, raster/vector tile service, API key, paid mapping subscription, demo endpoint or map preview images. Boundaries and worker are same-origin public files; they are not protected archive content and contain no user photos/data.

## Basemap and identifiers

Use pinned Natural Earth **5.1.2, Admin 0 Map Units, 1:50m** GeoJSON (265 features). The coarser 1:110m data would omit important small territories; 1:10m is unnecessarily heavy for this minimalist map. Strip unrelated attributes and round common vertices to 0.001 degrees, retaining the published generalization/topology rather than separately simplifying neighbouring borders. Record source URL/hash, generation date and sizes in the public manifest.

Natural Earth `ISO_A2_EH` is used for rendering:

| Archive code | Basemap rule |
| --- | --- |
| GB | Highlight all four UK map units (England/Scotland/Wales/Northern Ireland), whose ordinary ISO_A2 is -99 but ISO_A2_EH is GB |
| UK | Explicit render-only alias to GB; never rewrite archive records or merge statistics |
| US / GU | Separate United States / Guam map units; never use sovereign-parent US1 |
| CN / HK | Separate China / Hong Kong units; never use sovereign-parent CH1 |
| SG | Retain the small Singapore polygon; marker remains discoverable at world scale |
| Other valid codes | Exact ISO_A2_EH match; no name/sovereign inference |
| Unknown or unmapped | Preserve archive identity/count and markers; no invented polygon match |

Somaliland, Northern Cyprus and Siachen have no usable two-letter ISO_A2_EH in this snapshot. Their base geometry remains neutral rather than being assigned to another archive Country. Boundaries are cartographic source data, not a new Country taxonomy.

Country clicks focus that Country's *eligible mapped destination points*, avoiding remote unvisited territories. If none have coordinates, use the largest matching land component (the four nearby GB units are combined for a complete UK view). Dateline-spanning points use the shortest longitude arc; world wrapping is enabled only for such focus bounds and reset for the standard World view. Tiny islands without a usable polygon remain reachable by marker/keyboard gallery link. No coordinates are inferred, geocoded or saved publicly.

## Public query and privacy

No migration or privileged query is required. `queryWorldMap` selects only City ID/name/slug/Country ID/representative coordinates and a narrow Country identity/name/code relation. An explicit `photos!photos_city_id_fkey!inner(id)` embed filters by Travel context + Published status under existing anonymous RLS. It selects at most one already-public Photo ID per City as an internal eligibility witness, matching the working Grid approach. The server discards that witness and returns **no Photo records or IDs in the map payload**. Empty embeds are prohibited here: PostgREST expands them to an internal `SELECT photos.*`, which fails under intentional column-only anonymous grants. Existing RLS enforces processing state and required parent visibility. Read destinations in 500-row pages with stable UUID ordering rather than fetching all photographs, per-City HTTP reads or assuming Supabase's response cap covers the archive.

Normal Published Nice and Record photography qualifies. Drafts, Hotel-only records and hidden-parent content do not. Country/City statistics are calculated from distinct eligible archive UUIDs, including destinations missing coordinates; polygon totals and political sovereignty are never used as statistics.

`/world/data` is a dynamic, cookie-free anonymous read with `Cache-Control: private, no-store, max-age=0`. Server rendering and Supabase fetches also retain no-store behavior. The map refreshes on entry, focus, pageshow and visible-page 30-second polling; hidden tabs pause polling and concurrent refreshes are coalesced. Identical snapshots do not rebuild clusters/close popups. Changed snapshots replace markers/highlighting, and dismiss an old popup. Read failure hides stale data and offers Grid rather than claiming an empty archive. Already-open views update at the next refresh; this is not a realtime subscription. Reload/fresh endpoint requests see current publication and coordinates immediately.

Only public representative City points leave the server. No coordinate source, GeoNames identifiers, exact Photo GPS, notes, credentials, Photo metadata or source object URLs are selected. M1's 10.4 MiB lookup gazetteer remains server-only, never imported into map code or served publicly. R2, source JPEG protection, derivatives and per-request image authorization remain unchanged.

## Singapore and statistics

Countries = distinct archive Country IDs, including territories exactly as stored. Destinations = distinct eligible City IDs, including SG and missing coordinates. This avoids silently redefining the model around polygons or display markers.

Multiple SG Cities are represented by one Singapore marker, using an existing valid point. Prefer a City named Singapore, then deterministic UUID order among eligible coordinates; do not insert a national centroid or invent a coordinate. Popup/list link is `/singapore`. No valid SG point means no invented marker, but the published destination still contributes to truthful totals. Singapore grouping remains functional without an explanatory banner. Archive totals remain internal; public counters and mapped-versus-total notices are not rendered. This intentionally means destination count can exceed marker count.

## Interaction and accessibility

Warm off-white ocean, light-grey unvisited units, muted sage archive countries, charcoal points/clusters and numeric counts. Flat Mercator, locked north-facing bearing/pitch, max zoom 8, no terrain/globe/street layers or photographic previews. Movement/zoom controls use duration 0, including reduced-motion settings; no decorative animation.

Zoom in/out/reset are labeled native buttons. Scroll-wheel map zoom is disabled so page scrolling continues. Cooperative two-finger touch panning avoids taking over one-finger mobile page scroll; pinch zoom remains available and rotation is disabled. Native clustering expands on click. At maximum zoom, coincident points open a text-only list of all hit destinations rather than hiding one behind another. Popup text uses DOM textContent and canonical links, never untrusted HTML.

A keyboard-accessible destination list provides gallery links, Show on map controls and Country focus buttons. Missing-coordinate destinations are included in this list; Grid and the main Singapore navigation provide the non-map archive path. No public destination search, photo-level GPS markers, routes/timelines or Hotel layers.

Map fills the existing content width; height uses clamp(440px,68vh,740px) desktop and 65svh (420–680px) mobile. A bounded custom camera constraint permits the whole World to fit narrow portrait viewports instead of forcing a vertically filled/cropped Mercator view. Existing typography/branding/header and non-map pages retain their presentation.

## Asset sizes, deployment and cost

Reference gzip sizes (actual Vercel transfer compression may differ):

| Asset | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| Prepared Natural Earth boundaries | 1,691,078 | 568,855 |
| MapLibre main ESM distribution | 1,130,566 | 304,453 |
| Self-hosted module worker | 524,620 | 150,872 |
| MapLibre source CSS | 71,387 | 10,142 |

Next.js optimizes/chunks the main library/CSS; the built chunk sizes should be measured separately from vendor source. GeoJSON is approximately 0.54 MiB gzip with territory coverage and shared-border integrity. Static versioned geography/worker files can use ordinary static delivery; protected archive metadata/media must not gain shared caching. Grid/unrelated pages do not load the map engine/worker/boundary data. No paid service or external request is required at runtime. Existing Vercel transfer/compute and Supabase query usage still apply; costs depend on the hosting plan/traffic. The 30-second visible-tab refresh is the only periodic archive read.

Natural Earth is public domain (credit optional, provided). MapLibre is BSD-3-Clause; worker copyright/license notice is bundled in `public/maps/LICENSE-maplibre.txt`. Source-derived City points retain visible GeoNames CC BY 4.0 credit. M1's dataset stays outside public assets.

Refresh Natural Earth with `python3 scripts/build-world-boundaries.py` (Python/curl, development only), review the source hash/identifier coverage and commit the generated asset/manifest. Upgrading MapLibre also requires copying its matching worker/license, updating the versioned URL and passing the worker-equality/browser tests. Do not download assets during deployment builds or switch to demonstration tile endpoints.

## Verification and limitations

Automated tests cover anonymous RLS/parent visibility, Hotel exclusion, current publication/withdrawal/coordinates, narrow payload, empty/error distinction, missing/invalid coordinates, duplicate City IDs, SG grouping, distinct territory counts, >500-row pagination, primary-land/dateline bounds and bundled asset/worker integrity.

Use `node --import tsx --test --test-concurrency=1 tests/*.test.ts` for the full memory-bounded suite, plus lint/typecheck/type drift/build. `scripts/smoke-world-map.mjs` runs against the disposable `LOCAL_FIXTURE_MAP=1 LOCAL_FIXTURE_WORLD=1 LOCAL_FIXTURE_ADMIN_TOKEN=fixture-edit-token` preview. It checks real Chromium WebGL, self-hosted requests, no Map photo fetches, country colors/click, clustering/overlap popups, canonical/SG links, toggles/history, Grid/home regression, four responsive widths, withdrawal, WebGL/asset/empty fallbacks and page scrolling. The existing `scripts/smoke-world.mjs` now explicitly tests `view=grid` using its original World-only fixture.

Real Safari automation was attempted using installed Safari 26.5.2, but Remote Automation is disabled. No settings were changed. Desktop Safari and real mobile Safari therefore remain unverified; Chromium viewport checks are not a claim of Safari/iOS coverage. Optional `scripts/smoke-safari-map.mjs` documents the local WebDriver check if the owner enables it. Manual Safari desktop/iPhone validation is required before production acceptance.

Other limits: the map is deliberately low-detail at high zoom, missing points are omitted, unknown basemap codes stay unhighlighted, >20 coincident destinations may require scrolling the popup, and open maps reflect changes at the next focus/30-second refresh. Standard Mercator projection has polar limits. Existing private image withdrawal remains per request, independently of map refresh.

## Manual rollout and acceptance

1. Review/commit code, package/lockfile, public boundary/worker/license/manifest assets and docs. Run `pnpm install --frozen-lockfile` and all checks. No M2 database migration, new environment variables, Cloudflare settings or API keys are needed.
2. If M1 is only local, apply/reconcile its existing geographical migration manually through the documented M1 rollout before coordinate backfill. M2 does not apply it or populate points automatically. Use Admin → Cities for approved representative points; Cities without them still work in Grid.
3. Push/merge via the normal GitHub → Vercel workflow. No deployment was triggered by this implementation.
4. Open `/world`, `?view=map`, `?view=grid`; test back/forward, Grid 4:3/rotation, mobile scrolling/pinching, controls, country focus, clusters/overlaps, text links and SG. Confirm no external tiles/glyphs/CDNs or Photo image requests in Map mode.
5. Publish/withdraw the first/last eligible Photo for a controlled City. Check fresh `/world/data`, marker/stat/highlight changes and focus/reload; change a City point in Admin and confirm the same. Confirm Draft/Hotel-only/hidden-parent content is excluded and private source/GPS/image authorization is unchanged.
6. Check asset/WebGL failure offers working Grid, genuine empty data differs from operational error, and homepage/Singapore/Hotels/legacy routes/admin/import remain functional. Test actual Safari desktop and iPhone, plus 1440/768/390/320px layouts.

### Final local results

- **142/142 tests passed** (135 preserved + 7 Map regressions), with test-process concurrency 1. Lint, typecheck, database type drift and webpack production builds passed. No M2 migration or generated database-type changes.
- Real Chromium WebGL smoke passed against both development and the optimized production build: default/explicit Map, Grid/history/canonical links, all-local requests, zero Map photograph loads, country colors/click, native cluster expansion, coincident-point popup choices, Singapore, current statistics/withdrawal, empty/all-unlocated states, WebGL/asset failures and Grid fallback. Page wheel scrolling passed. Fresh Grid/home contexts did not load the MapLibre engine. 1440/768/390/320px checks passed, including full-world fitting on narrow screens.
- Existing Grid/Featured rotation smoke passed separately at all four widths, including reduced motion, offscreen pause, lazy additional frames, gallery proportions, homepage, Singapore, Hotels and legacy Trip routes.
- The optimized MapLibre chunk is **1,116,493 raw / 304,635 reference-gzip bytes**. Boundary and worker sizes are listed above. Actual Vercel gzip/Brotli wire sizes depend on delivery compression; these are measured local artifacts, not fabricated production benchmarks.
- Final World page and `/world/data` production traces include **zero M1 GeoNames files**. Public Map payload omits GeoNames/source IDs and Photo GPS/private fields. Production fail-closed route smoke also passed with configuration deliberately unset.
- Safari 26.5.2 WebDriver returned Remote Automation disabled. No Safari setting was changed, and neither desktop nor mobile Safari is claimed as verified.

The configured production route suite also passed against the disposable SQL/RLS fixture using `SMOKE_NO_R2_FIXTURE=1`. This switch is **test-only**, restricted to the localhost fixture URL, and expects authorized image requests to fail closed with 503 because no R2 credentials are supplied. Default smoke behavior still requires successful WebP delivery. A probe without the fixture switch correctly failed its image-200 assertion; no live R2 delivery is claimed. This is not an application/deployment environment variable and does not weaken any image route.


## World presentation refinement

Grid is the default; invalid/omitted view values fall back to Grid. Map is explicit
and retains lazy engine/worker/boundary loading, native history, interactions,
legend/attribution and error fallback. Public country/destination counters and
missing-coordinate notices (including their CSS containers) are removed. Internal
map data/statistics remain unchanged; no schema, eligibility, coordinate admin or
other public-page changes.

Verification: 146/146 automated tests passed; lint, typecheck and production
build passed. Chromium development and optimized-production browser suites
passed at 1440/768/390/320px: Grid default/4:3 covers, no initial map engine/
worker/boundary/data downloads, Grid→Map/history, absent counters/notices,
country highlighting/clusters/popups/gallery links, Singapore, withdrawal,
empty/missing-coordinate states and asset/WebGL Grid fallbacks. Safari was
not re-tested. No hosted migration/deployment or infrastructure changes.
