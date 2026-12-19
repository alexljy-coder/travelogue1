# Homepage World Map

The homepage reuses `WorldMapPanel` and its existing dynamically imported
MapLibre canvas, same-origin Natural Earth boundaries/worker and anonymous,
no-store `/world/data` endpoint. There is no second map, new geographical
asset, provider, migration or admin change.

The shared panel accepts optional initial data. World Map still receives its
server snapshot. Homepage starts with a lightweight loading state and makes
one successful initial client data request; it does not also query destinations
on the server. The engine is dynamically loaded once data is available.
Photo HTML does not await map data, engine or assets. Existing focus, back/forward
cache restoration and 30-second current-state refresh remain. Initial pageshow
is not an additional fetch: mount already refreshes; restored pages still do.
React development StrictMode may cancel its first effect probe; optimized
production makes one initial request.

The old hero markup is removed. The existing `queryHomepagePhotos` query,
its non-hero Recent selection (`photos.slice(1)`), ordering, PhotoGrid,
responsive sources/lazy loading and UUID links are unchanged. Featured fields,
admin controls, destination covers and rotation remain intact. Branding,
navigation, tagline, Singapore/Hotel entry links and photo empty/error states
are retained. No normal/Hotel or SG eligibility changes.

Homepage-only CSS uses 470px desktop, 400px tablet and 320px mobile map frames.
Reserved wrapper space includes controls/legend/attribution to avoid movement of
Recent during loading, including narrow-screen text wrapping. Fallbacks collapse
to a discreet Grid link; map failures never hide Recent. Desktop Recent heading
remains within the tested 1440×900 initial viewport. Public World remains Grid
by default with unchanged explicit Map/Grid URLs and 4:3 cover rotation.

Performance: homepage now downloads the existing lazy MapLibre chunk, worker and
boundary asset and makes the map metadata read. It no longer loads the large
hero image. Recent image behavior/query cost is deliberately unchanged. There is
no extra photo read for markers, no public admin GeoNames dataset and no new
runtime API/provider/cost subscription. Existing hosting bandwidth/compute usage
still applies; local tests do not measure Vercel production latency or memory.
RLS, publication withdrawal, private sources/GPS, Hotel exclusion, image approval
and public projection limits are unchanged.

## Verification and rollout

Tests cover the loading component and existing public eligibility, Featured,
photo selection, privacy and withdrawal behavior. Local browser checks exercise
slow map data alongside rendered Recent, stable reserved height, one completed
initial data request, homepage map/Singapore/gallery navigation, data/asset/WebGL
failure isolation and Grid fallback at 1440/768/390/320px. Existing World/Grid
suites retain their asset-isolation, cover rotation and interaction assertions.

Push the reviewed changes through the existing GitHub → Vercel workflow. No
Supabase migration, environment variable, dependency or infrastructure change.
After deployment, check homepage map/Recent on desktop/mobile; follow a marker
and a Recent photo link; check `/world`, explicit Map/Grid and Featured rotation.
Test WebGL/asset/network failure offers Grid without losing Recent. Verify
current publication withdrawal still removes markers and images.

No hosted migration, production-data mutation or deployment is performed here.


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
