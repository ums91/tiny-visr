# Tiny VISR implementation roadmap

## Phase 0 — Repository and source audit

- [x] Create the GitHub repository.
- [x] Establish initial project documentation.
- [ ] Decide whether to fork/adapt Tiny BLR or implement a clean VISR codebase using it as a reference.
- [ ] Audit reusable Tiny BLR modules, dependencies, licence headers and deployment assumptions.
- [ ] Create a source register for airport geometry, aircraft data, weather and 3D assets.

**Exit criteria:** approved code-reuse strategy and a documented, licensed source set.

## Phase 1 — Airport geometry foundation

- [ ] Obtain suitable public airport geometry and aeronautical references.
- [ ] Verify runway reference geometry and dimensions.
- [ ] Build the civil taxiway graph from verified centreline data.
- [ ] Identify and verify civil apron stands and orientations.
- [ ] Add terminal/building footprints and public ground-service areas.
- [ ] Record source, licence, retrieval date and confidence for every layer.
- [ ] Add geometry validation and topology tests.

**Exit criteria:** a correctly georeferenced 2D airport scene with validated runway/taxiway topology and documented stand data. No aircraft routing until graph validation passes.

## Phase 2 — Realistic 3D scene

- [ ] Add terrain and airport surface.
- [ ] Model runway, taxiways, apron markings and terminal.
- [ ] Add hangars, jet bridges, lighting and public airport details where verified.
- [ ] Add camera orbit, pan, zoom and reset controls.
- [ ] Optimize assets for desktop and mobile WebGL.

**Exit criteria:** stable, navigable 3D airport scene with acceptable mobile performance.

## Phase 3 — Aircraft and ground movement

- [ ] Add optimized commercial aircraft models and legally usable liveries.
- [ ] Implement aircraft heading, turning, acceleration and deceleration.
- [ ] Implement runway and taxiway movement on validated geometry.
- [ ] Implement stand occupancy, parking and pushback states.
- [ ] Add simulated demonstration traffic, clearly labelled.
- [ ] Test aircraft dimensions and route constraints.

**Exit criteria:** a demo aircraft can complete a controlled landing/taxi/stand/departure scenario in simulation mode.

## Phase 4 — Live hybrid tracking

- [ ] Evaluate ADS-B provider coverage around VISR.
- [ ] Implement provider adapters, rate limits, caching and source attribution.
- [ ] Normalize and display observed tracks.
- [ ] Add prediction/interpolation with staleness limits.
- [ ] Keep simulated traffic separate from live traffic.
- [ ] Add graceful behaviour for outages and missing fields.

**Exit criteria:** live targets display with timestamps and provenance; predictions and simulations are visually distinct.

## Phase 5 — Weather and flight information

- [ ] Parse METAR and expose observation time.
- [ ] Add forecast context from Open-Meteo where appropriate.
- [ ] Add fog, rain, snow, wind and day/night visual states.
- [ ] Add aircraft detail panel and flight board.
- [ ] Clearly distinguish published schedules, live observations and estimates.

**Exit criteria:** weather and flight information show source, timestamp and confidence.

## Phase 6 — Deployment and hardening

- [ ] Configure GitHub Actions for tests and static build.
- [ ] Deploy static frontend to GitHub Pages or serve it from the selected edge platform.
- [ ] Deploy backend/API separately.
- [ ] Keep secrets in backend environment variables.
- [ ] Add caching, rate limits, health checks and error handling.
- [ ] Test desktop, iOS Safari and Android browsers.
- [ ] Document setup, deployment, data sources and licensing.

**Exit criteria:** public application is reliable, responsive, documented and does not expose secrets.

## Initial milestone

Deliver Phase 1 as a verified 2D VISR airport map with runway, taxiway graph and civil stand geometry. This is the dependency for realistic routing and should precede detailed aircraft animation.
