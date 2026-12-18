# Server-only GeoNames snapshot

Geographical data © GeoNames contributors, https://www.geonames.org/.
Licensed under Creative Commons Attribution 4.0:
https://creativecommons.org/licenses/by/4.0/.
Source format/license: https://download.geonames.org/export/dump/readme.txt.

Adaptations: population-threshold city selection, selected administrative,
island, mountain, valley, lake, waterfall, protected-park and regional supplements, country sharding, compact JSON and
gzip encoding. Names, aliases, feature identifiers and coordinates originate
from GeoNames. No archive names, Photos or private GPS are included.

`manifest.json` records download URLs, dates, original SHA-256 hashes,
country-file hashes, record counts and packaged/decompressed sizes.
`*.json.gz` files are read only by Node server code and must never be moved into
`public/` or imported into browser components.

Regenerate from the repository root with `python3 scripts/build-geography.py`
(Python 3 and curl required). Review the resulting manifest/diff and run the
geography tests/build before committing the updated snapshot. Production builds
and requests do not download data or need geographical API credentials.

See `docs/expanded-destination-geography.md` and `docs/geographical-foundation.md` for architecture, coverage, rollout,
matching/territory policy, attribution and future M2 considerations.
