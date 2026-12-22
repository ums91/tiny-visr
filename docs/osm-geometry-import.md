# Importing candidate VISR geometry from OpenStreetMap

This workflow obtains a reproducible candidate geometry extract. It does not certify that mapped features are complete, current, or suitable for aircraft operations.

## 1. Extract

Open `queries/visr-aeroway.overpassql` in Overpass Turbo:
https://overpass-turbo.eu/

Run the query and export the result as raw JSON. Save the untouched response as:

`data/osm/visr-overpass-YYYY-MM-DD.json`

Record the actual extraction date, Overpass endpoint, query revision and response timestamp. Do not edit the raw extract.

## 2. Inspect tags before converting geometry

Review each OSM element's:
- `type` and `id`
- `version` and `timestamp`
- `tags`
- geometry coordinates

Expected tags may include `aeroway=runway`, `taxiway`, `apron`, `terminal`, `hangar`, `holding_position`, `parking_position` and `gate`. Treat tags as community mapping, not official aeronautical certification. Some airport features may be absent, generalized, private, or tagged differently.

## 3. Compare with authoritative attributes

Compare the mapped runway feature with AAI eAIP VISR AD 2.12 and the published runway thresholds. Check whether the mapped taxiway/apron/stand network is consistent with eAIP AD 2.8 and AD 2.23. A label match is not enough to establish spatial identity.

The current AIP dataset contains runway thresholds and published attributes, but does not contain verified runway corners, taxiway centrelines, apron boundary or stand coordinates. Keep these statuses separate.

## 4. Convert only after review

Do not hand-copy coordinates into the application. Build a deterministic conversion step from the untouched Overpass JSON to a normalized GeoJSON feature collection. Preserve source element identifiers and tags as properties.

Suggested normalized properties:
- `source`: `OpenStreetMap`
- `osm_type`, `osm_id`, `osm_version`, `osm_timestamp`
- `osm_tags`
- `retrieved_at`
- `geometry_status`: `osm-mapped-unverified`
- `review_status`: `pending`

Keep derived or simplified geometry in a separate output file and never overwrite the raw source extract.

## 5. Licensing and attribution

OpenStreetMap data is available under the Open Database Licence (ODbL). Provide clear attribution to OpenStreetMap contributors and review ODbL obligations before distributing adapted database contents. See:
https://www.openstreetmap.org/copyright

## 6. Acceptance gates

Before a feature is used to construct the 3D scene:
1. Geometry is valid and has the expected geometry type.
2. Source element and extraction metadata are retained.
3. Feature location and classification have been visually checked against available imagery and authoritative documentation.
4. Conflicts are recorded rather than silently corrected.
5. The UI continues to label unverified mapped geometry as non-operational.

Never use Tiny VISR for navigation, dispatch, flight planning or safety-critical decisions.
