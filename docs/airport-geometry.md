# VISR airport geometry and source register

Status: Phase 1 research. The initial dataset in `data/airport.json` is intentionally partial.

## Primary source

AAI eAIP India, Srinagar Airport (VISR), AD 2:
https://aim-india.aai.aero.in/eaip/eaip-v2-05-2025/eAIP/IN-AD%202.1VISR-en-GB.html

The eAIP entry identifies VISR as Srinagar Airport and publishes the aerodrome reference point, runway physical characteristics, taxiway-link attributes and aircraft stand information.

## Confirmed published reference data

| Feature | Published data | eAIP section |
|---|---|---|
| Aerodrome reference point | 33°59'16"N, 074°46'28"E | AD 2.2 |
| Aerodrome elevation | 5,487 ft | AD 2.2 |
| Runway | 13/31; 3,658 m × 46 m; asphalt | AD 2.12 |
| Runway 13 true bearing | 136° | AD 2.12 |
| Runway 31 true bearing | 316° | AD 2.12 |
| Taxiway links | D, D1, G, H, J and K, with published widths and surfaces | AD 2.8 |
| Civil apron | Concrete | AD 2.8 |
| Civil aircraft stands | 1–9 | AD 2.23 |

The AIP lists runway 13 threshold at 33°59'57"N 074°45'36"E and runway 31 threshold at 33°58'31"N 074°47'15"E. These coordinates are represented in decimal degrees in `data/airport.json`.

## Geometry status

- **Runway centreline and threshold reference points:** published coordinates available; suitable for constructing a visual reference axis after coordinate and dimensional consistency checks.
- **Runway pavement boundary:** not yet independently mapped or verified. Do not treat threshold points as surveyed pavement corners.
- **Taxiway centreline network:** names and widths are published, but exact centreline geometry still needs spatial extraction and validation.
- **Apron boundary and aircraft stand positions:** stand numbers and apron surface are published; exact spatial geometry still needs mapping and validation.
- **Terminal footprint and 3D building form:** not yet validated.
- **Surrounding terrain and buildings:** pending licensed geospatial source selection.

## Additional public reference

AERA's 2026 Srinagar airport consultation material describes the existing civil enclave as having one civil apron with nine stands and two taxiways, and discusses a proposed new terminal expansion. Proposed expansion must not be represented as existing infrastructure.

Source:
https://www.aera.gov.in/uploads/topics/17933785377039.pdf

## Conflicting published dimensions

Some AERA documents cite 3,568 m × 45 m, while the AAI eAIP AD 2.12 entry gives 3,658 m × 46 m with explicit threshold coordinates. For this project, use the eAIP AD 2.12 values as the primary aeronautical reference and retain the discrepancy in the research notes. Re-check the currently effective eAIP amendment before any release that presents the data as current.

## Validation and rendering policy

1. Keep source metadata with every geometry feature: source URL, source section, retrieval date, geometry status and confidence.
2. Separate published attributes from derived geometry and visually inferred geometry.
3. Do not infer taxiway routes, stand locations or terminal placement from labels alone.
4. Do not enable autonomous-looking aircraft taxi routes until the taxiway graph and stand connections have been spatially checked.
5. Display an explicit schematic/unverified notice wherever geometry is incomplete.
6. This project is an educational visualisation, not an operational airport system. Never use it for navigation, dispatch, flight planning or safety decisions.
