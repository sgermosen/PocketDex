# How to make a Brumigo

Every creature of the game is a **recipe**: one small JSON file with a body, a face and a few parts. The creature factory turns it into
an animated 3D toy: it paints the colours, bakes soft shadows, builds eight expressions, adds bones and animates idle, happy, misted, trick,
walk, sleep, talk and wave. You never draw a polygon and you never animate a frame. You decide **who this is**.

| Folder | What | File name |
|---|---|---|
| `creatures/` | the Brumigos | the species id, for example `flaplet.json` |
| `props/` | things in the world: wells, lamps, trees | the prop id |
| `avatar/` | things the player wears | the id of the wearable |
| `briefs/` | one paragraph per creature: read yours first | the globe or the festival |

```bash
npm run looks:check -- flaplet                              # what is wrong, in a second and without a picture
npm run preview -w @game/creature-factory -- flaplet --card  # everything that has to be judged in one picture
npm run preview -w @game/creature-factory -- flaplet --near  # between its family and its neighbours in the album
npm run preview -w @game/creature-factory -- --globe cozy-hollow   # everybody who is finished there
# up to 12 recipes from the front on one sheet, with name, numbers and warnings
npm run preview -w @game/creature-factory -- flaplet,snoozle
#   --angles   front, from the left, side, back, from above
#   --clips    key moments of all animations
#   --size 512 larger pictures
#   --out /tmp/look.png   somewhere else than build/preview/<first id>.png
```

The first call on a new computer takes half a minute, because it learns the outlines of all the others.

`flaplet` finds `creatures/flaplet.json`. The path of any other file works, too. The picture shows the exported file, exactly what the phone gets.

The guide is short, the [reference](#reference) behind it is long: read the first half once, search the second half for the word you need.

**Contents:** [What good looks like](#1-what-good-looks-like) · [From brief to recipe in ten minutes](#2-from-brief-to-recipe-in-ten-minutes) ·
[Space](#3-space) · [Bodies](#4-bodies) · [Placing things](#5-placing-things) · [Colour](#6-colour) · [Finish and paint](#7-finish-and-paint) ·
[Faces](#8-faces) · [Movement](#9-movement) · [Families](#10-families) · [Limits](#11-limits-and-messages) · [Props and wearables](#12-props-and-wearables) ·
[Mistakes everybody makes once](#13-mistakes-everybody-makes-once) · [Before you hand it in](#14-before-you-hand-it-in) · [**Reference: every word**](#reference)

---

## 1. What good looks like

Think of a **designer vinyl toy that somebody would put on a shelf**: big calm shapes, generous rounding, three materials that are fun to touch, a face
you want to talk to and one joke. Not a cartoon sticker, not a detailed statue.

1. **One idea, readable as a black shape.** Cover the picture with your thumb until only the outline is left: still that creature? An umbrella that is a duck,
   an alarm clock that sleeps. If the outline is a ball with ears, start again.
2. **The object is the body.** Never put a mug *on* a creature: the mug *is* the creature. Its handle is a tail, its lid is a hat, its steam is hair.
3. **Big, middle, small.** One big shape (60 % of the picture), two or three middle ones, a handful of small ones. Leave calm areas: they make it look expensive.
4. **The face is the most important square centimetre.** Large dark eyes, low on the head, far apart. Nothing in front of them, nothing busy next to them.
5. **Personality comes from asymmetry.** A tilted head, one folded ear, a crooked hat, one bigger eye. Perfectly symmetrical looks like a machine.
6. **Contrast of materials.** Matte next to shiny, wool next to ceramic. Two or three finishes, not six.
7. **Four or five colours**, one of them dominant (the first tint of the species), one small accent far away from it on the colour wheel. No pure black, no pure grey, no neon.
8. **The funny detail** is small and comes last: a sock in the boot, a stamp on the hat, toothpaste foam.
9. **The feeling shows in the body too.** A shy one looks out from under something. A grumpy one is wide and low. A silly one leans.
10. **It is new.** No existing character, toy, brand or logo, also not "a bit like". No letters and no words on the model (the game speaks many languages: use the
    paint `lines` for writing nobody can read). No weapons, no blood, no smoking, no skulls. Mist is silver-blue and belongs to the app, not to your recipe.

At most a third of a globe looks like animals. The rest are objects, food, weather and things nobody has seen before.

Open the finished ones before you start, picture and recipe side by side: `sockrates`, `cocoamoo`, `snoozle`, `fortling` in `creatures/` and the 22 in
`packages/creature-factory/examples/`, for example `toastowl` (a flat body), `hosenail` (a creature that looks to the side), `tumblestack` (three characters),
`umbrellow` (stands on one leg), `grandmoth` (wings), `mixtabby` (a machine), `wickling` (a family member written as a difference).

---

## 2. From brief to recipe in ten minutes

The brief: *Flaplet was born from the first pancake, the one that never looks right. Silly. Trick: a backflip.*

**Minute 1: the outline.** A pancake is a disc, and a disc is boring. The joke is that it went wrong: lopsided, a second small one has run away at the side and got burnt, and a bit of
batter has become an arm. That is the outline and the character at the same time.

**Minute 2: the body.** A flat thing with an own outline is a `slab`. `out` is a list of corners `[x, y, rounding]` between -0.5 and 0.5. `side` is the pale edge.

```json
{ "id": "body", "shape": "slab", "at": [-0.02, 0.7, 0], "out": [[0, -0.5, 0.22], [0.3, -0.42, 0.22], "..."],
  "size": [1.2, 1.08], "depth": 0.25, "bevel": 0.1, "puff": 0.05, "c": "b", "side": "a" }
```

**Minute 3: the face.** `"face": { "eye": "round", "mouth": "tongue" }` already works: the factory measures the body and finds the place. Look at it with the preview, then make it
yours: one eye smaller (`odd`), ink in a very dark brown instead of black, laughing with the mouth wide open. Has your body a bite, a hole or a slant? Then say yourself where the face goes, with
`y`, `gap` and `eye.size`: `kneezer.json` is an example.

**Minute 5: limbs from the kit.** `{ "use": "foot", "c": "a" }` stands under the body by itself. The arm exists only once (`"mirror": false`), the other one is the batter:
a `tube` with a path, two joints (`"chain": 2`) and a movement (`dangle`).

**Minute 7: the topping.** Two blueberries are a `ball` each, their juice is a short `tube` with the finish `jelly`. Blue, because everything else is golden: butter would make it look like toast.
The berries get `["hopper", 0.6]`: they are thrown up when the pancake jumps.

**Minute 8: surface.** A soft cloud of colour (`spray`) makes it look baked, `spots` and `speckle` add the pores, the deformer `lump` takes away the last perfect line.

**Minute 9: look from all sides** (`--angles`) and at the movement (`--clips`). The berries had hovered, the small pancake did not touch the big one: fixed.

This is the complete recipe:

<!-- reference: walkthrough -->
```json
{
  "id": "flaplet",
  "name": "Flaplet",
  "memory": "The first pancake never looks right. It tastes best.",
  "pal": { "a": "#ffefc2", "b": "#f3c56c", "c": "#a9571f", "d": "#4a5fb0", "e": "#cf8436" },
  "mat": "vinyl",
  "yaw": -14,
  "parts": [
    {
      "id": "body", "shape": "slab", "at": [-0.02, 0.7, 0], "rot": [-6, 0, 4],
      "out": [
        [0, -0.5, 0.22], [0.3, -0.42, 0.22], [0.47, -0.2, 0.22], [0.46, 0.08, 0.22], [0.34, 0.36, 0.22],
        [0.06, 0.47, 0.22], [-0.24, 0.46, 0.22], [-0.44, 0.26, 0.22], [-0.5, -0.04, 0.22], [-0.4, -0.34, 0.22]
      ],
      "size": [1.2, 1.08], "depth": 0.25, "bevel": 0.1, "c": "b", "side": "a",
      "paint": [
        { "p": "spray", "c": "e", "at": [0.5, 0.5], "r": 0.55, "a": 0.35 },
        {
          "p": "spots", "c": "e",
          "at": [[0.14, 0.5, 0.06], [0.6, 0.12, 0.07], [0.86, 0.3, 0.06], [0.66, 0.84, 0.06], [0.36, 0.84, 0.05]],
          "wob": 0.4, "a": 0.6
        },
        { "p": "speckle", "cs": ["e", "c"], "n": 36, "r": [0.007, 0.02], "a": 0.5 }
      ],
      "deform": [["lump", 0.045, 1.5, 11]], "puff": 0.05
    },
    {
      "id": "runaway", "shape": "slab", "at": [0.53, 0.4, -0.03], "rot": [0, 0, -20], "out": "circle",
      "size": [0.44, 0.4], "depth": 0.19, "bevel": 0.08, "puff": 0.04, "c": "c", "side": "a",
      "paint": [{ "p": "spray", "c": "b", "at": [0.25, 0.2], "r": 0.2, "a": 0.9 }], "deform": [["lump", 0.03, 2.5, 4]]
    },
    {
      "id": "batter", "shape": "tube", "r": [0.12, 0.075, 0.06, 0.09], "c": ["b", "a"], "chain": 2,
      "wave": ["dangle", 10, 0.6],
      "path": [[-0.52, 0.72, 0.02], [-0.72, 0.62, 0.04], [-0.8, 0.42, 0.06], [-0.81, 0.22, 0.08]]
    },
    { "use": "arm", "mirror": false, "len": 0.32, "r": 0.07, "c": "a", "up": -30 },
    { "use": "foot", "c": "a", "x": 0.24 },
    {
      "id": "jam", "shape": "tube",
      "path": [[-0.24, 1.22, 0.02], [-0.27, 1.2, 0.13], [-0.28, 1.1, 0.175], [-0.28, 1, 0.18]],
      "r": [0.08, 0.07, 0.048, 0.062], "c": "d", "mat": "jelly"
    },
    {
      "id": "berry", "at": [-0.22, 1.29, 0.02], "move": ["hopper", 0.6],
      "parts": [
        { "shape": "ball", "r": 0.115, "at": [0, 0.02, 0], "c": ["d-10", "d+10"], "mat": "gloss" },
        { "shape": "ball", "r": 0.09, "at": [0.17, -0.03, 0.02], "c": ["d-10", "d+6"], "mat": "gloss" },
        { "use": "star", "at": [0, 0.115, 0.03], "rot": [-60, 0, 0], "size": 0.1, "c": "d-18", "mat": "matte" }
      ]
    }
  ],
  "face": {
    "y": 0.68, "gap": 0.46, "eye": { "kind": "round", "size": 0.17, "odd": 0.76, "ink": "#4a2412", "glow": "#e08a3a" },
    "mouth": "tongue", "happy": "laugh", "mouthSize": 0.12, "x": -0.02
  }
}
```
<!-- end -->

---

## 3. Space

- **x** goes to the right *of the picture*, **y** up, **z** towards the viewer. The ground is `y = 0`. Everything stands on it.
- A body is about **1 unit wide and 1 unit high**. In the end the figure is scaled to its height in the game, so only proportions count.
- `rot` is `[nod, turn, roll]` in degrees: *nod* + = the top comes towards you, *turn* + = the front turns to the right, *roll* + = the top tilts to the left.
- With `"mirror": true` a part is built on the right and copied to the left. The ids get a letter: `earR` is on the right side of the picture, `earL` on the left. Inside a group the middle of the
  group is the mirror, so the ears of a head that stands aside stay on that head. A part on a socket (`on`) is always mirrored at the middle of the creature.
- The order of `parts` matters: a part can only sit on something **above** it in the list. Body first, then muzzle and other big shapes, then what it wears, then limbs.

## 4. Bodies

Start with one of these. The part called `"id": "body"` is the one that kit parts measure and that breathes and bends.

| You want | Take |
|---|---|
| Round, soft: fruit, animals, pebbles, cushions | `ball` with `r: [x, y, z]` and `sq` (2 = ball, 3 = pebble, 5 = soft box) |
| Anything a potter could turn: mug, bottle, bell, lamp, candle, bean, egg, bauble | `lathe` with a profile. **The best shape for bodies** |
| Flat things with a front: bread, book, cassette, leaf, star, clock, kite | `slab` with an outline. Own corners must all be visible from the middle of the shape, or it folds over |
| Long things that bend: snake, slide, banana, snail neck, sock | `tube` with a path |
| Fluffy masses: wool, cloud, foam, broccoli | `fluff` |
| Two parts, head and torso | the head is `"id": "body"`, below it a second shape with `"id": "torso"`: arms, scarves and tails then grow on the torso |

A **lathe profile** is the outline of the right half from bottom to top: `[radius, height, rounding]`. Start and end with radius 0 to close it.

```json
{ "id": "body", "shape": "lathe", "c": ["b", "a", 0.0, 0.7],
  "prof": [[0, 0.1], [0.4, 0.1, 0.15], [0.5, 0.5, 0.3], [0.34, 1.0, 0.25], [0, 1.04]] }
```

- Generous rounding (0.15 to 0.3) looks like vinyl. Sharp corners (below 0.03) look like a cheap render: only for lids, bottle necks and rims.
- `"smooth": true` draws one flowing curve through all points: pears, drops, ghosts.
- `sec` changes the view from above: 2 = round, 5 = soft square (tins, milk cartons, books). `stretch: [1, 0.7]` makes it flat like a cushion.
- `flute` presses ribs into it: pumpkins, cupcake paper, curtains, jelly.
- **Deformers** are applied after that and make it alive: `["bend", 15, "z"]`, `["lump", 0.03, 2]`, `["taper", 0.8]`, `["sit", 0.1]`. `dent` only presses into the front half of a part (`z` above 0).
- A `ball` with two values for `sq` looks square from the front. For a round face on a flat body take a `lathe` that lies on its back: `"rot": [90, 0, 0]`.
- A `slab` fills every bay of its outline: a crescent becomes half a moon. Take `cutout`, or `{ "use": "moon" }`.
- `flute` fades out towards both ends of the part. `from` below 0 and `to` above 1 bring the ribs up to the rim.

A good body has a **flat place for the face** (large radius between the eyes) and it is not wider than 1.4 times its height, or it gets tiny on the card.

## 5. Placing things

Three ways, from easy to exact:

1. **Say nothing.** Most kit parts know where they belong and fit any body: `{ "use": "bow" }`, `{ "use": "headphones" }`, `{ "use": "arm" }`. Always try this first.
2. **Name a socket** (a place on the skin): `"on": "ear"`. The part stands on the skin with its foot, `+y` points away from the body.
   Refine it: `"on": { "at": "horn", "sink": 0.04 }` (deeper), `{ "az": 120, "el": 30 }` (around and up: `az` 0 = front, 90 = right, 180 = back; `el` 90 = top, 0 = middle),
   `{ "az": 90, "y": 0.8 }` (right side, at 80 % of the height), `"p": "hat"` (on the part `hat` instead of the body).
   `at` and `rot` then move and turn it from there, `"upright": 1` keeps it vertical, `"out": 0.05` holds it off the skin.
3. **Write coordinates**: `"at": [0.3, 1.1, 0.2]`. Necessary for own shapes; take the numbers from the front and the side view.

`parts` makes a group with its own origin: move, turn or animate it as one thing. In `"holds"` of an arm the hand is at `[0, len, 0]`:

```json
{ "use": "arm", "mirror": false, "len": 0.36, "holds": [{ "use": "tool", "kind": "spoon", "at": [0, 0.36, 0.04] }] }
```

Let parts **sink into each other by 0.02 to 0.05**. A gap of a hair looks broken, an overlap looks sculpted.

## 6. Colour

The palette gives letters to colours; everything else refers to them. That is how a festival version changes in one line. It always needs `a` and `b`: many kit parts use them when you name no colour.

| Write | Means |
|---|---|
| `"a"` | the letter from `pal` |
| `"a+20"`, `"a-15"` | 20 % lighter, 15 % darker (richer, never grey) |
| `"a*b30"` | 30 % of `b` mixed into `a` |
| `["a-8", "a+10"]` | soft fade from the lower to the upper end of the part |
| `["a", "b", 0.4, 0.9]` | the fade happens between 40 % and 90 % |
| `"#f2b14c"` | works everywhere, but a letter is better |

- `a` is the main colour. It should be close to the **first tint of the species** (the colour of its card), `b` to the second. The checker compares them.
- Nearly every body looks better with a **slight fade**, darker below: `["a-6", "a+6"]`.
- Dark parts are deep colours (`#33202c`, `#26304f`, `#4b2b2b`), never `#000`. White parts are cream, ice or rose (`#fff4e6`), never `#fff`.
- Colours next to each other need a clear difference in **brightness**, not only in hue. Squint: do head, hat and belly still separate?
- A shiny front that looks a little upwards mirrors the lamp as a white spot, often in the middle of the forehead. Nod the head a few degrees, or take a calmer finish.
- The picture on the card stands on many backgrounds: a pale creature needs a strong second colour somewhere at its outline.

## 7. Finish and paint

`mat` is the material. Set one for the whole recipe (`"mat": "vinyl"` when left out) and a few exceptions. `knit`, `cloth`, `flock`, `wood`, `stone`, `wax` and `paper` have real relief.
`glass` and `gel` are the only transparent ones: use them for one part, with something inside. `jelly` looks like water and is not transparent, which is cheaper and prettier.

`paint` is a list of layers on the skin, the last one on top. Positions are `[u, v]`: `u` runs once around the part (**0.5 is the front**, 0 and 1 meet at the back), `v` from bottom (0) to
top (1). On flat parts `u` runs from left to right. Sizes are in units, so a dot stays round.

```json
"paint": [
  { "p": "bands", "c": "b", "at": [[0.2, 0.3]] },
  { "p": "oval", "c": "a+40", "at": [0.5, 0.35], "r": [0.14, 0.22] }
]
```

- One pattern per creature is plenty. Large and few beats small and many: at 5 cm on a phone, fine patterns turn into dirt.
- `bands` on the part itself (not in `paint`) gives perfectly crisp rings for free: `"bands": [[0.3, 0.36, "b"]]`.
- **Sharp or blurred?** All painted parts share one picture. The more of them there are and the larger they are, the blurrier all of them get: `looks:check` says how sharp yours are and warns below 70 %. Leave paint away where nobody sees it, take `bands`
  instead of painted rings, give the part with the finest pattern `"density": 1.5` and large plain ones 0.6.
- **Light:** `glow` 0.9 is a lamp, 0.7 is seen on every colour. `ember` (0.42) is only a seventh of the light of a lamp: right for coals, invisible on cream.
- `stripes`: `shift` moves the left edge of the first stripe. With a `slant` above 2 one end of the part stays without paint: take `bands`. `icons` have their size in units, and on a ball they get wider than high.
  Half a ball (`"half": true`) is painted around its middle, so `v` runs from the edge to the tip and rings at a height do not show.
- **Stickers** (`"stickers"` of the recipe) glue a picture to the skin without wrapping it around: a stamp, a plaster, a number of freckles.

## 8. Faces

The face makes 80 % of the charm. The default (leave everything out) is good; change it on purpose.

```json
"face": { "y": 0.62, "gap": 0.42, "eye": { "kind": "round", "size": 0.16, "ink": "#4a2412", "glow": "#e08a3a" },
          "mouth": "smile", "happy": "laugh", "sad": "wobble", "blush": "#ff9a86" }
```

- **Low and wide.** Eyes at or below the middle of the head. Their distance (`gap`, from middle to middle) is about 40 % of the width of the head and at least 2.4 times `size`. Low eyes look young.
- **Size**: 0.13 to 0.2 on a head that is one unit wide. Below 0.1 only for the kind `bead`, on purpose.
- `ink` is a very dark tone of the creature's own colour. `glow` is the light in the lower half of the eye: a warm or a surprising colour. It is what makes the eyes alive.
- The mouth sits close to the eyes (`mouthY` about `-0.6 * size`), and is small. Closer = cuter.
- You choose the resting face. The factory makes the others: blinking, happy, sad, grumpy, asleep, surprised, talking. `happy`, `sad` and `calm` choose their mouths.
- The kind of eye is the character: `sleepy`, `stern`, `shy`, `brave`, `wise`, `dreamy`, `puppy`, `owl`, `button`, `led`... A grumpy one has `stern` eyes and a `flat` mouth, and one thing
  that gives away that it is nice.
- Beaks, trunks and snouts bring their own mouth: `"mouth": false`, or put the mouth below with `mouthY`.
- A face that runs over a muzzle needs both parts: `"on": ["body", "muzzle"]`.
- Eyes on stalks or bumps: `{ "use": "eyestalk" }` and `"on": ["eyestalk", "body"]`. One single eye: `"eyes": 1`. Several characters in one body: `"faces": [{ "on": "loafB", ... }]`.
- **Closed eyes** need colours too: the lids and the soft shade behind them come from the part on which the eye lies. Only where that part is painted in another colour say it with `skin`. On a dark part the lines of closed eyes, brows and thin mouths become light by themselves; `eye.chalk` chooses their
  colour. Do not make `ink` light for it: it is the pupil, too, and the creature looks blind.
- Brows, moustaches and glasses are parts. Whoever wears `{ "use": "brows" }` gets no painted brows when it is sad, grumpy or surprised. Brows that you built yourself need `"eye": { "shape": { "brow": false } }`, or there are two pairs.
- Glasses, brows, moustaches, freckles come **after** the face works without them.

## 9. Movement

Everything breathes, blinks, hops and sways by itself, and kit parts already know how to move: ears swing, tails wag, flames flicker. Add movement to **your own** parts when they would
move in real life: `"move": ["sway", 8, 0.5]` = 8 degrees, half a swing per second.

- A long soft part gets joints: `"chain": 3, "wave": ["sway", 7, 0.5]`. A cape, a tail, a scarf end.
- `cheer` and `droop` turn a part while the creature is happy or misted: `"cheer": [0, 0, 60]` lifts a wing.
- A part turns around its own origin. Put the origin where a real hinge would be, or say so with `pivot`.
- **12 joints are the limit.** Three belong to the body, a pair of arms needs two, a pair of feet two. Five are left for ears, tail and hat. The checker tells you which parts will stand still.
- `life` is the temperament: `{ "speed": 0.8, "hop": 0.2, "breath": 1.4 }` for a heavy one, `{ "speed": 1.25, "hop": 0.45 }` for a nervous one, `"breath": 0` for stone and metal.
  `"float": 0.2` lets it hover; it needs no feet then. Nothing of it ever gets nearer to the ground than that, except what is on the bone `ground`: slippers that stay behind, a light on the floor.
- `pose` is how it rests: `{ "head": [3, 0, -6] }` tilts the head. Always tilt the head a little. `{ "armR": [0, 0, 40] }` lifts one arm. A pose of the `root` does nothing: turn the parts.
- **You need not think of the ground and of the greeting.** Whoever leans, nods or sleeps is lifted or bends its tail before something gets into the ground. The first arm greets from wherever it rests; who holds it up already only waves. The checker plays all movements and says who hides its own face with a hand.
- `wag` doubles while the creature is happy or greets. For hands, hems and long tails take `flap` or `sway`.

## 10. Families

The same moment growing up: a crumb, a cookie, a birthday table. Not the same body in three sizes. Keep **one** thing in all of them (a stripe, a hat, a material) and change the outline every time.

When the next form really is a variation, write only what is different:

```json
{ "id": "wickling", "extends": "candelina", "pal": { "a": "#8fb7e8" },
  "parts": [{ "id": "sprinkles", "gone": true }, { "id": "flame", "size": 0.46 }, { "use": "star" }] }
```

Objects are merged, `null` removes a value, lists are replaced. Parts are matched by `id` (kit parts without one by their name): a known id changes that part, a new one is added.

## 11. Limits and messages

You do not count anything. The factory looks for the finest geometry that fits and tells you how fine it is and when something is wrong.

| Limit | Value | When you get there |
|---|---|---|
| Triangles of the body | 7,000, a thing 3,600 | everything becomes coarser: use fewer small parts. `scatter` with 60 balls costs more than the body |
| with all eight faces | 9,000 (12,000 is an error) | the second face costs 2,000 more |
| File | 300 to 430 KB (500 KB is an error) | many small parts and large painted areas cost most |
| Joints | 12 | see above |
| Parts | 160 | copies of `scatter` and `row` count |

`looks:check` ends with a line like `ok flaplet: 9,350 triangles at 121 % of the detail; most in body 2,010, footR 1,056, runaway 780`. **Below 60 % round things get corners, below 30 % it warns.** What helps, best first:

- Take away what nobody sees: the inside of a barrel, the bottom of a pot, a ring below pebbles. A `lathe` may start and end in the air when something covers its ends.
- Fewer and larger copies: 9 pebbles look better than 13. Every `ball`, however small, costs at least 36 triangles, a `tube` 72.
- Every rounded corner of a `lathe` costs one to five rows around the whole part. Give a rounding of 0 to corners that are hidden.
- Ribs cost at least two columns each: a rim with 40 of them is 80 columns. Paint fine ribs (`weave`, `stripes`) or take a finish with relief.
- `flower`, `star` and own outlines with many corners: small ones do not need eight petals. A `bevel` below 0.015 has half the rows.
- `nu` and `nv` (columns and rows) are written for 100 %; over the budget they shrink like all others. A thing with many parts gets finer when its small parts say `"nu": 9, "nv": 5` and the silhouette keeps its own numbers. A soft box is a `ball` with `"nu": 16, "nv": 8`.

Errors are red, nothing is built. Warnings are orange under the picture: *swallowed by other parts*, *floats 0.06 away*, *covers 30 % of the eye*, *hangs over the edge*, *moves around a point 0.4 away from it*, *gets 0.08 below the ground in misted*,
*its outline is 95 % the same as ...*. Take them seriously, nearly always the picture agrees.

**Nobody leaves a warning alone.** Repair it, or say in the recipe that you want it like that. Then every new one is seen at once:

- Sparks, drops, a satellite, grains of sand: `"loose": true` on the part.
- Everything else goes word for word, without the advice behind it, into the recipe: `"meant": ["beak covers 40 % of the eye"]`. It comes back when the number changes by more than a quarter, and when it is not true any more, the checker says so.

## 12. Props and wearables

**Props** stand still in the world, many at a time, seen from far away: one clear shape, two or three colours, no face unless it is a character, about 3,600 triangles. A part with `move` keeps moving
(a flame, a sign in the wind); everything else is frozen into the mesh. The front looks towards you (`+z`), the ground is `y = 0`, also for boats and things on a wall. The map scales them to their
height, `"height": 2.4` (metres) sets it for props that have one fixed size. A globe can have its own wishing well: `well-<globe id>.json`, for example as a variation with `"extends": "wishing-well"`.

**Wearables** (`avatar/`) are optional: the app draws every one of them itself (`apps/mobile/src/stage/keeper`), and a recipe with the same id may take its place. They have no face and stand still. **Hats** stand on their brim (the lowest point
sits on the head), **packs** touch the back with their front side, **lanterns** hang from their top. The app scales them into their place. Outfits cannot be replaced, because they bend with the figure.

## 13. Mistakes everybody makes once

- **A ball with accessories.** Take the hat away: is it still somebody? Work on the body first.
- **Too much.** Remove a third of the parts. It gets better nearly every time.
- **Tiny face.** Turn the picture down to 100 pixels. If you cannot see how it feels, make the eyes bigger.
- **Everything in the middle brightness.** One very light and one dark area give depth.
- **Only looked at from the front.** From the side, noses stick out like pipes and hats hover. Children walk around it in AR.
- **Thin things.** Whiskers, strings and sticks below 0.02 vanish on a phone. Make them fat and round.
- **Sharp edges** on slabs: raise `bevel`.
- **Numbers from another creature** copied without a look. Leave places and sizes of kit parts out first.
- **Arms that cover the face** while happy: smaller `cheer`, or shorter arms.

## 14. Before you hand it in

- [ ] The brief is there: the idea, the feeling, the funny detail
- [ ] `--card`, all round: nothing hovers, nothing pokes through, the back is not empty, and you know who it is when it is small or only a shape in the Mist
- [ ] `--card`, faces and moments: six different feelings, happy looks happy, misted shows the feeling and nobody looks hurt, nothing flies off
- [ ] `--near`: next to its family and its neighbours in the album different outlines, different colours, one hand
- [ ] No red and no orange: what is right like that stands in `meant` or is `loose`
- [ ] `memory` says in one sentence what a grown-up should feel
- [ ] `npm run looks:check -- <id>` says `ok` without a warning, with at least 30 % detail and patterns that are 70 % sharp
- [ ] The file is tidy: one part per line (`npm run tidy -w @game/creature-factory -- <id>` does it for you)

---

## Reference

Written by the factory from its own tables (`npm run reference -w @game/creature-factory`), so it is always right. Values after `=` are used when you leave a word out.

Pictures of all words: [kit 1](vocabulary/kit-1.webp) (limbs, ears, noses, tails) · [kit 2](vocabulary/kit-2.webp) (hair, hats, clothes) · [kit 3](vocabulary/kit-3.webp) (nature, sky, water) ·
[kit 4](vocabulary/kit-4.webp) (things, tools, houses) · [finishes](vocabulary/finish.webp) · [paints](vocabulary/paint.webp) · [eyes](vocabulary/eyes.webp) · [mouths](vocabulary/mouths.webp) ·
[outlines](vocabulary/outlines.webp)

### Recipe

<!-- reference: recipe -->
| Word | Is a | Meaning |
|---|---|---|
| `id` | word | species id, the same as the file name |
| `name` | word | working title |
| `memory` | word | the idea in one sentence, for people |
| `extends` | word | id of the recipe this one starts from |
| `pal` | see text | palette: letters and colours |
| `mat` | finish | finish of all parts without their own |
| `parts` | see text | the body first, then everything it wears |
| `face` | see text | the face |
| `faces` | see text | list of more faces for things with several characters |
| `stickers` | see text | list of flat pictures on the skin |
| `spine` | numbers | [from, to] heights between which the body bends; found by itself |
| `pose` | see text | resting position: {"head": [nod, turn, tilt], "armR": [x, y, z]} |
| `life` | see text | character of the motion |
| `detail` | number | the factory finds the finest that fits; 1 or less = no finer than this, more than 1 = so many times the usual triangles, only for the few things that people stand in front of, like wells |
| `yaw` | number | turn in the portrait, -18 = normal |
| `portrait` | see text | another moment for the sticker of the album: {"clip": "happy", "at": 0.3, "face": "happy"} |
| `height` | number | height in metres, when rarity and stage give the wrong one |
| `meant` | words | warnings that you have looked at and want like that, word for word and without the advice behind them: ["beak covers 40 % of the eye"]; they come back when a number changes by more than a quarter |
<!-- end -->

**`life`**

<!-- reference: life -->
| Word | Is a | Meaning |
|---|---|---|
| `breath` | number | strength of breathing, 1 = normal; 0 for stone and metal |
| `sway` | number | strength of swaying |
| `hop` | number | height of the happy hop, 0.34 = normal |
| `speed` | number | 0.8 = heavy and calm, 1.2 = nervous |
| `float` | number | hovers instead of standing: nothing of it ever gets nearer to the ground than this, except what is on the bone "ground"; it swings by 0.4 of it |
<!-- end -->

### Shapes

<!-- reference: shapes -->
**`ball`** Ball, egg, pebble, soft box. Grows around its middle.<br>
`r` = `0.5` radius, or [x, y, z] · `sq` squareness: 2 = ball, 3 = pebble, 5 = soft box; or [seen from above, seen from the side] · `half` only the front half: muzzles, pads, bellies that lie on another part<br>
`{ "shape": "ball", "r": [0.5, 0.42, 0.46], "sq": 3 }`

**`fluff`** Ball of soft round bumps in one skin: cream, moss, lint, cloud, pom-pom.<br>
`r` = `0.3` radius, or [x, y, z] · `bumps` how many bumps · `amp` height of the bumps, 0.2 = soft, 0.4 = cauliflower · `width` width of a bump · `seed` another number gives another form<br>
`{ "shape": "fluff", "r": [0.4, 0.24, 0.34], "bumps": 16, "amp": 0.26 }`

**`lathe`** Anything round that a potter could turn: bodies, cups, bottles, hats, bells, lamps. The best shape for bodies.<br>
`prof` outline of the right half from bottom to top: [[radius, height, corner rounding], ...] · `smooth` one flowing curve through all points instead of rounded corners · `round` corner rounding for points without their own · `sec` seen from above: 2 = round, 5 = soft square; or [bottom, top] · `stretch` [width, depth] factors: [1, 0.7] = flat like a jacket · `flute` ribs: {"n": 12, "a": 0.05, "from": 0, "to": 1, "twist": 0}; "a" is the depth, "crest": true for a wavy rim · `closed` the profile is a closed ring: tyres, hollow hoops<br>
`{ "shape": "lathe", "prof": [[0, 0], [0.42, 0, 0.16], [0.5, 0.5, 0.3], [0.36, 0.98, 0.3], [0, 1.02]] }`

**`tube`** Follows a path: arms, tails, horns, handles, ropes, bananas, snail necks.<br>
`path` points [x, y, z] on the way · `r` = `0.1` radius, or a list from start to end · `asp` [width, thickness] of the section: [1.6, 0.5] = a strap · `sec` squareness of the section · `caps` roundness of both ends: 1 = half ball, 0 = flat · `up` direction of the thickness [x, y, z] for flat tubes, or "out" for coils and ribbons that curl: a flat side looks out of every curl · `coils` number of turns if the path is a coil · `flute` ribs, as for lathe<br>
`{ "shape": "tube", "path": [[0, 0, 0], [0.2, 0.3, 0], [0.1, 0.6, 0.1]], "r": [0.12, 0.1, 0.05] }`

**`ring`** Torus lying flat: collars, brims, tyres, lifebuoys, rolls of a sleeping bag.<br>
`R` = `0.4` radius, or [x, z] · `r` = `0.08` thickness · `asp` [outwards, upwards] factors of the thickness · `sec` squareness of the section · `plan` seen from above: 2 = oval, 8 = almost a rectangle · `flute` ribs, as for lathe<br>
`{ "shape": "ring", "R": 0.42, "r": 0.1, "at": [0, 0.3, 0] }`

**`slab`** Cookie cut from an outline, standing up and facing the viewer: badges, wings, books, bread, stars, clock faces.<br>
`out` name of an outline, or your own corners [[x, y], ...] between -0.5 and 0.5 · `size` = `[1, 1]` [width, height] · `depth` = `0.2` thickness · `bevel` = `0.05` rounding of the edge; generous rounding looks expensive · `puff` how much the faces swell, or [front, back]: pillows, cushions, cookies · `half` without a back: for plates that lie on something · `radius` corner radius of rect and diamond · `pinch` cushion: how far the sides are pulled in · `points` star, gear, burst: number of points · `inner` star, gear, burst, plus: inner radius compared to the outer · `blunt` star, gear, burst: rounding of the points · `belly` leaf: negative = widest at the tip · `petals` flower, shell: number of lobes · `notch` flower: depth between the petals · `mid` diamond: height of the wide part · `puffs` cloud: number of puffs · `seed` cloud, scrap, fluff: another number gives another form · `knobs` puzzle: [top, right, bottom, left], 1 = knob, -1 = hole for one, 0 = straight<br>
`{ "shape": "slab", "out": "heart", "size": [0.6, 0.55], "depth": 0.2, "bevel": 0.08, "puff": 0.05 }`

**`cutout`** A slab for outlines with necks and undercuts, which a slab would fill up: puzzle pieces, keys, hooks. The point [0, 0] must lie inside.<br>
`out` name of an outline, or your own corners [[x, y], ...] between -0.5 and 0.5 · `size` = `[1, 1]` [width, height] · `depth` = `0.2` thickness · `bevel` = `0.04` rounding of the edge; less than the radius of the narrowest hole · `half` without a back: for plates that lie on something · `radius` corner radius of rect and diamond · `pinch` cushion: how far the sides are pulled in · `points` star, gear, burst: number of points · `inner` star, gear, burst, plus: inner radius compared to the outer · `blunt` star, gear, burst: rounding of the points · `belly` leaf: negative = widest at the tip · `petals` flower, shell: number of lobes · `notch` flower: depth between the petals · `mid` diamond: height of the wide part · `puffs` cloud: number of puffs · `seed` cloud, scrap, fluff: another number gives another form · `knobs` puzzle: [top, right, bottom, left], 1 = knob, -1 = hole for one, 0 = straight<br>
`{ "shape": "cutout", "out": "puzzle", "knobs": [1, 1, -1, -1], "size": [0.9, 0.9], "depth": 0.2 }`

**`loop`** Tube along an outline: piping, picture frames, rims of windows, hoops, seams of pillows.<br>
`out` name of an outline or your own corners · `size` = `[1, 1]` [width, height] · `r` = `0.03` thickness · `asp` [outwards, forwards] factors of the thickness · `radius` corner radius of rect and diamond · `pinch` cushion: how far the sides are pulled in · `points` star, gear, burst: number of points · `inner` star, gear, burst, plus: inner radius compared to the outer · `blunt` star, gear, burst: rounding of the points · `belly` leaf: negative = widest at the tip · `petals` flower, shell: number of lobes · `notch` flower: depth between the petals · `mid` diamond: height of the wide part · `puffs` cloud: number of puffs · `seed` cloud, scrap, fluff: another number gives another form · `knobs` puzzle: [top, right, bottom, left], 1 = knob, -1 = hole for one, 0 = straight<br>
`{ "shape": "loop", "out": "rect", "radius": 0.1, "size": [0.7, 0.6], "r": 0.035 }`

**`sheet`** Cloth that hangs down from its upper edge: capes, curtains, aprons, blankets, flags, ribbons.<br>
`w` = `0.6` width, or [top, bottom] · `len` = `0.6` length · `t` thickness · `folds` [how many, depth, shift] · `wrap` radius of the body it lies around; 0 = flat · `kick` how far the hem swings out · `hem` depth of a scalloped hem · `hemN` number of scallops · `flare` curve of the widening · `round` corner radius at the hem · `push` extra distances from top to hem, to clear what is behind<br>
`{ "shape": "sheet", "w": [0.4, 0.8], "len": 0.6, "folds": [4, 0.03], "kick": 0.2, "at": [0, 0.8, -0.4] }`

**`scatter`** Sprinkles copies of one part over the skin of another.<br>
`item` the part to copy; it stands on the skin with +y · `n` = `20` how many · `host` = `"body"` id of the part that carries them · `cs` colours in turns · `u` [from, to] around: 0.5 = front, 0 and 1 = back · `v` [from, to] along: 0 = bottom, 1 = top · `vary` how different the sizes are, 0..1 · `sink` how deep they sit in the skin · `seed` another number gives other places<br>
`{ "shape": "scatter", "n": 24, "v": [0.6, 0.95], "cs": ["b", "c"], "item": { "shape": "ball", "r": 0.03 } }`

**`row`** Copies of one part along a line on the skin: stitches, studs, buttons, beads, teeth.<br>
`item` the part to copy; +y away from the skin, +z along the line · `n` = `12` how many · `path` points [u, v] of the line on the host · `closed` the line closes to a ring · `host` = `"body"` id of the part that carries them · `cs` colours in turns · `sink` how deep they sit in the skin<br>
`{ "shape": "row", "n": 5, "path": [[0.5, 0.2], [0.5, 0.42]], "item": { "shape": "ball", "r": 0.03, "c": "b" } }`
<!-- end -->

#### Outlines

For `out` of `slab` and `loop` and for several paints. Or write your own corners `[[x, y, rounding], ...]` between -0.5 and 0.5, all the way around.

<!-- reference: outlines -->
| Outline |  |
|---|---|
| `circle` | circle or ellipse |
| `rect` | rectangle with round corners ("radius") |
| `cushion` | pillow with four pulled corners ("pinch") |
| `heart` | heart |
| `star` | star ("points", "inner", "blunt") |
| `leaf` | leaf or eye shape ("belly") |
| `drop` | drop, tip at the top |
| `flower` | flower ("petals", "notch") |
| `fluke` | tail of a whale, root at the bottom |
| `wing` | round insect wing, root at the bottom |
| `diamond` | kite or gem ("mid", "radius") |
| `shield` | coat of arms |
| `cloud` | cloud ("puffs", "seed") |
| `spark` | spark with four points |
| `petal` | petal with a small notch, root at the bottom |
| `egg` | egg, wide end at the bottom |
| `pear` | pear or bell |
| `ray` | pointed ray or thorn, root at the bottom |
| `plate` | back plate of a dinosaur, root at the bottom |
| `feather` | feather with two cuts, for long narrow parts |
| `shell` | scallop ("petals") |
| `gear` | cog wheel ("points", "inner") |
| `burst` | bottle cap, seal, sun ("points", "inner") |
| `arch` | door or window with a round top |
| `bread` | slice of bread |
| `fish` | fish that swims to the left |
| `bolt` | lightning |
| `arrow` | arrow that points up |
| `plus` | cross ("inner") |
| `bubble` | speech bubble |
| `tag` | price tag |
| `mitten` | mitten, thumb on the right |
| `butterfly` | right pair of butterfly wings, root on the left |
| `bat` | right wing of a bat or dragon, root on the left |
| `house` | house with a gable |
| `scrap` | torn piece of paper, pebble, puddle ("seed") |
| `puzzle` | jigsaw piece ("knobs"), for "cutout"; pieces of one size fit together 0.6 of it apart |
| `moon` | crescent, only as a paint icon; use the kit part "moon" for a solid one |
<!-- end -->

#### Deformers

`"deform": [["bend", 20, "z"], ["lump", 0.03, 2]]`: a list, applied one after the other.

<!-- reference: deformers -->
| Deformer | What it does | Numbers after the name | Example |
|---|---|---|---|
| `bend` | bends the part over its height; axis "z" = sideways, "x" = forwards | degrees, axis, from 0..1, to 0..1 | `["bend", 25, "z"]` |
| `taper` | makes the upper end smaller or larger | factor or [x, z], power | `["taper", 0.7]` |
| `bulge` | swells or pinches it around a height | amount, height 0..1, width 0..1 | `["bulge", 0.15, 0.4, 0.4]` |
| `twist` | turns the upper end against the lower one | degrees | `["twist", 30]` |
| `lump` | makes it organic: stones, dough, hand-made things | amount, frequency, seed | `["lump", 0.04, 2.2, 7]` |
| `crumple` | straight folds all over: crumpled paper, foil, hewn stone, ice | height, how many, seed, roundness of the folds | `["crumple", 0.06, 14, 3, 0.05]` |
| `crinkle` | flat facets with sharp folds between them: a ball of crumpled paper, a cut stone | height of the folds, how many corners, seed, share 0..1 | `["crinkle", 0.14, 70, 3]` |
| `sit` | flattens the underside so that it sits on the ground | height 0..1, softness | `["sit", 0.15]` |
| `lean` | pushes the upper part sideways and forwards | x, z, power | `["lean", 0.1, 0.05]` |
| `curl` | curls a flat part along its height towards the viewer; negative = away | radius | `["curl", 0.5]` |
| `wrap` | bends a flat part around a pole | radius | `["wrap", 0.6]` |
| `wave` | ripples a flat part | height, number of waves, phase, axis | `["wave", 0.03, 2]` |
| `dent` | pushes the front in inside an ellipse: seats, screens, bowls | [x, y], [radius x, radius y], depth | `["dent", [0, 0.1], [0.3, 0.2], 0.08]` |
| `drip` | lets the lower rim run down in uneven tongues: icing, candle wax, slime | length, how many, seed | `["drip", 0.14, 7, 3]` |
| `scale` | stretches it | factor or [x, y, z] | `["scale", [1, 1.2, 0.8]]` |
<!-- end -->

### Place and movement (every part)

<!-- reference: place -->
| Word | Is a | Meaning |
|---|---|---|
| `id` | word | name, so that other parts, poses and relatives can refer to it |
| `on` | see text | socket: a name, or {"at": "ear", "p": "id of the host", "az": 90, "el": 58, "sink": 0.03} |
| `at` | numbers | [x, y, z]; with "on" measured from the socket, +y away from the skin |
| `rot` | numbers | [nod, turn, roll] in degrees |
| `scale` | number or list | number or [x, y, z] |
| `mirror` | true / false | builds a second one on the other side of its group; the ids become idR and idL |
| `bone` | word | "head", "body", "root" (stands still, like feet), "ground" (rugs, puddles) or the id of a moving part; the end of a "chain" of 2 is "tail_1" |
| `move` | movement | [kind, amount, times per second, phase, axis], see "Movement" |
| `joint` | true / false | can be posed and turned, but does not move by itself |
| `pivot` | numbers | point it turns around, measured in the part |
| `cheer` | numbers | extra turn [x, y, z] in degrees while happy |
| `droop` | numbers | extra turn while misted |
| `loose` | true / false | floats on purpose; silences the warning |
| `soft` | true / false | bends with the body instead of riding stiffly on it: shirts, belly patches, belts |
| `chain` | number | number of joints along a long part: tails, capes, ribbons |
| `wave` | movement | movement of a chain |
| `deform` | see text | list of deformers, see "Deformers" |
| `parts` | parts | group: children are placed relative to this node |
| `gone` | true / false | with "extends": removes the part |
<!-- end -->

#### Sockets

<!-- reference: sockets -->
| Socket |  |
|---|---|
| `top` | the highest point |
| `crown` | just in front of the top: hair, tiaras, a single horn |
| `brow` | forehead |
| `back` | middle of the back: keys, shells, backpacks |
| `rump` | low on the back |
| `tail` | low on the back, a little to the right so that it shows |
| `belly` | front, below the face |
| `neck` | front, under the chin |
| `ear` | upper corner: round ears |
| `horn` | on the head, in front of the ears |
| `temple` | side of the head: leaf ears, headphones, flowers |
| `side` | middle of the side |
| `shoulder` | where arms start |
| `hip` | where legs and fins start |
<!-- end -->

#### Movements

`[kind, amount, times per second, phase 0..1, axis]`. The amount is in degrees when nothing else is said. Axis: 0 = nod, 1 = turn, 2 = roll.

<!-- reference: moves -->
| Movement | What it does | Example |
|---|---|---|
| `sway` | swings softly and lags behind when the body moves; for ears, antennas, tails | `["sway", 8, 0.5]` |
| `dangle` | hangs and swings with every step; for bells, tassels, keys | `["dangle", 10, 0.6]` |
| `wag` | wags in fits, faster when happy; for tails | `["wag", 18, 2.2]` |
| `flap` | beats evenly; for wings | `["flap", 16, 1.4]` |
| `spin` | turns round and round; for propellers, wheels, reels, keys | `["spin", 0, 0.3, 0, 2]` |
| `bob` | floats up and down by "amount" units; for things that hover | `["bob", 0.03, 0.4]` |
| `pulse` | grows and shrinks by a share; for hearts, lights, jelly | `["pulse", 0.05, 0.5]` |
| `hopper` | is thrown up a little when the body jumps; for lids and loose hats | `["hopper", 0.6]` |
| `flicker` | burns; for flames | `["flicker", 0.12]` |
<!-- end -->

### Skin (every shape)

<!-- reference: surface -->
| Word | Is a | Meaning |
|---|---|---|
| `c` | colour or fade | colour, or a fade [low, high, from, to] |
| `mat` | finish | finish; the one of the recipe or "vinyl" when left out |
| `paint` | paint layers | list of paint layers, the last one on top |
| `bands` | rings | crisp rings: [[from, to, colour], ...] along the part |
| `side` | colour | slabs: colour of the edge: crust, pages of a book, wood below paint |
| `rough` | number | 0 = mirror, 1 = chalk, instead of the value of the finish |
| `glow` | number | 0..1, shines by itself |
| `glowAt` | numbers | [from, to] heights that glow |
| `alpha` | number | see-through, only for "glass" and "gel" |
| `relief` | number | strength of knit, cloth, wood, stone and flock, 1 = normal |
| `valley` | number | darkness between ribs and folds, 1 = normal |
| `ao` | number | strength of the soft contact shadows, 1 = normal |
| `density` | number | sharpness of the paint: 1.5 = half as many pixels again for a finely painted part, 0.6 = fewer for a plain one, which leaves more to all others |
<!-- end -->

#### Finishes

<!-- reference: finishes -->
| Finish |  |
|---|---|
| `vinyl` | the house finish: smooth designer toy with a soft shine |
| `gloss` | lacquered and shiny: buttons, plastic, painted wood |
| `matte` | soft touch without shine: soles, cushions, marshmallow |
| `rubber` | wet looking rubber: boots, balls, tyres |
| `ceramic` | glazed like a mug, the brightest highlights |
| `pearl` | like ceramic but milky: teeth, shells, moons |
| `wax` | crayon and candle |
| `flock` | short velvet fur: animals, felt, moss |
| `knit` | thick knitted wool with visible stitches |
| `cloth` | woven cotton: blankets, pillows, capes |
| `satin` | smooth ribbon, leaves, petals |
| `paper` | cardboard and paper |
| `stone` | pebble with a fine grain |
| `wood` | lightly varnished wood with rings |
| `cream` | whipped cream, icing, soap foam |
| `metal` | polished brass, gold or copper |
| `steel` | brushed steel and tin |
| `glow` | shines strongly: flames, lamps, stars |
| `ember` | glows softly from inside: coals, lit windows |
| `jelly` | water, jelly, gummy bears: wet shine, light gathers at the bottom |
| `glass` | clear glass to look through: bubbles, jars, bulbs; highlights are painted on |
| `gel` | see-through jelly or water with something inside; choose a light colour |
| `gauze` | thin milky wings, veils, petals against the light |
<!-- end -->

#### Paints

`"paint": [{ "p": "dots", ... }]`. `nu` and `nv` are always the number of repeats around and along the part.

<!-- reference: paints -->
**`bands`** rings around the part, straight or wavy<br>
`c` = `"b"` colour · `at` = `[[0.4, 0.6]]` list of [from, to] heights · `wave` = `[0, 0]` [number of waves, height of a wave] · `a` = `1` opacity 0..1<br>
`{ "p": "bands", "c": "b", "at": [[0.2, 0.32], [0.5, 0.62]], "wave": [6, 0.02] }`

**`dots`** regular grid of dots or small shapes<br>
`c` = `"b"` colour · `nu` = `10` dots around · `nv` = `5` rows · `r` = `0.03` radius of a dot · `shape` outline instead of a dot: star, heart, flower, spark, drop... · `v` = `[0, 1]` heights that are covered · `stagger` = `0.5` shift of every second row, 0 = straight grid · `roll` = `0.3` turn of the shapes, left and right in turns · `a` = `1` opacity 0..1<br>
`{ "p": "dots", "c": "b", "nu": 8, "nv": 4, "r": 0.05, "shape": "star" }`

**`gingham`** woven picnic checks<br>
`c` = `"b"` colour · `nu` = `14` checks around · `nv` = `7` checks along · `line` thin extra line, for tartan · `a` = `0.5` opacity of one thread direction · `lineA` = `0.8` opacity of the thin line<br>
`{ "p": "gingham", "c": "b", "nu": 12, "nv": 6 }`

**`grad`** soft fade from one height to another<br>
`from` = `"a"` colour at v[0] · `to` colour at v[1]; the same colour when left out · `v` = `[0, 1]` heights of the fade · `a0` = `1` opacity at the start · `a1` = `1` opacity at the end<br>
`{ "p": "grad", "from": "a", "to": "b", "v": [0.1, 0.9] }`

**`icons`** single shapes at chosen places<br>
`c` = `"b"` colour · `shape` = `"star"` any outline: star, heart, leaf, moon, cloud, spark, drop... · `at` = `[[0.5, 0.5, 0.2]]` list of [u, v, size, roll in degrees] · `petals` for flowers · `points` for stars · `a` = `1` opacity 0..1<br>
`{ "p": "icons", "c": "b", "shape": "heart", "at": [[0.5, 0.5, 0.3, 10]] }`

**`oval`** one ellipse: belly, heel, patch, muzzle; with soft edge, stitched seam or corduroy lines<br>
`c` = `"b"` colour · `at` = `[0.5, 0.4]` [u, v] of the middle · `r` = `[0.16, 0.25]` [share of the way around, share of the length] · `roll` = `0` degrees · `blur` soft edge, 0.01 to 0.05 · `seam` dashed stitches around it · `lines` = `0` number of corduroy lines · `lineC` colour of the lines · `a` = `1` opacity 0..1<br>
`{ "p": "oval", "c": "b", "at": [0.5, 0.4], "r": [0.16, 0.28], "seam": "a-30" }`

**`quilt`** patchwork of squares with prints and stitched seams<br>
`cs` = `["a", "b"]` colours of the squares · `nu` = `8` squares around · `nv` = `4` rows · `icons` = `["star", "heart"]` two outlines printed on some squares · `seam` dashed stitches between the squares · `seed` = `2` another number gives other prints<br>
`{ "p": "quilt", "cs": ["a", "b", "c"], "nu": 8, "nv": 4, "seam": "#ffffff" }`

**`speckle`** fine speckles: stone, sesame, freckles, stars, crumbs<br>
`c` = `"b"` colour · `cs` several colours in turns instead of c · `n` = `80` how many · `r` = `[0.004, 0.012]` [smallest, largest] radius · `v` = `[0, 1]` heights that are covered · `seed` = `4` another number gives another scatter · `a` = `0.7` opacity<br>
`{ "p": "speckle", "cs": ["b", "a-30"], "n": 120, "r": [0.006, 0.018] }`

**`spots`** irregular patches like on a cow; give places, or a number to scatter<br>
`c` = `"b"` colour · `at` list of [u, v, radius, squash] · `n` = `6` number of scattered spots when "at" is missing · `r` = `[0.05, 0.12]` [smallest, largest] radius of scattered spots · `v` = `[0.1, 0.9]` heights between which spots are scattered · `wob` = `0.3` how uneven the edge is, 0 = round · `seed` = `5` another number gives another scatter · `a` = `1` opacity 0..1<br>
`{ "p": "spots", "c": "b", "at": [[0.3, 0.6, 0.16], [0.75, 0.35, 0.1]] }`

**`spray`** soft airbrushed cloud of colour: rosy ears, a warm belly, soot<br>
`c` = `"b"` colour · `at` = `[0.5, 0.5]` [u, v] · `r` = `0.2` radius in units · `squash` = `1` height compared to the width · `a` = `0.7` opacity in the middle<br>
`{ "p": "spray", "c": "b", "at": [0.5, 0.2], "r": 0.35, "a": 0.8 }`

**`stripes`** stripes that run along the part<br>
`c` = `"b"` colour · `n` = `8` number of stripes · `w` = `0.5` share of the width that is painted · `slant` = `0` turns around the part over its length (candy cane) · `shift` = `0` moves all stripes by a share of one step · `a` = `1` opacity 0..1<br>
`{ "p": "stripes", "c": "b", "n": 10, "slant": 0.3 }`

**`argyle`** diamonds with a fine crossed line: socks, sweaters, jesters<br>
`c` = `"b"` colour · `c2` colour of every second diamond · `line` dashed lines across · `nu` = `8` diamonds around · `nv` = `3` rows · `v` = `[0, 1]` heights that are covered · `a` = `1` opacity 0..1<br>
`{ "p": "argyle", "c": "b", "c2": "a-20", "line": "#fff6e6" }`

**`border`** solid border along the edge of a flat part: butterfly wings, cards, stamps, plates, flags<br>
`c` = `"b"` colour · `out` = `"rect"` outline of the part it follows · `w` = `0.08` width of the border · `inset` = `0` distance from the edge · `dots` row of dots on the border · `n` = `14` number of dots · `radius` corner radius of a rect · `a` = `1` opacity 0..1<br>
`{ "p": "border", "c": "b", "w": 0.09, "dots": "#ffffff" }`

**`checks`** chessboard<br>
`c` = `"b"` colour · `nu` = `12` squares around · `nv` = `6` rows · `v` = `[0, 1]` heights that are covered · `a` = `1` opacity 0..1<br>
`{ "p": "checks", "c": "b", "nu": 12, "nv": 6 }`

**`grid`** crossed lines: squared paper, waffles, quilted jackets ("slant": true), nets, tennis rackets<br>
`c` = `"b"` colour · `nu` = `14` lines around · `nv` = `8` rows · `w` = `0.012` thickness · `slant` = `false` diamonds instead of squares · `dash` = `false` stitched instead of drawn · `a` = `1` opacity 0..1<br>
`{ "p": "grid", "c": "b", "slant": true, "dash": true, "nu": 8, "nv": 4 }`

**`honeycomb`** hexagons: honey, footballs, bath tiles, tortoises<br>
`c` = `"b"` colour · `fill` colour of some cells · `nu` = `10` cells around · `w` = `0.16` thickness of the walls compared to a cell · `a` = `1` opacity 0..1<br>
`{ "p": "honeycomb", "c": "b", "nu": 10 }`

**`label`** blank label with a frame and a small picture: jam jars, crates, suitcases, medicine bottles<br>
`c` = `"#fff6e2"` colour of the paper · `line` = `"b"` colour · `at` = `[0.5, 0.45]` [u, v] of the middle · `size` = `[0.4, 0.28]` [width, height] in units · `out` = `"rect"` outline: rect, circle, scrap, tag, shield... · `icon` outline printed in the middle: heart, star, leaf, drop... · `roll` = `0` degrees<br>
`{ "p": "label", "line": "b", "icon": "heart" }`

**`lines`** lines on paper: ruled, unreadable handwriting, printed text or music<br>
`c` = `"b"` colour · `n` = `6` number of lines · `kind` = `"rule"` rule, hand, print, or music · `u` = `[0.14, 0.86]` left and right margin · `v` = `[0.14, 0.86]` lowest and highest line · `w` = `0.01` thickness · `a` = `0.8` opacity<br>
`{ "p": "lines", "c": "b", "kind": "hand" }`

**`nordic`** rows of knitted motifs in small squares: winter jumpers, mittens, bobble hats<br>
`c` = `"b"` colour · `c2` colour of the fine lines between the rows · `v` = `[0.15, 0.85]` heights that are covered · `n` = `8` motifs around · `rows` = `[0, 1, 2]` which motifs, from top to bottom: 0 zigzag, 1 snowflake, 2 heart · `a` = `1` opacity 0..1<br>
`{ "p": "nordic", "c": "b", "c2": "a-30" }`

**`patch`** a sewn-on patch with its own print, for mended knees and explorers<br>
`c` = `"b"` colour · `at` = `[0.4, 0.4]` [u, v] of the middle · `size` = `[0.2, 0.18]` [width, height] in units · `out` = `"rect"` outline: rect, circle, heart, star... · `roll` = `8` degrees · `seam` = `"#fff6e6"` colour of the stitches · `print` = `"none"` none, dots, stripes, or checks · `ink` colour of the print<br>
`{ "p": "patch", "c": "b", "print": "dots", "at": [0.6, 0.4] }`

**`stitches`** a sewn seam along your own line: teddy bears, patches, mended things<br>
`c` = `"b"` colour · `path` = `[[0.5, 0.15], [0.5, 0.85]]` points [u, v] of the seam · `kind` = `"run"` run (dashes), cross (x x x), ladder (short bars across) · `size` = `0.045` length of a stitch · `w` = `0.013` thickness of the thread · `a` = `1` opacity 0..1<br>
`{ "p": "stitches", "c": "b", "kind": "cross", "path": [[0.38, 0.3], [0.5, 0.42], [0.62, 0.3]] }`

**`weave`** basket weave or straw: hampers, baskets, straw hats, rugs, pie crust<br>
`c` = `"a-22"` colour of the shadows · `nu` = `18` strands around · `nv` = `8` rows · `a` = `0.8` opacity<br>
`{ "p": "weave", "c": "a-22", "nu": 18, "nv": 8 }`

**`zigzag`** zigzag bands around the part: egg shells, chevrons, jumpers, monster teeth<br>
`c` = `"b"` colour · `at` = `[0.4, 0.6]` heights of the lines · `w` = `0.05` thickness · `n` = `10` points around · `amp` = `0.05` height of the points · `down` = `false` fills everything below the first line, like the lower half of an egg shell · `a` = `1` opacity 0..1<br>
`{ "p": "zigzag", "c": "b", "at": [0.4, 0.55] }`

**`bricks`** brick wall, stone blocks, chocolate, paving<br>
`c` = `"a-24"` colour of the joints · `nu` = `12` bricks around · `nv` = `8` rows · `v` = `[0, 1]` heights that are covered · `w` = `0.09` thickness of the joints compared to a brick · `vary` = `0.1` how different the bricks are · `stagger` = `0.5` shift of every second row, 0 = tiles · `seed` = `3` another number gives other shades<br>
`{ "p": "bricks", "c": "a-24", "nu": 10, "nv": 8 }`

**`cracks`** branching cracks: old stone, egg shell, ice, or gold in a mended cup<br>
`c` = `"a-40"` colour · `at` = `[[0.62, 0.8]]` list of [u, v] where a crack starts · `len` = `0.4` length · `dir` = `-90` direction in degrees, -90 = down · `w` = `0.014` thickness · `seed` = `4` another number gives other cracks · `a` = `1` opacity 0..1<br>
`{ "p": "cracks", "c": "#e0a93a", "w": 0.02 }`

**`drips`** paint, icing or honey that runs down from the top<br>
`c` = `"b"` colour · `v` = `0.72` height of the edge · `len` = `0.2` length of the longest drip · `n` = `9` drips around · `seed` = `1` another number gives other drips · `a` = `1` opacity 0..1<br>
`{ "p": "drips", "c": "b", "v": 0.74, "n": 9 }`

**`keys`** piano keys<br>
`n` = `14` white keys · `v` = `[0.3, 0.6]` heights that are covered · `c` = `"#fffaf0"` colour of the white keys · `dark` = `"#3a3140"` colour of the black keys<br>
`{ "p": "keys", "n": 14 }`

**`layers`** several colours on top of each other without gaps: rainbow, cake, sand art, pencil<br>
`cs` = `["a", "b"]` colours from bottom to top · `v` = `[0, 1]` heights that are covered · `wave` = `[0, 0]` [number of waves, height of a wave] · `at` own borders between the colours, 0..1<br>
`{ "p": "layers", "cs": ["#f0605a", "#f7a541", "#f7dc5a", "#6cc17a", "#5a9fe0"] }`

**`planks`** wooden boards with fine grain and nails: crates, doors, fences, barrels, ships<br>
`c` = `"a-26"` colour of the gaps and the grain · `n` = `8` boards · `lying` = `false` boards lie across instead of standing · `nails` colour of the nails · `seed` = `2` another number gives another grain · `a` = `1` opacity 0..1<br>
`{ "p": "planks", "c": "a-26", "n": 8, "nails": "#c9ced6" }`

**`rays`** rays from one point: sunburst, shell, citrus slice, umbrella from above; for flat parts and caps<br>
`c` = `"b"` colour · `n` = `12` rays · `at` = `[0.5, 0.5]` [u, v] of the point · `from` = `0` first direction in degrees, 0 = right, 90 = up · `to` = `360` last direction · `w` = `0.4` share of the width that is painted · `r` = `[0, 3]` [start, end] in units · `a` = `0.9` opacity<br>
`{ "p": "rays", "c": "b", "n": 12 }`

**`rings`** rings around one point: target, record, tree rings, eye spot of a butterfly; or one long spiral<br>
`c` = `"b"` colour · `cs` filled discs from outside to inside instead of lines · `n` = `6` rings · `at` = `[0.5, 0.5]` [u, v] of the middle · `r` radius of the largest ring in units; fills the part when left out · `w` = `0.3` thickness of a line compared to the distance · `spiral` = `false` one spiral line · `squash` = `1` height compared to the width · `a` = `1` opacity 0..1<br>
`{ "p": "rings", "c": "b", "n": 5 }`

**`scales`** overlapping round tiles: fish, dragon, roof, feathers, artichoke<br>
`c` = `"a-14"` colour of the shaded edges · `cs` colours of the tiles in turns; the part shows through when left out · `nu` = `12` tiles around · `nv` = `7` rows · `v` = `[0, 1]` heights that are covered · `w` = `0.13` thickness of the edge compared to a tile · `turn` = `false` rows run along the part, for slanted roofs · `a` = `1` opacity 0..1<br>
`{ "p": "scales", "c": "a-16", "nu": 12, "nv": 7 }`

**`splat`** splashes of paint, mud or jam with small drops around<br>
`c` = `"b"` colour · `cs` several colours in turns instead of c · `at` = `[[0.4, 0.6, 0.12]]` list of [u, v, radius] · `seed` = `3` another number gives other splashes · `a` = `1` opacity 0..1<br>
`{ "p": "splat", "cs": ["b", "#6cc5f0"], "at": [[0.42, 0.62, 0.12], [0.6, 0.35, 0.09]] }`

**`stars`** night sky: many small dots, some bigger ones and a few four-pointed sparks<br>
`c` = `"#fff3c4"` colour · `n` = `60` how many · `size` = `1` scale · `haze` soft clouds of light between them · `v` = `[0, 1]` heights that are covered · `seed` = `6` another number gives another sky<br>
`{ "p": "stars", "haze": "b", "n": 70 }`

**`waves`** fine wavy lines: water, sand, fingerprints, bacon, hair<br>
`c` = `"b"` colour · `n` = `5` lines · `w` = `0.02` thickness · `count` = `6` waves around · `amp` = `0.025` height of a wave · `v` = `[0, 1]` heights that are covered · `a` = `0.9` opacity<br>
`{ "p": "waves", "c": "b", "n": 5 }`

**`windows`** rows of small windows: houses, castles, buses, ships, rockets<br>
`c` = `"#ffd45c"` colour of the light · `dark` colour of the windows without light · `frame` colour of the frames · `shape` = `"arch"` outline: arch, circle, rect · `nu` = `8` windows around · `nv` = `2` rows · `v` = `[0.2, 0.9]` heights between which the rows lie · `size` = `0.12` size of a window · `seed` = `2` another number lights other windows<br>
`{ "p": "windows", "c": "#ffd45c", "dark": "#3d4a6b", "frame": "#fff6e6" }`

**`fur`** short strokes of a second colour, combed downwards: hedgehogs, thatch, straw, feathers<br>
`c` = `"b"` colour · `cs` several colours in turns instead of c · `n` = `90` number of strokes · `len` = `0.14` length of a stroke · `w` = `0.022` thickness of a stroke · `v` = `[0, 1]` heights that are covered · `seed` = `3` another number gives another coat · `a` = `0.7` opacity<br>
`{ "p": "fur", "c": "b", "n": 90 }`

**`tabby`** cat markings: strokes on the forehead, the cheeks and around the back<br>
`c` = `"b"` colour · `size` = `1` scale of the strokes · `v` = `0.8` height of the forehead · `a` = `1` opacity<br>
`{ "p": "tabby", "c": "b" }`

**`vein`** a line that wanders once around the part: pebbles, marble, cracks, kintsugi gold<br>
`c` = `"b"` colour · `v` = `0.5` height · `w` = `0.03` thickness · `amp` = `0.05` how far it wanders up and down · `slope` = `0` tilt of the ring · `seed` = `8` another number gives another line · `a` = `0.9` opacity<br>
`{ "p": "vein", "c": "b", "v": 0.5 }`

**`veins`** midrib and side veins of a leaf or an insect wing, for flat parts<br>
`c` = `"b"` colour · `n` = `4` pairs of side veins · `w` = `0.02` thickness · `root` = `0.02` where the midrib starts · `dash` = `false` stitched instead of painted · `a` = `0.9` opacity<br>
`{ "p": "veins", "c": "b", "n": 4 }`

**`cassette`** music cassette: striped label and dark tape window, for flat parts<br>
`c` = `"b"` label · `cs` = `["a", "b"]` sunset stripes on the label · `window` = `"#2b2430"` tape window and writing lines · `shell` trapezoid at the bottom<br>
`{ "p": "cassette", "c": "b", "cs": ["a", "a+30", "b-20"] }`

**`dial`** clock face without numerals, for flat parts<br>
`c` = `"b"` colour · `accent` the four big marks · `moon` small moon phase window · `bg` = `"a"` colour of the clock face, for the moon<br>
`{ "p": "dial", "c": "b", "accent": "a-40" }`

**`dimples`** rows of little dents: thimbles, golf balls, waffles<br>
`c` = `"a"` colour of the part itself · `nu` = `18` dents around · `nv` = `6` rows · `r` = `0.03` radius of a dent · `v` = `[0, 1]` heights that are covered<br>
`{ "p": "dimples", "c": "a", "nu": 18, "nv": 7, "r": 0.03 }`

**`hem`** dashed blanket stitch along the border of a flat part<br>
`c` = `"b"` colour · `out` = `"rect"` outline of the part it follows · `inset` = `0.1` distance from the edge · `w` = `0.018` thickness of the thread · `dash` = `0.05` length of a stitch · `gap` = `0.045` gap between stitches · `radius` corner radius of a rect · `a` = `1` opacity<br>
`{ "p": "hem", "c": "b", "inset": 0.1 }`

**`panels`** four coloured quarters: kites, pinwheels, jackets<br>
`cs` = `["a", "b", "b", "a"]` top left, top right, bottom left, bottom right · `mid` = `0.5` height of the crossing · `seam` double dashed seam<br>
`{ "p": "panels", "cs": ["a", "b", "b", "a"], "seam": "#ffffff" }`

**`scribble`** a child has coloured it in with wax crayon<br>
`c` = `"b"` colour · `n` = `14` number of zigzag strokes · `w` = `0.05` thickness of the crayon · `tilt` = `0.1` slope of the strokes · `passes` = `2` layers of crayon · `margin` = `0.06` uncoloured border · `paper` = `"a"` paper that shows through the gaps · `seed` = `9` another number gives another scribble · `a` = `0.92` opacity<br>
`{ "p": "scribble", "c": "b", "n": 12, "w": 0.07 }`

**`wrapper`** paper sleeve of a crayon: dark rings, pinstripes and an empty oval label<br>
`c` = `"b"` colour · `v` = `[0, 1]` heights that are covered · `label` colour of the oval label · `at` = `0.5` u of the label · `ry` = `0.17` half height of the label · `wide` = `2` width of the label compared to its height<br>
`{ "p": "wrapper", "c": "b", "label": "a+60" }`
<!-- end -->

### Face

<!-- reference: face -->
| Word | Is a | Meaning |
|---|---|---|
| `on` | see text | id of the part that carries the face ("body" when left out), or a list |
| `x` | number | middle of the face, for creatures that look to the side |
| `y` | number | height of the eyes; measured on the head when left out |
| `gap` | number | distance between the eyes |
| `eyes` | number | 1 = one single eye, at "x" |
| `wink` | number | one eye stays closed: -1 = the left one in the picture, 1 = the right one |
| `roll` | number | turns the whole face in degrees |
| `yaw` | number | the face is pressed on from the side, in degrees |
| `pitch` | number | the face is pressed on from above |
| `eye` | see text | kind of eye or {"kind", "size", "iris", ...}, see "Eyes" |
| `skin` | colour | colour of the lids and of the shade around closed eyes; when left out, that of the part on which each eye lies |
| `tongue` | colour | colour of the tongue, lips and sound bars |
| `mouth` | see text | kind of mouth, false for beaks and snouts that bring their own |
| `happy` | word | mouth while happy, "open" when left out |
| `sad` | word | mouth while misted, "frown" when left out |
| `calm` | word | mouth while asleep, "tiny" when left out |
| `mouthX` | number | moves the mouth sideways |
| `mouthY` | number | height of the mouth, measured from the eyes |
| `mouthSize` | number | half width of the mouth |
| `mouthRoll` | number | degrees |
| `line` | number | width of the mouth line, measured in half mouths; 0.14 when left out |
| `blush` | see text | colour of the cheeks, false for none |
| `blushX` | number | distance of the cheeks from the middle |
| `blushY` | number | height of the cheeks, measured from the eyes |
| `blushSize` | number | radius of the cheeks |
| `blushKind` | word | soft, lines, or freckles, `"soft"` when left out |
<!-- end -->

**`eye`**

<!-- reference: eye -->
| Word | Is a | Meaning |
|---|---|---|
| `kind` | word | one of the kinds below |
| `size` | number | radius; about 0.13 for a head that is one unit wide |
| `iris` | colour | colour of the iris, or of a button |
| `ink` | colour | colour of the pupil; a very dark tone of the creature looks best |
| `glow` | colour | light in the lower half of the eye |
| `chalk` | colour | lines of closed eyes and brows on a dark painted place; a dark part gets light ones by itself |
| `dy` | number | the right eye sits higher by this much |
| `odd` | number | size of the right eye compared to the left one |
| `roll` | number | turns the eyes in degrees |
| `dome` | number | how far the eyes bulge |
| `hug` | number | how closely they follow the skin, 0..1 |
| `shape` | see text | changes to the kind, for example {"lid": 0.3}. {"brow": false}: no painted brows in any mood, for creatures with brows that you built; the kit part "brows" does it by itself |
<!-- end -->

#### Eyes

<!-- reference: eyes -->
| Kind of eye |  |
|---|---|
| `round` | big and round, the friendliest |
| `oval` | tall with one lash, the standard |
| `bean` | round with a smile in the lower lid |
| `sleepy` | half covered by a heavy lid |
| `wise` | kind old eyes with a crease above |
| `shy` | looks aside, worried brows |
| `brave` | bold brows, determined |
| `dreamy` | three long lashes |
| `cat` | coloured iris ("iris") under a slanted lid |
| `stern` | strict half-lids and strong brows, warm underneath |
| `wide` | white eyeball with a coloured iris: puppets, frogs, robots |
| `puppy` | round and drooping, asks for a biscuit |
| `owl` | very round, a wide coloured ring ("iris") around the pupil |
| `dragon` | coloured iris with an upright slit |
| `frog` | coloured iris with a lying pupil: frogs, goats |
| `button` | sewn-on button, colour in "iris": dolls, socks, teddy bears |
| `led` | glowing pill on a display, colour in "glow": robots, clocks, consoles |
| `smiling` | closed in a happy arch, opens only in surprise |
| `asleep` | closed, for creatures that sleep through everything |
| `bead` | small shiny bead without lashes, for minimal faces: use a small "size" |
<!-- end -->

#### Mouths

<!-- reference: mouths -->
| Mouth |  |
|---|---|
| `smile` | simple smile |
| `grin` | wide smile with dimples |
| `smirk` | crooked, cheeky |
| `cat` | the w of cats, otters and rabbits |
| `tiny` | very small smile |
| `shy` | wavy, unsure |
| `flat` | straight, deadpan |
| `frown` | sulking |
| `pout` | small sad bow |
| `wobble` | trembling line, about to cry |
| `zigzag` | stitched or drawn zigzag: puppets, scribbles |
| `whistle` | tiny round o, pursed lips that whistle |
| `kiss` | pursed lips like a small 3 |
| `tongue` | smile with the tip of the tongue out |
| `teeth` | proud grin with a full row of teeth |
| `chatter` | clenched, chattering teeth: cold or very scared |
| `gap` | laughing mouth with a tooth missing |
| `lips` | full painted lips in the colour of "tongue": divas, dolls |
| `stitch` | sewn smile with small stitches: plush toys, scarecrows, patched things |
| `bars` | sound bars in the colour of "tongue": robots, radios, consoles |
| `o` | small surprised o |
| `yawn` | big yawn |
| `open` | happy open mouth |
| `laugh` | laughing out loud |
| `tooth` | smile with one little tooth |
| `buck` | two big front teeth: beavers, hares, zippers |
| `fangs` | friendly little vampire |
| `bucktooth` | laughing mouth with two upper teeth |
<!-- end -->

#### Stickers

<!-- reference: stickers -->
| Word | Is a | Meaning |
|---|---|---|
| `on` | word | id of the part it is glued to, "body" when left out |
| `at` | numbers | [x, y] seen from the front |
| `size` | numbers | [width, height] |
| `c` | colour | background; without it only the paint is visible |
| `paint` | paint layers | list of paint layers |
| `yaw` | number | pressed on from the side, in degrees |
| `pitch` | number | pressed on from above |
| `roll` | number | degrees |
| `lift` | number | distance from the skin |
| `res` | number | segments |
| `hug` | number | how closely it follows the skin |
<!-- end -->

### Kit

`{ "use": "name", ... }`. Everything here may also have the words from [Place and movement](#place-and-movement-every-part). A finish in brackets is used when you do not write `mat`; the others take the
finish of the recipe. "a pair" parts are mirrored; `"mirror": false` leaves one.

<!-- reference: kit -->
#### Arms, feet, wings and fins

**`antenna`** curly feeler, with a bead at the end if you like, a pair<br>
`h` = `0.34` height · `out` = `0.16` how far it curls outwards · `r` = `0.022` thickness · `taper` = `false` thinner towards the end · `path` own curve instead of the curl · `c` = `"b"` colour · `mat` finish; the finish of the whole creature when left out · `bead` colour of the bead · `beadR` radius of the bead · `beadAt` place of the bead for an own path · `beadMat` finish of the bead<br>
`{ "use": "antenna", "bead": "b", "beadMat": "gloss" }`

**`arm`** chubby one-piece arm with a mitten hand, a pair<br>
`len` = `0.3` length · `r` = `0.078` thickness · `hand` = `1.28` size of the hand compared to the arm · `bend` = `0.05` elbow · `up` = `-34` degrees above horizontal, negative hangs down · `fwd` = `22` degrees towards the viewer · `c` = `"a"` colour · `handC` glove colour · `cuff` ring where the glove starts · `cuffAt` = `0.62` where the glove starts, 0..1 along the arm · `cuffMat` finish of the cuff · `mat` finish; the finish of the whole creature when left out · `holds` parts in the hand, placed in the frame of the arm (hand at [0, len, 0])<br>
`{ "use": "arm", "len": 0.34, "handC": "b", "cuff": "b+20" }`

**`boot`** rain boot with a rolled lip and a thick sole, a pair *(rubber)*<br>
`size` = `1` scale; 1 is about 0.32 high · `x` distance from the middle; under the figure when left out · `z` how far in front; under the figure when left out · `yaw` = `10` turned out · `c` = `"b"` colour · `sole` colour of the sole · `lip` colour of the rolled lip<br>
`{ "use": "boot", "c": "b", "sole": "b-30" }`

**`foot`** little foot that rests on the ground, a pair<br>
`r` = `[0.14, 0.1, 0.18]` [half width, height, half length] · `sq` = `[2.4, 2.2]` squareness: 2 = round, 4 = blocky · `x` distance from the middle; under the figure when left out · `z` how far in front; under the figure when left out · `yaw` = `14` turned out, in degrees · `c` = `"a"` colour · `toes` colour of three painted toe lines · `mat` finish; the finish of the whole creature when left out · `paint` paint layers · `bands` rings<br>
`{ "use": "foot", "toes": "a-30" }`

**`paw`** sitting paw: the sole faces the viewer and shows soft pads, a pair<br>
`r` = `[0.16, 0.17, 0.11]` [half width, half height, half depth] · `x` distance from the middle; under the figure when left out · `y` height; rests on the ground when left out · `z` how far in front; under the figure when left out · `pitch` = `-14` leaning back · `yaw` = `16` turned out · `roll` = `0` tilted sideways · `c` = `"a"` colour · `pad` = `"b"` colour of the pads · `mat` finish; the finish of the whole creature when left out · `padMat` finish of the pads<br>
`{ "use": "paw", "pad": "b" }`

**`wing`** pair of thin wings: gauze for insects, any other finish for paper, cloth or leaf wings, a pair *(gauze)*<br>
`size` = `[0.42, 0.72]` [width, length] · `out` = `"wing"` outline · `tilt` = `0` turn of the outline in degrees · `curl` = `1.4` radius of the bend, smaller curls more · `c` = `"a"` colour · `alpha` opacity of a translucent finish · `paint` paint layers · `thick` = `0.028` thickness<br>
`{ "use": "wing", "paint": [{ "p": "veins", "c": "b", "n": 3 }] }`

#### Legs and other ways to get around

**`claw`** pair of arms with crab pincers that open when the creature is happy, a pair<br>
`size` = `0.24` length of the pincer · `len` = `0.2` length of the arm · `r` = `0.05` thickness of the arm · `open` = `26` degrees between the two halves · `up` = `24` degrees above horizontal · `c` = `"a"` colour · `clawC` colour of the pincer · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "claw", "clawC": "b" }`

**`fin`** pair of flat fins or flippers at the sides: fish, penguins, seals, a pair<br>
`size` = `[0.2, 0.36]` [width, length] · `up` = `-30` degrees above horizontal, negative hangs down · `fwd` = `16` degrees towards the viewer · `out` = `"drop"` outline: drop, leaf, wing, shell... · `c` = `"a"` colour · `paint` paint layers · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "fin", "c": "b" }`

**`leg`** pair of legs from the underside of a raised body down to the floor; build the body higher to make room, a pair<br>
`kind` = `"plain"` plain foot, bird toes, webbed duck foot, hoof, or a stilt without a foot · `r` = `0.05` thickness · `x` distance from the middle · `z` how far in front; use two pairs with z 0.2 and -0.2 for four legs · `h` length; reaches the body when left out · `knee` = `0` how far the knee sticks out to the front · `yaw` = `12` turned out, in degrees · `c` = `"a"` colour · `footC` colour of the foot · `size` = `1` size of the foot · `bands` rings: socks, stripes · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "leg", "kind": "web", "c": "#ff9d3c", "r": 0.035 }`

**`pods`** rows of tiny round feet: caterpillars, bugs, trains, long cushions, a pair<br>
`n` = `3` pairs · `r` = `0.07` size of a foot · `x` distance from the middle · `from` z of the first pair · `to` z of the last pair · `c` = `"b"` colour · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "pods", "n": 3 }`

**`roots`** tree roots or drips of wax that spread on the floor around the base<br>
`n` = `5` how many · `len` = `0.26` how far they reach · `r` = `0.07` thickness at the trunk · `c` = `"a"` colour · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "roots", "c": "a-10" }`

**`shoe`** pair of shoes under the figure or at the end of legs (give x, z), a pair<br>
`kind` = `"sneaker"` sneaker, slipper with pom-pom, sandal (flip-flop), wooden clog, lady (dance shoe) · `size` = `1` scale; 1 is about 0.36 long · `x` distance from the middle · `z` how far in front · `yaw` = `14` turned out, in degrees · `c` = `"b"` colour · `c2` sole, laces, strap, pom-pom · `mat` finish<br>
`{ "use": "shoe", "kind": "sneaker", "c": "b" }`

**`slug`** snail foot: a long soft sole that carries the body and ends in a tail<br>
`w` half width · `len` = `1.1` length compared to the width of the figure · `h` = `0.13` height · `side` = `1` the tail shows on the viewer's right (1) or left (-1) · `c` = `"a"` colour · `frill` wavy hem · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "slug", "c": "b", "frill": "b+20" }`

**`tentacles`** curly arms all around the base: octopus, jellyfish, squid, cables<br>
`n` = `6` how many · `len` = `0.44` length · `r` = `0.085` thickness at the root · `curl` = `1` how much the tips roll up · `c` = `"a"` colour · `tip` dipped tips · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "tentacles", "tip": "b" }`

#### Ears and antennas

**`earBunny`** long hare ear; one of the pair can be folded, a pair<br>
`len` = `0.62` length · `w` = `0.105` half width · `fold` = `0` 0 = upright, 1 = the tip flops over · `c` = `"a"` colour · `inner` = `"b"` colour inside · `mat` finish<br>
`{ "use": "earBunny", "fold": 0.5 }`

**`earCat`** pointed cat or fox ear, slightly cupped, a pair<br>
`w` = `0.34` width · `h` = `0.36` height · `c` = `"a"` colour · `inner` = `"b"` colour inside · `tip` dipped tip · `mat` finish<br>
`{ "use": "earCat", "h": 0.4 }`

**`earFloppy`** hanging dog or sock ear that swings, a pair<br>
`len` = `0.46` how far it reaches down · `w` = `0.17` width · `c` = `"a"` colour · `mat` finish · `bands` rings · `paint` paint layers<br>
`{ "use": "earFloppy", "len": 0.5, "c": "b" }`

**`earLeaf`** cow, deer or lamb ear: a leaf that points sideways, pink inside, a pair<br>
`len` = `0.26` length · `w` = `0.085` half width · `c` = `"a"` colour · `inner` = `"b"` colour inside · `tip` dipped tip · `mat` finish<br>
`{ "use": "earLeaf", "len": 0.3 }`

**`earRound`** round bear or mouse ear with a lighter inside, a pair<br>
`r` = `0.17` radius · `c` = `"a"` colour · `inner` = `"b"` colour inside · `mat` finish<br>
`{ "use": "earRound", "r": 0.18 }`

#### Noses, horns, tails and shells

**`beak`** beak below the eyes; the lower half opens when the creature laughs. Use "mouth": false in the face. With a place of your own, "at", also write "rot": [90, 0, 0] *(gloss)*<br>
`size` = `0.2` width · `long` = `0.16` how far it sticks out · `open` = `0` degrees it stays open · `c` = `"#ffb238"` colour · `jaw` colour of the lower half · `tongue` = `"#e8596b"` colour of the tongue · `id` id<br>
`{ "use": "beak", "size": 0.24 }`

**`eyestalk`** eyes on stalks (snail, crab) or as bumps on the head ("h": 0, frog). Write "on": ["eyestalk", "body"] in the face, a pair<br>
`h` = `0.24` length of the stalk, 0 = bumps on the head · `r` = `0.13` radius of the eyeball · `gap` distance between the eyeballs · `spread` = `0.2` how far the stalks lean outwards · `c` = `"a"` colour of the stalk · `ball` colour of the eyeball · `mat` finish<br>
`{ "use": "eyestalk", "h": 0.2 }`

**`horn`** horns: curl bends them outwards, twist winds them. "mirror": false makes a single unicorn horn, a pair *(matte)*<br>
`r` = `0.085` radius at the root · `h` = `0.3` height · `curl` = `0.5` how far it bends outwards · `twist` degrees of winding, 300 looks like a candle · `c` = `"#fff1d6"` colour · `bands` rings<br>
`{ "use": "horn", "curl": 0.8 }`

**`roll`** spiral that faces the viewer: snail shell, cinnamon roll, garden hose, tape. Stands behind the figure<br>
`R` outer radius; follows the height of the figure when left out · `r` thickness of the strand · `turns` = `2.2` number of turns · `end` = `-100` where the outer end lies, in degrees: 0 = right, 90 = top · `wind` = `-1` direction of the winding, 1 or -1 · `cone` = `0.08` how far the middle stands out · `wide` = `1.5` depth of the strand compared to its thickness · `c` = `"b"` colour · `bands` rings · `paint` paint layers · `mat` finish<br>
`{ "use": "roll", "turns": 2.4 }`

**`snout`** muzzle with a nose below the eyes, for bears, pigs, dogs; put the mouth below it with "mouthY"<br>
`size` = `0.3` width · `long` = `0.1` how far it sticks out · `kind` = `"bear"` bear: small nose on top; pig: flat disc with nostrils; dog: big nose · `c` = `"a+20"` colour · `nose` = `"#4a2f36"` colour of the nose or the nostrils · `mat` finish<br>
`{ "use": "snout", "kind": "bear" }`

**`tail`** tail that starts on the back and shows itself beside the body, always in world directions<br>
`kind` = `"cat"` shape of the tail · `size` = `0.5` scale · `side` = `1` 1 = viewer's right, -1 = left · `c` = `"a"` colour · `tip` dipped tip · `mat` finish<br>
`{ "use": "tail", "kind": "cat", "tip": "b" }`

**`tuft`** hair or feather tuft: a few curved locks from one point<br>
`size` = `0.24` length of the locks · `n` = `3` number of locks · `c` = `"b"` colour · `mat` finish<br>
`{ "use": "tuft", "n": 3 }`

#### Hair and fur

**`antler`** pair of branching antlers, or bare twigs, a pair *(matte)*<br>
`h` = `0.4` height · `r` = `0.036` thickness · `spread` = `0.5` how far they reach outwards · `c` = `"#c99a6b"` colour<br>
`{ "use": "antler" }`

**`beard`** beard below the mouth: soft wool, long locks or a pointed goatee *(flock)*<br>
`kind` = `"wool"` wool, locks, or goat · `size` width; fits the face when left out · `len` = `1` length compared to the width · `c` = `"#fff6ea"` colour<br>
`{ "use": "beard", "kind": "wool" }`

**`braid`** pair of braids or pigtails with a ribbon, at the sides of the head, a pair<br>
`n` = `4` knots; 1 = a loose pigtail · `r` = `0.085` thickness · `c` = `"b"` colour · `ribbon` colour of the ribbon · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "braid", "ribbon": "a" }`

**`brows`** thick eyebrows above the eyes: grandfathers, strict teachers, surprised potatoes, a pair *(flock)*<br>
`size` length; follows the eyes when left out · `r` thickness · `up` distance above the middle of the eyes · `angle` = `10` positive = worried, negative = angry, in degrees · `c` = `"#6b4636"` colour<br>
`{ "use": "brows", "c": "#fff6ea", "angle": 12 }`

**`bun`** round bun of hair, wool or dough on top; "mirror": true makes two<br>
`r` = `0.15` radius · `c` = `"b"` colour · `band` ribbon around it · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "bun", "band": "a" }`

**`comb`** cockscomb with round lobes on top, and wattles under the beak if you like<br>
`size` = `0.24` width · `n` = `3` lobes · `turn` = `58` turned to the side in degrees, so that all lobes show from the front · `c` = `"#e5484d"` colour · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "comb" }`

**`crest`** row over the middle of the head and down the back: dinosaur plates, dragon spikes, a mohawk<br>
`kind` = `"plate"` plate, spike, bump, or one sail · `n` = `5` how many · `size` = `0.24` height of the largest · `from` = `52` where the row starts: 0 = face, 90 = top of the head, 180 = middle of the back · `to` = `196` where it ends · `turn` = `0` turns the row sideways in degrees, so that it shows from the front · `c` = `"b"` colour · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "crest" }`

**`feather`** one big feather, at the side of the head unless it gets a place *(satin)*<br>
`size` = `0.5` length · `w` = `0.34` width compared to the length · `bend` = `24` how far the tip bends over, in degrees · `c` = `"b"` colour · `quill` colour of the quill · `paint` paint layers<br>
`{ "use": "feather", "quill": "#fff6e6" }`

**`mane`** ring around the face, seen from the front: lion mane, sunflower, sun rays, ruff of pages. Sits behind the face<br>
`kind` = `"petal"` petal, lock (hair), fluff (wool balls), leaf, ray (sun), page (paper) · `n` = `14` how many in the ring · `size` [width, length] of one; fits the head when left out · `rows` = `2` 1 or 2 rings; the second one stands between the first · `y` height of the middle · `z` how far in front · `c` = `"b"` colour · `c2` colour of the ring behind · `lean` = `16` degrees the tips lean back, negative leans to the viewer · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "mane", "kind": "petal", "c": "#ffc845", "c2": "#f0a53a" }`

**`moustache`** moustache between eyes and mouth; lower the mouth a little with "mouthY" *(flock)*<br>
`kind` = `"curl"` curl (tips turn up), walrus (hangs down), brush (short) · `size` width; fits the face when left out · `y` height above or below the eyes, -0.12 for example · `c` = `"#6b4636"` colour<br>
`{ "use": "moustache", "kind": "curl" }`

**`shell`** shell: a ribbed scallop behind the body, a turtle dome on the back, or a wound cone<br>
`kind` = `"scallop"` scallop, turtle, or cone · `size` size; follows the figure when left out · `c` = `"b"` colour · `rim` colour of the rim or the grooves · `paint` paint layers · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "shell", "kind": "scallop", "c": "#ffb3a0" }`

**`spikes`** coat of small cones over back and top, the face stays free: hedgehog, cactus, chestnut<br>
`n` = `70` how many · `size` = `0.13` length · `r` = `0.032` thickness at the root · `v` = `[0.2, 0.97]` lowest and highest place on the body, 0..1 · `face` = `0.5` share of the way around that stays free in front · `c` = `"b"` colour · `tip` light tips · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "spikes", "tip": "b+40" }`

**`trunk`** elephant trunk below the eyes that swings and curls up at the end; use "mouth": false or put the mouth beside it<br>
`len` = `0.5` length · `r` = `0.1` thickness at the root · `curl` = `1` 1 = the tip curls up, -1 = it curls in, 0 = straight · `side` = `0.3` swings to the side · `c` = `"a"` colour · `bands` rings · `tip` colour of the tip · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "trunk" }`

**`tusk`** pair of tusks beside the mouth: walrus, elephant, warthog, a pair *(pearl)*<br>
`len` = `0.17` length · `r` = `0.032` thickness · `x` distance from the middle · `up` = `-1` -1 points down like a walrus, 1 curves up like an elephant · `c` = `"#fff6e2"` colour<br>
`{ "use": "tusk" }`

**`whiskers`** three fine whiskers on each cheek, a pair<br>
`len` = `0.19` length · `r` = `0.0075` thickness · `c` = `"#ffffff"` colour<br>
`{ "use": "whiskers", "c": "#5a4046" }`

#### Hats

**`hat`** hat; every kind has its own natural finish<br>
`kind` = `"bowler"` shape of the hat · `r` radius of the opening; fits the head when left out · `c` = `"b"` colour · `band` ribbon, peak of the cap, pom-pom of the party hat, jewels of the crown · `paint` paint layers · `bands` rings · `mat` finish<br>
`{ "use": "hat", "kind": "bowler", "band": "a" }`

#### Worn on the head

**`bubble`** glass bubble with a locking collar around the head: astronaut, fish bowl, snow globe<br>
`R` radius of the glass; holds the head when left out · `r` [x, y, z] radii instead of R · `collar` radius of the collar · `collarY` height of the collar relative to the middle · `glass` = `"#dff2ff"` tint of the glass · `alpha` = `0.08` opacity of the glass · `c` = `"#f4f1ea"` colour of the collar · `trim` second ring below the collar<br>
`{ "use": "bubble", "trim": "b" }`

**`glasses`** glasses in front of the eyes *(gloss)*<br>
`r` radius of a lens; follows the eyes when left out · `gap` distance of the lenses; follows the eyes when left out · `t` = `0.016` thickness of the frame · `back` length of the temples · `out` = `"circle"` outline of the lenses · `c` = `"b"` colour<br>
`{ "use": "glasses" }`

**`headphones`** headphones: band across the head and two cushioned cups, fitted to the head<br>
`w` half width of the head · `h` height of the band above the cups · `cup` = `0.17` radius of the cups · `c` = `"b"` colour · `dark` = `"#3a3346"` colour of the cushions · `ring` ring on the cups<br>
`{ "use": "headphones", "ring": "b+30" }`

**`nightcap`** night cap: fluffy cuff, soft cone that falls to one side, pom-pom *(cloth)*<br>
`R` radius of the opening; fits the head when left out · `dir` = `1` falls to the viewer's right (1) or left (-1) · `c` = `"b"` colour · `trim` = `"#ffffff"` colour of cuff and pom-pom · `pom` = `0.1` radius of the pom-pom · `path` own curve of the cone · `radii` own radii of the cone · `bands` rings · `paint` paint layers<br>
`{ "use": "nightcap", "dir": 1 }`

#### Worn on the body

**`bow`** ribbon bow with two loops, on the chest unless it gets another place *(satin)*<br>
`size` half width; follows the size of the face when left out · `c` = `"b"` colour · `dark` colour of the hanging ends · `knot` colour of the knot · `tails` = `0.95` length of the ends, 0 = none<br>
`{ "use": "bow" }`

**`cape`** soft cape that hangs from a rolled collar behind the neck, clears the body and swings *(cloth)*<br>
`w` [width at the shoulders, width at the hem] · `len` length; down to the floor when left out · `t` = `0.03` thickness · `wrap` how far it reaches around the body, smaller = further · `folds` = `[3, 0.05]` [number of folds, depth] · `kick` = `0.25` swing of the hem away from the body · `hem` height of a scalloped hem · `flare` wider towards the hem · `c` = `"b"` colour · `paint` paint layers · `chain` = `3` number of joints · `wave` motion of the joints<br>
`{ "use": "cape", "c": "b" }`

**`scarf`** scarf or collar, snug around the neck, with a hanging end, with a bell if you like *(cloth)*<br>
`R` radius of the neck, or [half width, half depth] · `r` = `0.06` thickness · `c` = `"b"` colour · `ribs` number of knitted ribs · `end` = `0.26` length of the hanging end, 0 = none · `bell` colour of a jingle bell · `bellSize` = `0.075` size of the bell<br>
`{ "use": "scarf", "mat": "knit" }`

#### Clothes

**`backpack`** backpack that shows beside the body, with straps in front *(cloth)*<br>
`size` height · `c` = `"b"` colour · `flap` colour of the flap and the straps<br>
`{ "use": "backpack", "flap": "b-24" }`

**`beads`** necklace, garland or prayer chain of beads around the body *(pearl)*<br>
`y` height at the back · `sag` = `0.1` how far it hangs lower in front · `n` = `16` how many · `r` = `0.04` radius · `cs` = `["b"]` colours in turns<br>
`{ "use": "beads", "cs": ["#fff6ea", "#ff9db0"] }`

**`belt`** belt around the body with a buckle; also seat belts, barrel hoops, the ribbon of a present *(satin)*<br>
`y` height · `w` = `0.085` width · `c` = `"b"` colour · `buckle` = `"#eab54a"` colour of the buckle · `kind` = `"buckle"` what is in front<br>
`{ "use": "belt" }`

**`buttons`** column of buttons down the front *(gloss)*<br>
`n` = `3` how many · `size` = `0.085` width · `from` lowest height · `to` highest height · `c` = `"b"` colour · `out` = `"circle"` outline: circle, heart, star, flower...<br>
`{ "use": "buttons" }`

**`collar`** collar around the neck<br>
`kind` = `"ruff"` ruff (pleated paper), shirt (two points), jester (points with bells), fur, sailor (cape with stripe) · `y` height · `size` = `0.14` width · `c` = `"#ffffff"` colour · `c2` second colour: bells, stripe, every other point · `mat` finish<br>
`{ "use": "collar", "kind": "ruff" }`

**`fringe`** row that hangs around the body: threads of a lamp shade, icicles, drips, tassels, beads, lace<br>
`kind` = `"thread"` thread, icicle, drop, tassel, bead, or lace · `y` height · `R` radius, or [half width, half depth], if it hangs from something wider than the body · `n` = `26` how many around · `len` = `0.12` length · `c` = `"b"` colour · `c2` colour of every second one · `mat` finish<br>
`{ "use": "fringe", "kind": "tassel", "n": 14 }`

**`medal`** medal or badge on a ribbon, on the chest unless it gets a place *(metal)*<br>
`size` = `0.13` width · `c` = `"#f2b83c"` colour of the disc · `ribbon` = `"b"` colour of the ribbon · `icon` = `"star"` outline on the disc: star, heart, spark, leaf...<br>
`{ "use": "medal" }`

**`pocket`** pocket or pouch on the belly; what is in "holds" looks out of it *(cloth)*<br>
`size` = `[0.34, 0.26]` [width, height] · `c` = `"b"` colour · `seam` stitches · `holds` parts that look out; [0, 0, 0] is the middle of the opening<br>
`{ "use": "pocket", "seam": "#fff6e6" }`

**`skirt`** skirt, gown, tutu, lamp shade or curtain with soft folds around the lower body *(cloth)*<br>
`y` height of the waist · `len` length; ends just above the floor when left out · `flare` = `1.45` width of the hem compared to the waist; 2.4 for a tutu with a short length · `folds` = `11` number of folds, 0 = smooth · `depth` = `0.09` depth of the folds · `c` = `"b"` colour · `hem` colour of the hem · `band` ribbon at the waist · `paint` paint layers<br>
`{ "use": "skirt", "hem": "b+30" }`

**`tassel`** single tassel or pom-pom on a cord, hangs from the tip of a hat, a tail, a zipper<br>
`kind` = `"tassel"` tassel or pompom · `size` = `0.16` length · `cord` = `0.08` length of the cord · `c` = `"b"` colour · `c2` colour of cord and knot · `mat` finish<br>
`{ "use": "tassel", "on": { "at": "temple" } }`

**`tie`** necktie with a knot *(satin)*<br>
`len` length · `c` = `"b"` colour · `paint` paint layers<br>
`{ "use": "tie", "paint": [{ "p": "stripes", "c": "b+30", "n": 5, "slant": 1 }] }`

**`zipper`** zip with teeth and a slider down the front: sleeping bags, tents, suitcases, onesies<br>
`from` lowest height · `to` highest height · `c` = `"#dfe5ee"` colour of teeth and slider · `tape` colour of the tape · `open` = `true` slider at the top end<br>
`{ "use": "zipper", "tape": "b" }`

#### Leaves, drops and food

**`drop`** water drop with the tip up; floats beside the head unless it gets a place *(gloss)*<br>
`size` = `0.1` radius · `lean` = `0` bends the tip to one side · `c` = `"#bfe9ff"` colour<br>
`{ "use": "drop", "size": 0.14 }`

**`flower`** daisy that faces the viewer, with or without a stem *(satin)*<br>
`size` width · `petals` = `6` number of petals · `c` = `"#ffffff"` colour of the petals · `heart` = `"#ffc845"` colour of the middle · `stem` = `0` length of the stem · `stemC` = `"#6fa053"` colour of the stem · `tilt` = `[0, 0, 0]` turn of the blossom on its stem<br>
`{ "use": "flower", "size": 0.3 }`

**`leaf`** broad leaf with a midrib, bent over a head like a hat *(satin)*<br>
`size` [width, length]; fits the head when left out · `c` = `"b"` colour · `veins` colour of the veins · `curl` radius of the bend along the leaf, negative hangs down · `wrap` radius of the bend across · `stalk` = `true` with a stalk · `stalkC` colour of the stalk · `stem` own curve of the stalk<br>
`{ "use": "leaf" }`

**`moss`** cushion of moss, snow, foam or wool that hugs a rounded top *(flock)*<br>
`r` [x, y, z] radii; fits the head when left out · `bumps` = `30` number of bumps · `amp` = `0.26` depth of the bumps · `seed` = `3` another number gives another cushion · `c` = `["b-12", "b+12", 0.35, 0.95]` colour · `c2` colour of the small tufts · `tufts` small tufts: [x, y, z, radius]<br>
`{ "use": "moss" }`

#### Plants

**`cherry`** cherry, berry or grape on its stem; "n": 2 makes a pair *(gloss)*<br>
`n` = `1` number of cherries · `r` = `0.09` radius · `c` = `"#d8324a"` colour · `stem` = `"#6f8f45"` colour of the stem · `leaf` = `true` with a small leaf<br>
`{ "use": "cherry" }`

**`grass`** tuft of grass blades or wild hair, on top unless it gets a place *(satin)*<br>
`n` = `7` blades · `size` = `0.26` length · `r` = `0.028` thickness · `spread` = `1` how far they fall apart · `c` = `"#7bb35a"` colour<br>
`{ "use": "grass" }`

**`icing`** melting cap that runs down the head in tongues: icing, snow, cheese, honey, wet paint *(cream)*<br>
`down` = `0.34` how far down it reaches, share of the head height · `drip` = `0.13` length of the tongues · `n` = `8` tongues · `seed` = `1` another number gives other tongues · `t` = `0.035` thickness · `c` = `"#ffffff"` colour · `paint` paint layers<br>
`{ "use": "icing", "c": "#ffb3cf" }`

**`mushroom`** mushroom with a dotted cap: a small one beside the feet, or a cap as a hat with "stem": 0 *(gloss)*<br>
`r` = `0.14` radius of the cap · `stem` = `0.16` length of the stem · `c` = `"#e5484d"` colour of the cap · `dots` colour of the dots · `stemC` = `"#fff3e0"` colour of stem and gills<br>
`{ "use": "mushroom", "dots": "#fff6e6" }`

**`petals`** ring of petals or leaves around the body: flower skirt, leaf collar, artichoke, tulip cup<br>
`y` height; the neck when left out · `n` = `8` petals in one ring · `size` [width, length] of one petal · `tilt` = `60` 0 = hangs straight down, 90 = sticks out, 180 = stands up · `rows` = `1` rings above each other · `out` = `"petal"` outline: petal, leaf, heart, drop, rect, shell... · `curl` = `0.9` radius of the bend, smaller curls more; negative curls the other way · `c` = `"b"` colour · `c2` colour of every second petal · `paint` paint layers · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "petals", "c": "#6fa053", "out": "leaf" }`

**`sprinkles`** sugar sprinkles, seeds or confetti scattered over a part (default: over the icing or the head) *(gloss)*<br>
`host` id of the part they lie on · `n` = `26` how many · `size` = `0.05` length · `kind` = `"rod"` rod, ball, seed, or star · `v` = `[0.6, 0.97]` lowest and highest place on the host, 0..1 · `cs` = `["#ff7aa2", "#ffd45c", "#6cc5f0", "#8fd07a", "#ffffff"]` colours in turns · `seed` = `5` another number gives another scatter<br>
`{ "use": "sprinkles" }`

**`stalk`** what grows on top of fruit and vegetables *(satin)*<br>
`kind` = `"apple"` apple (stem, leaf), tomato (green star), radish (leaves), pineapple (crown), pumpkin (thick stem) · `size` = `0.3` height · `c` = `"#6fa053"` colour of the leaves · `stem` = `"#8a6a45"` colour of the stem<br>
`{ "use": "stalk", "kind": "apple" }`

**`swirl`** swirl of whipped cream, soft ice or meringue, on the head unless it gets a place *(cream)*<br>
`r` radius · `h` = `1.25` height compared to the radius · `ribs` = `6` ridges · `c` = `"#fff8ec"` colour<br>
`{ "use": "swirl" }`

**`twig`** small branch with leaves; a perch, a nose, an arm of a snowman ("mirror": true) *(wood)*<br>
`len` = `0.4` length · `r` = `0.024` thickness · `c` = `"#8a6a45"` colour · `leaf` colour of the leaves<br>
`{ "use": "twig", "leaf": "#7bb35a" }`

**`vine`** vine, garland, ribbon or string of lights that winds around the body *(satin)*<br>
`from` lowest height · `to` highest height; stays below the mouth when left out · `turns` = `1.5` times around · `r` = `0.018` thickness of the vine · `n` = `8` leaves, beads or lights along it · `kind` = `"leaf"` what hangs on it · `size` = `0.11` size of a leaf or bead · `c` = `"#6fa053"` colour of the vine · `cs` colours of the leaves or beads, in turns<br>
`{ "use": "vine" }`

#### Sky, water and fire

**`bubbles`** a few soap bubbles, sparks or snow balls floating beside the head *(glass)*<br>
`n` = `4` how many · `r` = `0.07` radius of the largest · `side` = `1` 1 = the viewer's right, -1 = left, 0 = both sides · `c` = `"#bfe4ff"` colour<br>
`{ "use": "bubbles" }`

**`cloud`** cushion of round cloud puffs under the figure; also snow drifts, foam, wool *(matte)*<br>
`size` [half width, height, half depth]; a little wider than the figure when left out · `n` = `9` puffs around · `c` = `"#ffffff"` colour<br>
`{ "use": "cloud", "c": ["#dfeaf7", "#ffffff", 0.1, 0.8] }`

**`crystal`** cluster of cut crystals or ice, on the head unless it gets a place *(jelly)*<br>
`n` = `3` crystals · `size` = `0.3` height of the largest · `r` = `0.28` width compared to the height · `c` = `"b"` colour<br>
`{ "use": "crystal", "c": "#a9c8ff" }`

**`moon`** plump crescent moon, on the tip of the head unless it gets a place; also good as a body<br>
`size` = `0.34` height · `fat` = `1` thickness · `turn` = `-20` tilt in degrees; 0 opens to the right, 180 to the left · `c` = `"#ffe08a"` colour · `paint` paint layers · `mat` finish<br>
`{ "use": "moon" }`

**`puddle`** flat pool on the floor with a ripple: water, melted ice, spilled paint *(gloss)*<br>
`r` half width, or [half width, half depth] · `seed` = `2` another number gives another outline · `c` = `"#8fd0ee"` colour · `ripple` colour of a ring on the water<br>
`{ "use": "puddle", "ripple": "#d6f1fb" }`

**`rainbow`** rainbow arch behind the head; any row of colours *(vinyl)*<br>
`size` half width; frames the head when left out · `r` thickness of one stripe · `cs` = `["#f0605a", "#f7a541", "#f7dc5a", "#6cc17a", "#5a9fe0"]` colours from outside to inside<br>
`{ "use": "rainbow" }`

**`splash`** crown of water that jumps up around the base, with drops on its tips *(jelly)*<br>
`n` = `9` tongues · `h` = `0.34` height · `R` radius, or [half width, half depth] · `c` = `"#9fdcf5"` colour · `drop` colour of the drops<br>
`{ "use": "splash" }`

**`star`** plump star that faces the viewer, on the tip of the head unless it gets a place *(ember)*<br>
`size` = `0.3` width · `points` = `5` number of points · `inner` = `0.55` depth of the notches, 0.3 = sharp, 0.8 = round · `puff` = `1` how plump it is · `c` = `"#ffd45c"` colour<br>
`{ "use": "star" }`

**`steam`** soft curls of steam, smoke or breath that rise from the top and sway *(gauze)*<br>
`n` = `2` curls · `size` = `0.36` height · `r` = `0.045` thickness · `gap` = `0.18` distance between the curls · `c` = `"#ffffff"` colour<br>
`{ "use": "steam", "c": "#f3f6fb" }`

#### Little things

**`bell`** half-dome alarm bell with a knob: a pair of ears for a clock, or one bicycle bell<br>
`r` = `0.2` radius · `c` = `"#eab54a"` colour · `knob` colour of the knob<br>
`{ "use": "bell", "r": 0.22 }`

**`button`** sewing button with four holes, on the belly unless it gets a place *(gloss)*<br>
`size` = `0.2` width · `c` = `"b"` colour · `hole` colour of the holes<br>
`{ "use": "button", "size": 0.3 }`

**`flame`** candle, lamp or hair flame: a plump drop whose tip curls, with smaller tongues against it<br>
`size` = `0.5` height · `w` = `0.42` width compared to the height · `curl` = `0.5` curl of the tip, -1..1 · `c` = `"#ff8a2a"` colour of the tip · `tip` = `"#ffd45c"` colour of the root · `from` = `0.75` start of the fade · `to` = `0` end of the fade · `glow` = `0.8` how strongly it shines · `core` bright heart in front · `licks` small tongues: [x, y, z, size, roll]<br>
`{ "use": "flame", "core": "#fff3c0", "licks": [[0.1, 0.02, 0.02, 0.5, -20]] }`

**`jingle`** round jingle bell that hangs from its ring<br>
`size` = `0.08` radius · `c` = `"#f2b83c"` colour<br>
`{ "use": "jingle", "size": 0.12 }`

**`marshmallow`** soft cylinder: marshmallow, cork, drum, cushion; on the head, or as a pair with "mirror": true *(matte)*<br>
`r` = `0.1` radius · `h` = `0.17` height · `c` = `"#fff6f0"` colour · `paint` paint layers<br>
`{ "use": "marshmallow", "r": 0.16, "h": 0.24 }`

**`needle`** sewing needle or sting, tip away from the skin; at the tail end unless it gets a place<br>
`len` = `0.5` length · `r` = `0.022` thickness · `c` = `"#dfe5ee"` colour · `eye` with an eye at the blunt end<br>
`{ "use": "needle" }`

**`peg`** wooden clothes peg, jaws down; bites the top of the head unless it gets a place<br>
`size` = `0.34` length · `c` = `"#d9a566"` colour<br>
`{ "use": "peg", "size": 0.4 }`

**`pillow`** plump pillow with piping; lies on the head unless it gets a place *(cloth)*<br>
`size` = `[0.7, 0.46]` [width, depth] · `puff` = `0.12` how thick it is stuffed · `c` = `"#ffffff"` colour · `pipe` = `"b"` colour of the piping · `paint` paint layers<br>
`{ "use": "pillow" }`

**`wheel`** pair of wheels: prams, roller skates, suitcases, toy trains, a pair *(gloss)*<br>
`r` = `0.14` radius · `w` = `0.1` width of the tyre · `x` distance from the middle; at the sides of the figure when left out · `z` = `0` how far in front · `c` = `"#4a4452"` colour of the tyre · `hub` = `"b"` colour of the hub<br>
`{ "use": "wheel", "r": 0.18 }`

**`windkey`** wind-up key for clocks and toys on the back; it turns slowly<br>
`size` = `0.2` height · `c` = `"#eab54a"` colour<br>
`{ "use": "windkey", "on": { "at": "temple", "sink": 0.02 } }`

#### Tools and parts of machines

**`balloon`** balloon on a string; tied to the head unless it gets a place *(gloss)*<br>
`r` = `0.2` radius · `string` = `0.34` length of the string · `out` = `"round"` round, heart, or star · `c` = `"b"` colour · `paint` paint layers<br>
`{ "use": "balloon" }`

**`bulb`** light bulb with a screw base: an idea above the head, or a nose; tip up *(ember)*<br>
`r` = `0.12` radius of the glass · `c` = `"#ffe9a8"` colour of the light · `base` = `"#c9ced6"` colour of the screw<br>
`{ "use": "bulb" }`

**`bunting`** garland of small pennants around the body *(cloth)*<br>
`y` height · `n` = `10` pennants · `size` = `0.13` length of a pennant · `cs` = `["#f0605a", "#ffd45c", "#6cc5f0", "#8fd07a"]` colours in turns · `cord` = `"#fff6e6"` colour of the cord · `out` = `"flag"` flag, circle, heart, or star<br>
`{ "use": "bunting" }`

**`flag`** flag or pennant on a pole that waves *(cloth)*<br>
`kind` = `"flag"` flag or pennant · `size` = `[0.3, 0.2]` [length, height] of the cloth · `pole` = `0.42` length of the pole · `side` = `1` 1 blows to the right, -1 to the left · `c` = `"b"` colour · `poleC` = `"#b98452"` colour of the pole · `paint` paint layers<br>
`{ "use": "flag", "kind": "pennant" }`

**`gear`** cog wheel that turns slowly; at the side unless it gets a place *(metal)*<br>
`size` = `0.3` width · `teeth` = `9` number of teeth · `c` = `"#eab54a"` colour · `hub` colour of the hub<br>
`{ "use": "gear" }`

**`handle`** handle: ear of a cup at the side, bail of a bucket over the head, or a small grip on top<br>
`kind` = `"cup"` cup, bucket, or grip · `size` size; fits the figure when left out · `r` thickness · `c` = `"b"` colour · `knob` ball joints or wooden grip · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "handle", "kind": "cup" }`

**`key`** old door key; on the belly unless it gets a place *(metal)*<br>
`size` length · `c` = `"#eab54a"` colour · `bow` = `"circle"` outline of the grip: circle, heart, flower, star...<br>
`{ "use": "key", "bow": "heart" }`

**`lantern`** small lantern that shines, hangs from its ring: in a hand, on a tail, on a stick *(gloss)*<br>
`size` = `0.26` height · `c` = `"#3f4a5a"` colour of the frame · `light` = `"#ffd45c"` colour of the light<br>
`{ "use": "lantern", "on": { "at": "temple" } }`

**`lid`** lid with a knob for pots, jars, teapots, bins; lies on the head like a flat hat<br>
`r` radius; as wide as the head when left out · `h` = `0.42` height compared to the radius · `c` = `"b"` colour · `knob` colour of the knob · `tilt` = `6` lifted at one side, in degrees · `bands` rings · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "lid", "knob": "a" }`

**`propeller`** propeller that spins: on a cap, on the nose of a plane ("axis": "z"), or as a rotor *(gloss)*<br>
`r` = `0.3` length of a blade · `n` = `2` blades · `stick` = `0.08` length of the shaft · `axis` = `"y"` y: lies flat on top; z: faces the viewer · `speed` = `0.6` turns per second · `c` = `"b"` colour of the blades · `c2` colour of every second blade · `hub` = `"#eab54a"` colour of the hub<br>
`{ "use": "propeller", "c2": "a+20" }`

**`rope`** rope wound around the body, with a knot and two ends in front *(cloth)*<br>
`y` height of the lowest turn · `n` = `2` turns · `r` = `0.032` thickness · `knot` = `true` knot in front · `c` = `"#d9b67a"` colour<br>
`{ "use": "rope" }`

**`spout`** spout at the side: teapot, watering can with a sprinkler head, or a tap<br>
`kind` = `"tea"` tea, can, or tap · `size` length; fits the figure when left out · `side` = `-1` -1 = the viewer's left, 1 = right · `c` = `"a"` colour · `c2` sprinkler head, rim or handle of the tap · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "spout", "kind": "tea" }`

**`spring`** coil spring that grows upwards: jack-in-the-box, antenna, a leg ("bone": "root") *(steel)*<br>
`r` = `0.13` radius of the coil · `h` = `0.34` height · `turns` = `4` number of turns · `wire` = `0.022` thickness of the wire · `bend` = `0` bends to the side, in degrees · `c` = `"#c9ced6"` colour<br>
`{ "use": "spring", "h": 0.4 }`

**`tool`** something to hold, long axis up, grip at the origin: put it in "holds" of an arm or give it a place<br>
`kind` = `"spoon"` spoon, brush (paint), pencil, broom, wand (star), straw (drinking), hammer, glass (magnifier) · `size` = `0.5` length · `c` = `"#c9955c"` colour of the handle · `c2` colour of the head: bristles, star, straw stripes, lens rim · `mat` finish of the handle<br>
`{ "use": "tool", "kind": "wand", "c2": "#ffd45c", "on": { "at": "temple", "upright": 1 } }`

**`umbrella`** umbrella above the head, open or closed; hold it with "holds" of the arm or let it stand on the head *(satin)*<br>
`r` radius of the canopy · `stick` length of the stick · `open` = `true` open or closed · `n` = `8` panels · `c` = `"b"` colour · `c2` colour of every second panel · `handle` = `"#b98452"` colour of stick and hook<br>
`{ "use": "umbrella", "c2": "#fff6e6" }`

#### Parts of buildings

**`anchor`** anchor; hangs on the chest unless it gets a place *(steel)*<br>
`size` = `0.3` height · `c` = `"#7d8794"` colour<br>
`{ "use": "anchor" }`

**`battlement`** ring of battlements on top: castles, sand castles, chess towers<br>
`n` = `8` number of teeth · `r` radius; as wide as the head when left out · `h` = `0.13` height of a tooth · `c` = `"a"` colour · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "battlement" }`

**`book`** book: closed and standing, or open like wings; also a hat, a roof, a pair of wings *(cloth)*<br>
`size` = `[0.4, 0.5, 0.12]` [width, height, thickness] of the closed book · `open` = `0` degrees between the two halves, 0 = closed, 150 = wide open · `c` = `"b"` colour of the cover · `page` = `"#fff3dc"` colour of the pages · `paint` paint layers on the front cover<br>
`{ "use": "book", "size": [0.34, 0.42, 0.1] }`

**`box`** open cardboard box with flaps around the lower body: a nest, a car, a pair of trousers *(paper)*<br>
`size` [width, height, depth]; fits the figure when left out · `flaps` = `34` how far the flaps hang down, in degrees; -90 = closed box · `c` = `"#d9a566"` colour · `tape` strip of tape on the front · `paint` paint layers on the front<br>
`{ "use": "box", "tape": "#c98f4e" }`

**`crate`** wicker basket, wooden bucket or flower pot that the figure sits in<br>
`kind` = `"basket"` basket, pot, bucket, cup, or nest · `r` radius of the rim; fits the figure when left out · `h` = `0.34` height · `c` = `"#d9a566"` colour · `rim` colour of the rim · `paint` paint layers · `mat` finish<br>
`{ "use": "crate", "kind": "pot", "c": "#c9705a" }`

**`door`** little door with a knob and a step, in front of the body *(wood)*<br>
`size` = `[0.24, 0.34]` [width, height] · `out` = `"arch"` arch, rect, or circle · `c` = `"b"` colour · `frame` colour of the frame · `knob` = `"#eab54a"` colour of the knob<br>
`{ "use": "door", "frame": "#fff3dc" }`

**`funnel`** horn or funnel: gramophone, trumpet bell, megaphone, ship chimney; opens along +y *(metal)*<br>
`r` = `0.24` radius of the opening · `len` = `0.4` length · `neck` = `0.05` radius of the narrow end · `n` = `8` petals of the opening, 0 = round · `bend` = `0` bends over, in degrees · `c` = `"b"` colour · `inside` colour of the inside<br>
`{ "use": "funnel", "on": { "at": "horn", "upright": 0.4 } }`

**`headlight`** pair of round lamps: cars, buses, trains, robots, a pair *(steel)*<br>
`r` = `0.08` radius · `x` distance from the middle · `y` height · `c` = `"#c9ced6"` colour of the rim · `light` = `"#fff0b8"` colour of the light<br>
`{ "use": "headlight" }`

**`knob`** round dial knob with a mark: radios, ovens, record players; faces the viewer *(gloss)*<br>
`r` = `0.075` radius · `c` = `"b"` colour · `mark` = `"#fff6e6"` colour of the mark · `turn` = `-40` direction of the mark in degrees, 0 = up<br>
`{ "use": "knob", "at": [0, 0.2, 0.52] }`

**`lens`** camera or binocular lens that looks at the viewer: robots, cameras, telescopes, a single eye *(gloss)*<br>
`r` = `0.15` radius · `long` = `0.1` how far it sticks out · `c` = `"#4a4452"` colour of the tube · `rim` ring in front · `glass` = `"#3b5b86"` colour of the glass<br>
`{ "use": "lens", "at": [0, 0.24, 0.46], "rim": "#eab54a" }`

**`lifebuoy`** swimming ring around the body with coloured quarters and a rope *(gloss)*<br>
`y` height · `r` = `0.13` thickness · `c` = `"#ffffff"` colour · `c2` = `"#f0605a"` colour of the quarters · `rope` colour of the rope<br>
`{ "use": "lifebuoy", "rope": "#e9d3a4" }`

**`roof`** roof that sits on the head like a hat: gable, cone or thatch, with a smoking chimney if you like<br>
`kind` = `"gable"` gable, cone, or thatch · `size` [half width, height, half depth]; fits the head when left out · `c` = `"b"` colour · `chimney` colour of a chimney · `paint` paint layers instead of the tiles · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "roof", "kind": "gable", "chimney": "#c9705a" }`

**`sail`** mast with a sail and a pennant: paper boats, rafts, bath tubs *(cloth)*<br>
`h` = `0.7` height of the mast · `w` = `0.5` width of the sail · `kind` = `"triangle"` triangle or square · `c` = `"#fff6e6"` colour of the sail · `mast` = `"#b98452"` colour of the mast · `pennant` colour of the pennant · `paint` paint layers on the sail<br>
`{ "use": "sail", "pennant": "b", "h": 0.6 }`

**`smoke`** ball of smoke, popcorn or dust made of soft puffs; from a chimney or behind the feet *(matte)*<br>
`size` = `0.26` width · `n` = `5` puffs · `c` = `"#ffffff"` colour<br>
`{ "use": "smoke", "on": { "at": "top" }, "c": "#eef1f6" }`

**`speaker`** round loudspeaker with a grille: radios, robots, cassettes; faces the viewer *(gloss)*<br>
`r` = `0.15` radius · `c` = `"#4a4452"` colour of the cone · `rim` = `"b"` colour of the rim<br>
`{ "use": "speaker", "at": [0, 0.22, 0.5] }`

**`tower`** small tower with a pointed roof and a lit window: "mirror": true makes a pair like ears<br>
`r` = `0.13` radius · `h` = `0.34` height of the wall · `c` = `"a"` colour of the wall · `roof` = `"b"` colour of the roof · `light` colour of the window · `flat` = `false` battlements instead of a roof · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "tower", "light": "#ffd45c", "mirror": true }`

**`window`** window with a frame that glows from inside: house, ship (round), castle (arch), bus<br>
`out` = `"arch"` arch, circle (porthole), or rect · `size` = `[0.17, 0.22]` [width, height] · `c` = `"b"` colour of the frame · `light` = `"#ffd45c"` colour of the light, dark blue for an unlit window · `cross` = `true` with bars · `mat` finish; the finish of the whole creature when left out<br>
`{ "use": "window" }`
<!-- end -->
