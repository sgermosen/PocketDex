# @game/globe

Everything about the map that must stay on the phone. Pure TypeScript, no React, no network, deterministic.

```ts
// placement ------------------------------------------------------------------------------------------------
interface PlacedGlobe { center: LatLng; radiusM: number; salt: string }      // salt = base64url of 16 random bytes
newSalt(random: (n: number) => Uint8Array): string
flavourOf(center: LatLng): number                                            // 0-63, from the 5 km cell; leaves the phone with a command
encodeShare(globe: PlacedGlobe): string                                      // QR text "MB1:..." with a checksum, phone to phone only
decodeShare(text: string): PlacedGlobe | null

// map ------------------------------------------------------------------------------------------------------
buildGlobeMap(globe: PlacedGlobe, packs: AtlasPack[]): GlobeMap              // cuts and re-centres; metres, +x east, +y north
emptyGlobeMap(globe): GlobeMap                                               // no map available: a calm meadow with paths, fully playable
globeMapSteps(globe, packs), meadowSteps(globe)                              // the same two with pauses: a phone goes on answering meanwhile
interface GlobeMap {
  globe: PlacedGlobe; radiusM: number; attribution: string
  roads: Array<{ c: RoadClass; p: number[] }>; parks: number[][]; water: number[][]; buildings: Array<{ h: number; p: number[] }>
  quiet: Array<{ x: number; y: number; r: number }>                          // circles around places that are not safe: nobody waits in them
  places: Place[]                                                            // at most one for each 70 m square, with its opaque slot number
}
interface Place { slot: number; pos: Vec2; ring: Ring; well: boolean; spot?: SpotKind }
placesNear(map, pos: Vec2, radiusM: number): Place[]
personalPlace(map, player: Vec2, placeSeed: number): Vec2                    // 12-28 m away on public ground; longer ways from gardens and big roads
walkable(map, pos: Vec2): boolean
isDry(map, pos: Vec2): boolean                                               // 5 m from water and in no quiet circle: for everything that children run to
quietSpot(globe, pos: Vec2, radiusM: number): { id: string; x; y; r }        // "not here" on the own phone, in the metres of its square. Never leaves the phone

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

![A globe from outside](../../docs/images/globe-island.webp)
![The same kind of map through the player's camera](../../docs/images/globe-player.webp)

## Using it

### Placement and map

- `packsFor(globe)` lists the ids of the region packs to download (zoom 12 tiles, 1-4 of them). Then `buildGlobeMap(globe, packs)`.
- `GlobeMap` is plain data. It may be kept as JSON on the phone, but nowhere else: it holds the place of the globe. The same globe
  and the same packs give exactly the same map on every phone, in Hermes and in Node, whatever the order of the packs.
- Cutting the map takes some tenths of a second for 800 m on a phone and more than a second for a dense city of 2 km: do it behind
  a curtain and keep the result.
- Broken shapes in a pack are skipped one by one. A region with fewer than 8 places (open sea, desert) becomes the meadow, and so
  does `buildGlobeMap(globe, [])`. `emptyGlobeMap()` works without a placed globe.
- `encodeShare` is for a QR image on the screen of one family phone and the camera of another. It holds the position: never send,
  log or store it anywhere else. `decodeShare` returns `null` for everything that is not a whole, undamaged code.
- Parks and water: counter-clockwise outline = area, clockwise = hole, no overlaps. Fill them with the even-odd rule or by winding.

### Who is around

- `neighbours` and `wellsNear` remember where personal creatures stand, per `GlobeMap` object. Keep one object and do not copy it.
- `Neighbour.hidden`: "snowfall" globes, draw a small heap of snow until the player is close. `Neighbour.windy`: it has drifted a
  few metres this half hour.
- `WellPlace.at` and `Neighbour.from` go into the commands as they are. Of a place only the slot, its ring and "well or not" may leave the
  phone ([ADR 003](../../docs/adr/003-position-stays-on-the-phone.md)).

### Walking

| Walker | Options | Notes |
|---|---|---|
| `GpsWalker(map, { maxAccuracyM })` | fixes worse than 35 m are ignored by default | pass `speed` when the system has it: counting gets much better |
| `StepWalker(map, start, { ageBand, strideM, total })` | `strideM` = measured step length, `total: true` for a pedometer with a running total | slides along houses and shores, turns round softly before the edge |
| `StrollWalker(map, start)` | `route` = the way ahead for a dotted line, `stop()` | uses paths and pavements, is on the carriageway only to cross it; stands still when no way leads there |

Send `meters` and `ms` of every step with `meters > 0`. Both are 0 while standing, in vehicles and after jumps. `pos` is calm while
the phone lies on a table, so it can be drawn as it is.

`GpsWalker` is made for one position every one or two seconds and gets along with one every 20 seconds, and with systems that keep
quiet until the phone has moved some metres. `null` means "nothing has changed": the fix was poor, late or doubtful. The first metres
of a walk come after about ten seconds, when it is sure that somebody walks, but then with all metres since the first step. It
prefers to count too little: positions that hop between radio masts, a tunnel, a ride and a phone on a table count nothing, and
with poor positions (accuracy above 25 m) and no measured speed a third of the way or more is missing.

### The 3D map

`buildMapModels` does everything at once (tests, tools). On a phone use the generator: every step takes a few milliseconds, the
closest chunks come first.

```ts
const steps = mapModelSteps(map, theme, realm.props, { focus: player.pos, splitGlow: true });
function work() {                                   // call it in every idle moment
  const until = performance.now() + 5;
  while (performance.now() < until) {
    const { value: step, done } = steps.next();
    if (done) return;
    if (step.kind === 'ground') show('island', step.doc);
    if (step.kind === 'chunk') show(step.chunk.id, step.chunk.doc, step.chunk.glow);   // replaces the older one
    if (step.kind === 'props') props = step.props;
  }
  requestAnimationFrame(work);
}
```

- After about 60 m of walking start it again with `shown: chunksOnScreen`: only the few chunks that need more or fewer details come
  back. The island and the props stay. Let the first run finish, or ask `propPlacements(map, realm.props)` yourself.
- Every document stands at its place in the world: show it at `[0, 0, 0]`. `centre` is only for distances.
- Budget: at most 25,000 triangles in a chunk of 256 m and 150,000 together. `maxTriangles` and `detailM` (default 170 m) make it
  cheaper for weak phones.
- Two materials: `map` follows the light, `glow` (windows) shines by itself. `splitGlow` puts the windows into `chunk.glow` for
  engines that give a whole file one material. `unlit` bakes the sunlight into the colours, for drawing without lights.
- Nothing lies in the same plane as something else, but the steps are only centimetres: keep the near plane of the camera at 0.5 m
  or more, or scale the world down, when you look farther than 300 m.
- `heightAt(map, pos)` is the height of the ground for figures, creatures and wells. Wells stand in the middle of a level round
  place with a radius of 3.7 m.
- `hillsWidth(radiusM)` tells how far the hills reach beyond the edge of the globe: for a camera or a glass dome around all of it.
- Props: `size` is the height in metres, `y` the ground (or roof, or water) below, `yaw` the turn in degrees, counter-clockwise
  around the y axis; a model with yaw 0 looks south (+z). On the pavement the front looks to the street, on the edge to the middle
  of the globe. There are about 210 props per square kilometre: show only the ones around the player.
- Snowy themes (`particles: 'snow'`) get white roofs, parks and trees. Ways, water and roofs always differ enough from the ground;
  `test/look.test.ts` checks it for every globe of the game.

## Inside

| Folder | What |
|---|---|
| `src/placement.ts`, `src/slots.ts` | salt, share code, flavour; the permutation from map cells to slot numbers |
| `src/geometry` | lines, outlines, joining of broken and overlapping outlines |
| `src/map` | region packs to map, places, wells, personal places, invented meadow, heights |
| `src/around.ts` | neighbours and wells |
| `src/walk` | the three walkers |
| `src/models` | distance fields, contours and slopes, houses, plants, island, budget and level of detail |

Coordinates are rounded to 1/256 m where they come in, and positions are calculated with plain arithmetic and square roots only,
because sines and `Math.hypot` may differ in the last digit from phone to phone (`exact` and `hypot` in `src/geometry/lines.ts`).
