// Airport landmarks are identified from the airport's own map data.
import { toXY } from './geo.js'

/** No manually authored landmarks until verified VISR coordinates are available. */
export const STATUE = undefined

/** Srinagar's tower is identified from its own OpenStreetMap name. */
export const ATC_TOWER = 'Srinagar Airport Air Traffic Control Tower'

/** No assumed terminal name for VISR. */
export const T2 = undefined

/** No fabricated landmarks are added to the airport map. */
export function addLandmarks(airport) {
        return airport
}

/** Fire station detection and vehicle placement. */
export const FIRE_STATION = /Rescue and Fire/i
export const FIRE_TENDERS = { count: 2, apart: 14, out: 12 }
const VIEW_UP = 172
const TENDER_TURN = 35

export function fireStand(airport) {
        const station = (airport.buildings ?? []).find((b) => FIRE_STATION.test(b.name ?? ''))
        if (!station) return undefined
        const ring = station.poly
        const n = ring.length - 1
        const mid = ring.slice(0, -1).reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0])
        const far = (a) => Math.hypot(a[0] - mid[0], a[1] - mid[1])
        const runway = (airport.runways ?? []).map((r) => r.line[r.line.length >> 1]).sort((a, b) => far(a) - far(b))[0] ?? [mid[0], mid[1] + 1]
        const walls = ring.slice(0, -1).map((a, i) => ({ a, b: ring[i + 1], len: Math.hypot(ring[i + 1][0] - a[0], ring[i + 1][1] - a[1]) })).sort((x, y) => y.len - x.len)
        const facing = (w) => ((w.a[0] + w.b[0]) / 2 - mid[0]) * (runway[0] - mid[0]) + ((w.a[1] + w.b[1]) / 2 - mid[1]) * (runway[1] - mid[1])
        const wall = walls.slice(0, 2).sort((x, y) => facing(y) - facing(x))[0]
        const along = [(wall.b[0] - wall.a[0]) / wall.len, (wall.b[1] - wall.a[1]) / wall.len]
        const centre = [(wall.a[0] + wall.b[0]) / 2, (wall.a[1] + wall.b[1]) / 2]
        let out = [-along[1], along[0]]
        if (out[0] * (centre[0] - mid[0]) + out[1] * (centre[1] - mid[1]) < 0) out = [-out[0], -out[1]]
        const D = Math.PI / 180
        const f = [1, -1].map((side) => [-Math.sin((VIEW_UP + side * TENDER_TURN) * D), -Math.cos((VIEW_UP + side * TENDER_TURN) * D)]).sort((a, b) => b[0] * out[0] + b[1] * out[1] - (a[0] * out[0] + a[1] * out[1]))[0]
        const at = (side, o) => [centre[0] + along[0] * side + out[0] * o, centre[1] + along[1] * side + out[1] * o]
        const half = ((FIRE_TENDERS.count - 1) / 2) * FIRE_TENDERS.apart
        return {
                spots: Array.from({ length: FIRE_TENDERS.count }, (_, k) => ({ at: at(k * FIRE_TENDERS.apart - half, FIRE_TENDERS.out), f })),
                pad: [at(-half - 10, 1), at(half + 10, 1), at(half + 10, FIRE_TENDERS.out + 10), at(-half - 10, FIRE_TENDERS.out + 10)],
        }
}