# World public frontend — 2026-11-29

## Public model and routes

WORLD replaces PHOTOS in primary navigation. `/world` is the photography directory; `/world/[countryCode]/[citySlug]` is its collision-safe City gallery. Country codes canonicalize to lowercase. Existing UUID Photo pages and `/photos/[id]/image/[variant]` remain unchanged, preserving image identity and authorization.

`/photos` permanently redirects (308) to `/world`, preserving a valid page number. Old `/photos/[countryCode]/[citySlug]` routes anonymously resolve an eligible City before redirecting to its canonical World URL, preserving gallery pagination. Invalid/missing/non-public collections return 404. Old view=record has no separate directory mode. Singapore is excluded from World index queries before pagination; existing direct SG City gallery bookmarks can still resolve under World, while the dedicated /singapore page and navigation remain. Hotel pages and legacy Trip URLs remain intact.

World has no standalone Featured section. The homepage keeps its existing Featured/Nice eligibility and photographic layout. Only its collection link changes to World. Public normal Photo back-links go to World or, for SG photography, Singapore; Hotel photo back-links remain Hotel.

## Bounded query, eligibility and covers

No migration or new cover field. `public-world.ts` uses one anonymous PostgREST cities query with inner Country and Photo embeddings. SG exclusion and Photo Travel/Published predicates apply before root pagination. Existing RLS independently excludes non-ready/Draft/withdrawn/hidden-parent photographs. Up to 24 cities plus one lookahead; at most four cover candidates per city (100 small Photo projections maximum). Sorting is database name ascending, then UUID for deterministic ties. Cover ordering is Featured first, Nice before Record, editorial position, capture date descending, creation date descending and UUID. No full photo catalog download or HTTP N+1.

One eligible Featured photo is static. Multiple Featured photos rotate through at most four deterministic candidates; all are selected through anonymous RLS. With no Featured photos, only the first eligible Nice fallback is rendered, or Record when no Nice exists. No stored Featured flags or cover pointers are changed. City detail reuses the existing safe RPC/gallery query with hero exclusion and 24-photo pagination. Gallery photography retains native proportions and existing UUID viewing links.

The hosted anonymous read-only embedding query was verified successfully using the configured publishable endpoint (three cities returned at verification time). No hosted rows/configuration were modified. SQL-backed tests exercise the equivalent embedding, eligibility and pagination locally. PostgREST embedding reference: https://docs.postgrest.org/en/stable/references/api/resource_embedding.html

## Rotation and layout

World grid: three columns above 1000px, two at 601–1000px, one at 600px and below. Cover frame reserves the first image aspect ratio; additional portrait/landscape images use contain, never destructive cropping or stretching. A small client component loads an upcoming image only when the visible, motion-enabled card's timer fires. A 650ms opacity crossfade completes before the previous frame is removed; the effective rotation interval is approximately 7.2–7.8 seconds, staggered by card position.

IntersectionObserver, reduced-motion and document visibility pause timers. Initial reduced-motion/offscreen cards have only the first image. Hidden tabs pause too. Failed new images are not shown and are skipped in subsequent rotation. Entire card remains one keyboard-accessible link, with city/country as its accessible label. No carousel controls, animation library or shared caching.

Responsive srcSet uses existing derivative profiles; additional images are lazy-loaded. Only current/incoming images remain mounted. New image reads use the unchanged per-request anonymous authorization route and no-store headers. Previously downloaded/in-flight bytes cannot be recalled. Private sources, EXIF GPS, admin session/RLS and import/edit/publication workflows are unchanged. Shared pure representation helpers were extracted/re-exported without changing derivative values, avoiding upload-validation code in the rotating-cover client bundle.

## Verification and rollout

Run lint, typecheck, full tests, database type drift, production build and smoke checks. `scripts/smoke-world.mjs` uses `LOCAL_FIXTURE_WORLD=1 node --import tsx scripts/preview-fixture.ts`, a Next localhost preview pointing only at that fixture, synthetic WebP responses and an installed Playwright module path. It verifies 1440/768/390/320px columns/overflow, City links and old redirects, homepage/Singapore/Hotel/Trip routes, reduced motion, live motion preference changes, offscreen pause, lazy cover loading, stable frame height and failed-image rejection. It is not a production R2 timing test.

Rollout is code only: review/commit this change, push the normal Vercel production branch, wait for deployment. No new Supabase migration, environment or Cloudflare changes. Existing City schema and prior migrations must already be applied. Verify WORLD nav, /photos 308, old City 308, World city gallery/UUID links, SG absence from World, a multi-Featured city rotating only in view, reduced-motion static covers and private/Draft image rejection. Keep /singapore, /hotels and a legacy Trip bookmarked during acceptance. No automatic deployment or infrastructure changes were performed.

Verified: 119/119 tests, lint, typecheck, database type drift and production build pass. Production smoke passes with isolated missing configuration; populated browser checks use only the disposable fixture and synthetic images. All four requested widths passed, including live reduced-motion/offscreen/failed-image checks. No production layout timing or real R2 transfer benchmark is claimed.

## Material files

- `docs/buildbible.md`
- `docs/decisions.md`
- `docs/implementation-status.md`
- `docs/technical-plan.md`
- `docs/world-frontend.md`
- `scripts/preview-fixture.ts`
- `scripts/public-performance.ts`
- `scripts/smoke-production.ts`
- `scripts/smoke-world.mjs`
- `src/app/(public)/layout.tsx`
- `src/app/(public)/not-found.tsx`
- `src/app/(public)/page.tsx`
- `src/app/(public)/photos/[id]/[citySlug]/page.tsx`
- `src/app/(public)/photos/[id]/page.tsx`
- `src/app/(public)/photos/page.tsx`
- `src/app/(public)/public.css`
- `src/app/(public)/singapore/page.tsx`
- `src/app/(public)/world/[countryCode]/[citySlug]/page.tsx`
- `src/app/(public)/world/not-found.tsx`
- `src/app/(public)/world/page.tsx`
- `src/components/public/city-cover.tsx`
- `src/components/public/photograph.tsx`
- `src/lib/data/public-cities.ts`
- `src/lib/data/public-world.ts`
- `src/lib/photos/cover-rotation.ts`
- `src/lib/photos/model.ts`
- `src/lib/photos/representations.ts`
- `tests/public-client.ts`
- `tests/world.test.ts`
