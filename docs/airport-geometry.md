# VISR airport geometry and source register

Status: Phase 1 research. The initial dataset in `data/airport.json` is intentionally partial.

## Primary aeronautical source

AAI eAIP India, Srinagar Airport (VISR), AD 2:
https://aim-india.aai.aero.in/eaip/eaip-v2-05-2025/eAIP/IN-AD%202.1VISR-en-GB.html

The eAIP entry identifies VISR as Srinagar Airport and publishes the aerodrome reference point, runway physical characteristics, taxiway-link attributes and aircraft stand information. Re-check the currently effective eAIP amendment before describing any value as current.

## Confirmed published reference data

| Feature | Published data | eAIP section |
|---|---|---|
| Aerodrome reference point | 33°59'16"N, 074°46'28"E | AD 2.2 |
| Aerodrome elevation | 5,487 ft | AD 2.2 |
| Runway | 13/31; 3,658 m × 46 m | AD 2.12 |
| Runway 13 / 31 true bearings | 136° / 316° | AD 2.12 |
| Runway surface | Asphalt; eAIP also notes the first 274 m of runway surface as concrete in each directional row | AD 2.12 |
| Taxiway links | D, D1, G, H, J and K, with published widths and surfaces | AD 2.8 |
| Civil apron | Concrete | AD 2.8 |
| Civil aircraft stands | 1–9, with aircraft suitability and power-in/pushback configuration | AD 2.23 |

The AIP lists runway 13 threshold at 33°59'57"N 074°45'36"E and runway 31 threshold at 33°58'31"N 074°47'15"E. These coordinates are represented in decimal degrees in `data/airport.json`. Thresholds are reference points, not surveyed pavement corners.

## Candidate spatial source: OpenStreetMap

IFATC's VISR ground-layout page reports that its diagram uses OpenStreetMap data under the Open Database Licence (ODbL), extracted 18 November 2026. It reports 21 named taxiways and 9 stands:
https://ifatc.org/airport/VISR/

This is a useful discovery lead, not an official aeronautical source and not yet a geometry dataset imported into this repository. The taxiway names shown there (A–T, including D1) do not match the six LINK designations in the eAIP one-to-one. Do not assume they describe the same classification or that all mapped segments are civil-enclave taxiways.

Before importing OSM geometry:
1. Query and download the VISR airport-area features from OpenStreetMap (preferably a reproducible Overpass query or dated regional extract).
2. Preserve OSM element type, element ID, tags, version/timestamp and source attribution for every imported feature.
3. Record the extraction timestamp and Overpass endpoint or extract URL.
4. Retain the ODbL attribution and comply with its share-alike obligations for adapted database contents. Keep the source data and derived database clearly identified.
5. Compare runway, taxiway, apron, stand and terminal features against AIP attributes and available dated aerial imagery or authoritative airport plans.
6. Do not treat IFATC's reported counts or displayed routes as proof that each feature is correctly classified or positioned.

## Geometry status

- **Runway threshold reference points:** published coordinates available; suitable for constructing a visual reference axis after coordinate and dimensional consistency checks.
- **Runway pavement boundary:** not yet independently mapped or verified. Do not treat threshold points as surveyed pavement corners.
- **Taxiway centreline network:** names and widths are published, but exact centreline geometry still needs spatial extraction and validation.
- **Apron boundary and aircraft stand positions:** stand numbers and apron surface are published; exact spatial geometry still needs mapping and validation.
- **Terminal footprint and 3D building form:** not yet validated.
- **Surrounding terrain and buildings:** pending licensed geospatial source selection.

## Additional public reference

AERA's 2026 Srinagar airport consultation material describes the existing civil enclave as having one civil apron with nine stands and two taxiways. It also discusses a proposed new terminal and increased parking capacity. Proposed infrastructure must not be represented as existing:
https://www.aera.gov.in/uploads/topics/17933785377039.pdf

## Conflicting published dimensions

Some AERA documents cite 3,568 m × 45 m, while the AAI eAIP AD 2.12 entry gives 3,658 m × 46 m with explicit threshold coordinates. For this project, retain the discrepancy and use the eAIP AD 2.12 values as the primary aeronautical reference pending authoritative clarification. Do not average or silently reconcile the figures.

## Validation and rendering policy

1. Keep source metadata with every geometry feature: source URL, source section or OSM element ID, retrieval date, geometry status and confidence.
2. Separate published attributes from mapped geometry, derived geometry and visually inferred geometry.
3. Do not infer taxiway routes, stand locations or terminal placement from labels alone.
4. Do not enable autonomous-looking aircraft taxi routes until the taxiway graph and stand connections have been spatially checked.
5. Display an explicit schematic/unverified notice wherever geometry is incomplete.
6. This project is an educational visualisation, not an operational airport system. Never use it for navigation, dispatch, flight planning or safety decisions.
