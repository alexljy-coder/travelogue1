# Found Along public map assets

## Natural Earth

`countries-ne50m-v5.1.2.geojson` is adapted from Natural Earth 5.1.2,
Admin 0 Map Units, 1:50m scale. Source URL, SHA-256 and generated sizes are
recorded in `natural-earth-manifest.json`.

Source: https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson
Terms: https://www.naturalearthdata.com/about/terms-of-use/

Natural Earth data is public domain. Attribution is not required by Natural
Earth, but the map credits it. Adaptations: retained map-unit geometry and
ISO_A2_EH/name only, common 0.001-degree coordinate rounding, removed unrelated
attributes. Official 1:50m cartographic generalization and tiny territories
are retained; no independently simplified/shared-border geometry is invented.

Refresh: `python3 scripts/build-world-boundaries.py` (Python 3 + curl).
Commit the generated asset/manifest after reviewing coverage and running tests.
Builds/requests never download data from upstream.

## MapLibre

`maplibre-worker-v6.22.0.mjs` is the unmodified module worker from the pinned
`maplibre-gl@6.22.0` package. Its BSD-3-Clause notice is preserved in
`LICENSE-maplibre.txt`. The application sets its same-origin URL explicitly;
it does not use a CDN or depend on bundler-relative worker discovery.

When upgrading MapLibre, copy the matching worker and LICENSE from the installed
package, update the versioned filename in the component/test and rerun browser
checks. The asset test verifies exact equality with the installed package.
Do not replace it with a remote demonstration worker URL.

## Other geography

The M1 GeoNames gazetteer remains under `data/geography` on the server. It is NOT
part of these public assets. The map uses only already-approved City points from
the public archive query. GeoNames CC BY 4.0 attribution for source-derived
points is shown in the map UI. Exact Photo EXIF GPS is never used here.
