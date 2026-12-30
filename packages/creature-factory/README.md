# The creature factory

Turns small recipes (`packages/content/looks/**/*.json`) into finished 3D models: geometry, painted skin, eight faces, a skeleton, eight
animations, a studio portrait and a silhouette for the Mist. It runs on a developer's computer or in CI, never on a phone.

- **You want to make a creature:** read `packages/content/looks/README.md`. You need nothing from this file.
- **You want to change the factory:** read on.

## Commands

```bash
npm run build -w @game/creature-factory                    # everything that has changed, into build/assets
npm run build -w @game/creature-factory -- --only=flaplet,snoozle --kind=creatures --jobs=2 --no-portraits
npm run looks:check -- flaplet                             # what is wrong with a recipe, or with all of them, without a browser
npm run preview -w @game/creature-factory -- flaplet,snoozle [--card] [--near] [--angles] [--clips] [--size 384] [--out /tmp/look.png]
npm run preview -w @game/creature-factory -- --globe cozy-hollow   # the finished stickers of a globe or festival
npx tsx tools/contact-sheet.ts all.png --size 60 --columns 23         # everybody in one picture: twins and likenesses are only seen there
npm run vocabulary -w @game/creature-factory -- paint knit,gingham --out /tmp/words.png   # draws words of the recipes
npm run vocabulary -w @game/creature-factory               # all pictures of packages/content/looks/vocabulary
npm run reference -w @game/creature-factory                # the tables in the artists' guide
npm run tidy -w @game/creature-factory -- flaplet          # one part per line
npx vitest run --project creature-factory
node tools/bundle-assets.mjs                               # core pack and sounds into apps/mobile
```

`build` ends with exit code 1 when a recipe has an error. The broken recipe is reported and left out, everything else is built.

## From recipe to file

| Folder | What happens there | Runs in |
|---|---|---|
| `src/look` | types of a recipe, every word it may use with its default, inheritance, the generated reference | Node, browser |
| `src/geometry` | grids of points (`Patch`): balls, lathes, tubes, slabs, sheets; deformers; ray casts; soft shadows | Node, browser |
| `src/kit` | 126 accessories. Each one is a function from arguments to simpler parts; `Fit` measures the body for it | Node, browser |
| `src/assemble.ts` | puts everything in its place, finds the detail that fits into the budget | Node, browser |
| `src/budget.ts` | **every limit of a model, in one place**: triangles, pixels, bytes | Node, browser |
| `src/check` | errors and warnings for artists: words and names (`check`, `names`), what lies or stands wrong (`inspect`), what a face loses, at rest and in the album (`face`, `raster`), every movement as the file gets it (`moving`), how fine and how sharp it gets (`cost`), what somebody has decided about (`decided`); comparison of outlines | Node, browser |
| `src/paint` | colours, finishes, patterns, relief, eyes, mouths, all drawn on a 2D canvas | browser |
| `src/bake` | packs the painted parts into one skin, faces into one sheet; encodes pictures | browser |
| `src/rig` | joints, springs, clips and tricks, sampled 24 times per second. `perform.ts` is everything that a model does, exactly as its file gets it: the greeting arm (`greeting`), nobody below the ground (`ground`, `reach`) | Node, browser |
| `src/export` | one `GlbDocument` for `@game/glb` | browser |
| `src/page` | the program inside the browser page; the only place that uses Three.js (portraits and previews) | browser |
| `src/node` | command line, browser pages, cache, index, packs, signature | Node |

The browser is Chromium through Playwright, because its canvas is a good painter and gives the same pixels everywhere. Several pages work at the
same time. **Everything is deterministic**: random numbers come from seeds, nothing asks for the time. The same recipe gives the same bytes on the
same version of Chromium.

`checkLook(json, id, { kind, find, tint })` from `src/index.ts` checks a recipe in Node without a browser.

### Adding a word

Kit parts, paints, finishes, eyes, mouths, outlines and sockets are tables. An entry declares what it is, its arguments with defaults and an example; types,
messages of the checker, the reference and the picture book follow from it. Afterwards run `reference`, `vocabulary` and the tests (they build every
example). New arguments of existing parts must keep old recipes as they are.

```ts
export const pebble = definePart({
  about: 'small flat stone, on the tip of the head unless it gets a place',
  place: { id: 'pebble' },
  args: { r: arg.number(0.1, 'radius'), c: arg.fade('#9aa3b8', 'colour') },
  example: {},
  make: ({ r, c }) => [{ shape: 'ball', sq: 2.6, r: [r, r * 0.6, r * 0.9], c, mat: 'stone' }],
});
```

## What is in a file

- One unit high, feet on `y = 0`, facing `+z`. `asset.extras` and `index.json` hold the height in metres, the bounds, the lengths of the clips and the
  places for hats (`head`), things to hold (`hand`) and backpacks (`back`), each with the joint it follows.
- Meshes: `toy` (all solid parts, one material), `clear` (glass and gel, only when used), `decals` (freckles, stamps) and one mesh per expression:
  `face-open`, `-blink`, `-happy`, `-sad`, `-grumpy`, `-asleep`, `-wow`, `-talk`, and `-wink` for who winks as a trick. Every clip says for every face at its first and its last moment
  whether it is there. The scale of a face is 1 or 0.001, and the old value stands once more a thousandth of a second before each change, because the engine shows only the first and the last of many `STEP` keys.
- Pictures: `color` (JPEG, soft shadows and blush painted in), `surface` (PNG: roughness and metal), `relief` (normals, only for knit, cloth, wood and
  the like), `glow` (only for lights), `face` (PNG with transparency).
- Vertices: position, normal, texture coordinate as floats; colour, joints and weights as bytes. At most 12 joints.
- Clips: `idle`, `misted`, `walk`, `sleep`, `talk` are loops; `happy`, `trick`, `wave` start and end in the pose in which `idle` begins, because the engine does not blend
  clips. `misted` depends on the mood of the species, `trick` on its signature trick. Props have `idle` when something moves on them, otherwise neither joints nor clips.

| | Goal | Error |
|---|---|---|
| Triangles of a creature, prop, wearable, without the faces | 7,000 / 3,600 / 2,200 | |
| with all eight expressions (about 2,000 for one face) | 9,000 | 12,000 |
| File | 300 KB smooth, 430 KB with knit or cloth | 500 KB |
| Joints | 12 | the thirteenth stands still (warning) |

**Over the budget everything gets coarser**, but not everything alike (`geometry/profile.ts`): small parts first (`tuneQuality`), then the rows of rounded edges and the ends of tubes (`roundings`), and the points of an outline last, because corners there are what everybody sees. The number behind every `ok` of
`looks:check` is the share of detail that was left, below 30 % it warns and names the parts that cost most.

Geometry is two thirds of a file, because the engine wants floats and reads no compression. `gzip` halves a file: a web server that sends `.glb` with
`Content-Encoding: gzip` saves half of every download, the app gets the same bytes.

## What the ViroReact engine can do

Tried with the WebAssembly build of the same C++ renderer (`@reactvision/viro-web-renderer` 1.5.2, ViroReact 3.6) and read in its sources. Not yet seen on
phones.

**Works:** skins with up to 192 joints, joints and weights as bytes, normalised colours, named clips, linear and cubic key frames, normalised 16-bit rotations, scale channels on
bones (squash and stretch) and on meshes (switching faces), base colour, metal and roughness, normal, occlusion and emissive textures, opaque, cut-out and blended materials,
`doubleSided`, unlit, JPEG and PNG, transparent meshes sorted by distance, morph targets (not used here).

**Does not work, or differently than one would expect:**

| What | What we do about it |
|---|---|
| Compression and quantisation extensions, WebP or KTX2 inside of a GLB | plain glTF 2.0 |
| Position, normal and texture coordinate must be floats | floats |
| The green channel of normal maps is read upside down | `bake/skin.ts` writes it that way round. **Other viewers show dents instead of bumps**; the preview turns it back |
| Tangents in the file are ignored and made again from the texture coordinates | every triangle keeps an area in the texture, also in plain colours |
| Half transparent pixels get darker while HDR is on (opacity *a* multiplies by 1 - a + a²) | blush and eye shadow are painted into the skin, stickers have crisp edges, `jelly` and `gauze` are opaque, only `glass` and `gel` are transparent |
| Reflections on glass are as faint as the glass | highlights are painted on it, the rim is denser than the middle |
| No clear coat, sheen, transmission or emissive strength | finishes are made of roughness, relief and painted light |
| Metals are nearly black without surroundings | the app sets an environment picture (HDR, 256 x 128 is enough) |
| Clips are not blended | all clips start and end close to the same pose |
| Of many `STEP` keys only the first and the last are shown | every key is `LINEAR`, with the old value once more just before each change of a face |
| What a clip does not mention stays where the clip before was cut off | faces and the joints that carry them are in every clip; other joints that do not move are left out |
| Scale 0 breaks normals | hidden faces have the scale 0.001 |
| Mirrors below a roughness of 0.06 flicker | 0.06 is the smallest |
| Transparent meshes throw full shadows | glass is used for small parts only |

Light that looks like the portraits: an HDR picture of a soft studio at 0.9, an ambient light of about 150 and one directional light of about 1,100 with
soft shadows. A file loads in 80 to 350 ms in the software renderer.

## Cache, packs and signature

- `build/assets/index.json` remembers for every model a hash of its complete recipe, its options and the program. Unchanged models are not built again. Finished work is written
  down every ten seconds, so an interrupted build goes on where it stopped. `build/cache` only holds the memory of the checker.
- **Another computer draws other bytes.** Compared on 30 December 2026 (T-221): 74 models that were made from exactly the same recipe, options and program, once on an Intel Xeon at 2.10 GHz without a name and once on a Xeon 6975P-C of GitHub. 64 of the `.glb` files were the same, 10 were not; of the
  portraits not a single one, of the shapes in the Mist 46 of 74. Nobody sees the difference, but a phone knows files by their hash and would load them all once more.
- **So a real release starts with the files that phones already have.** `tools/last-release.mjs` copies them out of the image of the last published version into `build/published`. A model whose recipe, options and program are still the same is taken from there, byte for byte, also when
  GitHub's cache has another one (`keep` in `src/node/output.ts`). Only what has changed is built. The last lines of the build say how many there were of each kind: `0 built, 456 unchanged (456 from the published version)`. The apps are built after the server and take over from its very
  version, so what they bring along is what the server has. On your own computer that folder does not exist, and nothing is different.
- `build/assets/manifest.json` is a `SignedManifest` with the packs: `core` (first globe, starters, wearables, shared props, wells without a globe), one pack per later globe, one per
  festival. A prop that stands in several globes is part of `core`. `createdAt` only changes with the content, because the app refuses lists that are older than the last one,
  unless their `version` and so all their files are the same. A real release always gets a new `createdAt` (`.github/workflows/assets.yml`).
- The list is signed with Ed25519. `ASSET_SIGNING_KEY` holds the 32 secret bytes in base64 (or a PEM text); without it a development key is made once in
  `.data/asset-signing-key.txt`. The public key is part of `index.json`, `tools/bundle-assets.mjs` builds it into the app. **An app only accepts packs that were
  signed with the key it was built with**, so releases and the server must use the same one:

```bash
node -e "console.log(crypto.randomBytes(32).toString('base64'))"   # a new ASSET_SIGNING_KEY
```
