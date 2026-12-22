/*
 * Tiny VISR — candidate OpenStreetMap extraction for Srinagar Airport.
 *
 * Source: OpenStreetMap contributors, ODbL.
 * Extraction bbox is deliberately broad and must be reviewed before import.
 * Run with Overpass Turbo or an Overpass API endpoint.
 *
 * BBOX order: south, west, north, east.
 * Includes mapped airside features plus building outlines for visual context.
 * This query does NOT certify operational correctness or completeness.
 */
[out:json][timeout:90];

(
  way["aeroway"~"^(aerodrome|runway|taxiway|apron|terminal|hangar|holding_position|parking_position|gate|windsock)$"](33.96,74.73,34.02,74.82);
  relation["aeroway"~"^(aerodrome|runway|taxiway|apron|terminal|hangar|holding_position|parking_position|gate)$"](33.96,74.73,34.02,74.82);

  way["building"](33.96,74.73,34.02,74.82);
  relation["building"](33.96,74.73,34.02,74.82);
);
out body geom;
