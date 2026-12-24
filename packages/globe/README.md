# @game/globe

Everything about the map that must stay on the phone. Pure TypeScript, no React, no network, deterministic.

```ts
// placement ------------------------------------------------------------------------------------------------
interface PlacedGlobe { center: LatLng; radiusM: number; salt: string }      // salt = base64url of 16 random bytes
newSalt(random: (n: number) => Uint8Array): string
flavourOf(center: LatLng): number                                            // 0-63, from the 5 km cell; the only thing that leaves
encodeShare(globe: PlacedGlobe): string                                      // QR text "MB1:..." with a checksum, phone to phone only
decodeShare(text: string): PlacedGlobe | null

// map ------------------------------------------------------------------------------------------------------
buildGlobeMap(globe: PlacedGlobe, packs: AtlasPack[]): GlobeMap              // cuts and re-centres; metres, +x east, +y north
emptyGlobeMap(globe): GlobeMap                                               // no map available: a calm meadow with paths, fully playable
interface GlobeMap {
  globe: PlacedGlobe; radiusM: number; attribution: string
  roads: Array<{ c: RoadClass; p: number[] }>; parks: number[][]; water: number[][]; buildings: Array<{ h: number; p: number[] }>
  places: Place[]                                                            // every walkable cell with its opaque slot number
}
interface Place { slot: number; pos: Vec2; ring: Ring; well: boolean; spot?: SpotKind }
placesNear(map, pos: Vec2, radiusM: number): Place[]
personalPlace(map, player: Vec2, placeSeed: number): Vec2                    // 12-28 m away, walkable, never on a road
walkable(map, pos: Vec2): boolean

// who is around --------------------------------------------------------------------------------------------
interface Neighbour { key: string; pos: Vec2; ring: Ring; from: {kind:'wild';slot;window;ring} | {kind:'personal';id}; spawn: WildSpawn | PersonalSpawn; endsAt: number }
neighbours(map, state, content, clock, player: Vec2, viewM?: number): Neighbour[]   // wild ones not used yet + personal ones
interface WellPlace { key: string; pos: Vec2; at: {kind:'map';slot} | {kind:'walkby'}; restsUntil?: number }
wellsNear(map, state, now, player, viewM?): WellPlace[]

// walking --------------------------------------------------------------------------------------------------
class GpsWalker  { constructor(map, opts?); push(fix: { lat; lng; accuracyM; speed?; t }): WalkStep | null }
class StepWalker { constructor(map, start: Vec2, opts?); push(sample: { steps: number; headingDeg: number; t }): WalkStep | null }
class StrollWalker { constructor(map, start: Vec2); goTo(target: Vec2): void; tick(dtMs): WalkStep | null }
interface WalkStep { pos: Vec2; headingDeg: number; meters: number; ms: number; ring: Ring; outside: boolean; tooFast: boolean }

// 3D -------------------------------------------------------------------------------------------------------
buildMapModels(map, theme: RealmTheme, props: PropSpec[], opts): MapModels   // vertex-coloured GLB documents in chunks + prop placements
interface MapModels { ground: GlbDocument; chunks: Array<{ id: string; centre: Vec2; doc: GlbDocument }>; props: Array<{ id: string; pos: Vec2; yaw: number; size: number }> }
```

World axes in 3D: `x = east`, `z = -north`, `y = up`, one unit = one metre.
