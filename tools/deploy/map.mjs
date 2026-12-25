// Build the VISR airport map from OpenStreetMap geometry.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { owner, verifier } from '../insights/key.mjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

const airport = JSON.parse(
        readFileSync(path.join(root, 'data/osm-airport.json'), 'utf8')
)

// VISR uses its actual OSM stands and taxiway connections.
// No Bengaluru X-Plane overlay, stand calibration or docking guidance.
airport.dockingGuidance = []

mkdirSync(path.join(root, 'worker/build'), { recursive: true })

writeFileSync(
        path.join(root, 'worker/build/owner.json'),
        JSON.stringify({ verifier: verifier(owner()) })
)

const out = JSON.stringify(airport)

writeFileSync(path.join(root, 'worker/build/airport.json'), out)

console.log(
        `VISR airport map: ${(out.length / 1024).toFixed(0)} KB; ` +
        `${airport.runways.length} runways, ${airport.taxiways.length} taxiways, ` +
        `${airport.buildings.length} buildings, ${airport.stands.length} stands`
)