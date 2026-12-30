---
id: T-093
title: Draw the missing scenery of the garden, the kitchen and the fair
phase: 1
tier: haiku
size: M
area: art
status: done
needs: []
files: [packages/content/looks/props/grass-blade-tree.json (new), packages/content/looks/props/daisy-parasol.json (new), packages/content/looks/props/flowerpot-house.json (new), packages/content/looks/props/broccoli-tree.json (new), packages/content/looks/props/whisk-bush.json (new), packages/content/looks/props/butter-boulder.json (new), packages/content/looks/props/salt-shaker-lamp.json (new), packages/content/looks/props/waiting-chair.json (new), packages/content/looks/props/toast-raft.json (new), packages/content/looks/props/loaf-castle.json (new), packages/content/looks/props/toaster-volcano.json (new), packages/content/looks/props/popcorn-tree.json (new), packages/content/looks/props/sugar-cloud-bush.json (new), packages/content/looks/props/striped-tent.json (new), packages/content/looks/props/little-carousel.json (new), packages/content/looks/props/bulb-garland-post.json (new), packages/content/looks/props/queue-rope.json (new), packages/content/looks/props/swan-boat.json (new), packages/content/looks/props/helter-skelter.json (new), packages/content/looks/props/well-crumb-kingdom.json (new), packages/content/looks/props/well-hullabaloo-fair.json (new)]
verify: npm run build -w @game/creature-factory -- --only=grass-blade-tree,daisy-parasol,flowerpot-house,broccoli-tree,whisk-bush,butter-boulder,salt-shaker-lamp,waiting-chair,toast-raft,loaf-castle,toaster-volcano,popcorn-tree,sugar-cloud-bush,striped-tent,little-carousel,bulb-garland-post,queue-rope,swan-boat,helter-skelter,well-crumb-kingdom,well-hullabaloo-fair
parts: [props/grass-blade-tree, props/daisy-parasol, props/flowerpot-house, props/broccoli-tree, props/whisk-bush, props/butter-boulder, props/salt-shaker-lamp, props/waiting-chair, props/toast-raft, props/loaf-castle, props/toaster-volcano, props/popcorn-tree, props/sugar-cloud-bush, props/striped-tent, props/little-carousel, props/bulb-garland-post, props/queue-rope, props/swan-boat, props/helter-skelter, props/well-crumb-kingdom, props/well-hullabaloo-fair]
---

## Goal
19 things of the landscape (trees, lamps, boats, houses) and two wishing wells have a name and a size, but no model. The app simply leaves a missing thing out, so Crumb Kingdom and Hullabaloo Fair are empty
fields today: on the map, behind every meeting and in every match. You write one recipe (a JSON file) for each. A thing has no face, two or three colours and one clear shape.

## Read first
- `packages/content/looks/README.md`, sections 2 to 7, 12 and 14. Use the reference behind them only for the words you need.
- `props` and `wellName` in `packages/content/src/realms/backyard-wilds.ts`, `crumb-kingdom.ts`, `hullabaloo-fair.ts`: the sizes. There are no briefs for things: the lines below are the brief.
- Two or three finished recipes in `packages/content/looks/props/`, for example `bucket-house.json`, `well-cozy-hollow.json`, `book-stack.json`.

## What is there already
- `npm run preview -w @game/creature-factory -- popcorn-tree,bucket-house --out build/preview/a.png` draws up to 12 recipes from the front, `--angles` from five sides, `--size 96` small. It takes some
  seconds and needs Chromium once (`npx playwright install chromium`). `build/` is not in git. Things and creatures may stand on the same sheet.
- `npm run build -w @game/creature-factory -- --only=popcorn-tree` writes `build/assets/props/popcorn-tree.glb` and `.webp`. It ends with an error only when a chosen recipe is broken.
- T-095 adds a check without a browser. When it is done, use it first: it is faster than a picture.
- **Size.** Build everything about 1.5 to 2 units high, standing on `y = 0`; the units do not matter, because the file is scaled to one and the app multiplies it by the height below. So a thing that is
  much wider than high gets huge: width divided by height should lie between 0.4 and 1.4.
- **Where they stand.** `arrange()` in `apps/mobile/src/stage/scenes/scenery.ts` puts green, pavement and edge things 2 to 7 metres behind a creature, with their front to the camera. On the map they are small, and
  one walks around them: the back counts too. Things for the water have `y = 0` at the water line. Things for the edge are seen from very far.
- **Triangles.** The factory makes everything as fine as fits into 3,600 and warns above 4,500. Dear are ribs (`flute`), long `scatter`, `row` and `fringe`, and your own `nu` and `nv`: leave those two out.
- **Colours.** 40 of the 126 kit parts (`crate`, `roof`, `flag`, `leaf`, `rope`, `door`, `book`, `spout`, `balloon`, `gear`, `mushroom` and more) shade their colour once again, and then only the browser
  complains: `Cannot read the colour "b-12+30"`. Until T-019 or T-095 has repaired that, give kit parts a plain letter or a hex colour. The palette always needs `a` and `b`.

### A finished recipe, and why it is good
```json
{ "id": "teacup-boat", "name": "Teacup boat", "memory": "Milk ahoy.", "pal": { "a": "#f7efe2", "b": "#5a8fc2", "c": "#e2604a", "d": "#f2b84b", "e": "#a8703f", "t": "#b8703a" }, "mat": "ceramic", "yaw": -24,
  "parts": [
    { "id": "saucer", "shape": "lathe", "prof": [[0, 0.02], [0.36, 0, 0.04], [0.66, 0.1, 0.05], [0.68, 0.13, 0.02], [0.62, 0.13, 0.02], [0.3, 0.06], [0, 0.06]], "c": "a", "bands": [[0.5, 0.57, "b"]] },
    { "id": "body", "shape": "lathe", "at": [0, 0.05, 0], "prof": [[0, 0.01], [0.22, 0, 0.05], [0.42, 0.22, 0.16], [0.5, 0.56, 0.04], [0.46, 0.57, 0.02], [0.42, 0.46], [0, 0.46]], "c": ["a-4", "a+4"], "paint": [{ "p": "bands", "c": "b", "at": [[0.5, 0.55]] }, { "p": "icons", "shape": "flower", "c": "c", "at": [[0.42, 0.34, 0.15, 10], [0.6, 0.3, 0.12]] }, { "p": "icons", "shape": "leaf", "c": "#7bb38a", "at": [[0.5, 0.26, 0.1, 60], [0.34, 0.28, 0.09, -50]] }] },
    { "id": "tea", "shape": "lathe", "at": [0, 0.05, 0], "prof": [[0, 0.49], [0.45, 0.475]], "c": "t", "mat": "jelly" },
    { "id": "ear", "shape": "tube", "path": [[-0.44, 0.5, 0], [-0.7, 0.52, 0], [-0.72, 0.28, 0], [-0.36, 0.18, 0]], "r": [0.045, 0.05, 0.045, 0.04], "c": "a", "nu": 10 },
    { "id": "mast", "shape": "tube", "path": [[0.04, 0.45, 0], [0.05, 1, 0], [0.04, 1.52, 0]], "r": 0.03, "c": "e", "mat": "wood", "nu": 9 },
    { "id": "cloth", "shape": "sheet", "w": [0.18, 0.74], "len": 0.76, "folds": [1, 0.07], "kick": 0.06, "flare": 0.8, "at": [0.06, 1.46, 0.05], "rot": [0, -10, 0], "c": "#fffaf0", "mat": "cloth", "paint": [{ "p": "gingham", "c": "c", "nu": 7, "nv": 7, "a": 0.6 }], "move": ["sway", 4, 0.35] },
    { "use": "flag", "kind": "pennant", "on": null, "at": [0.04, 1.36, 0], "size": [0.26, 0.14], "pole": 0.24, "c": "d" },
    { "id": "tag", "at": [0.36, 0.6, 0.32], "rot": [0, 38, 0], "move": ["dangle", 8, 0.5], "parts": [{ "shape": "tube", "path": [[0, 0.02, 0], [0.01, -0.2, 0.03]], "r": 0.01, "c": "a", "mat": "cloth", "nu": 6, "nv": 4 }, { "shape": "slab", "out": "tag", "size": [0.13, 0.17], "depth": 0.025, "bevel": 0.01, "at": [0.01, -0.28, 0.035], "c": "d", "mat": "paper", "paint": [{ "p": "icons", "shape": "heart", "c": "c", "at": [[0.5, 0.42, 0.07]] }] }] },
    { "use": "tool", "kind": "spoon", "id": "oar", "on": null, "at": [-0.3, 0.52, 0.3], "rot": [38, 0, 52], "size": 0.8, "c": "d", "c2": "d", "mat": "metal" }
  ] }
```
- **It is as high as it is wide.** A cup alone would be a flat dot on the water. Mast, sail and pennant give it an outline that you know from far away.
- **Two things that everybody knows make one new thing:** cup and boat. The tea bag is the joke, the spoon is the oar. Nothing else was added.
- **Three finishes** (`ceramic`, `cloth`, `metal`) and a white body with one blue line: it stands out from blue water and from green grass.
- Flat paint (`bands`, `icons`, `gingham`) instead of geometry: flowers and checks cost nothing.

## Steps
1. Look at the finished ones: `preview … teacup-boat,bucket-house,umbrella-tree,bluebell-lamp,garden-bench,boot-lighthouse,book-stack,well-cozy-hollow,wishing-well --out build/preview/style.png`.
2. Take the things in the order of the lists. Write the biggest part first and give it the `id` `body`: kit parts look for it. Then two to six more parts. Set `yaw` to -20.
3. `preview` with `--angles`, repair, then `--size 96`. Two or three rounds are normal. `memory` is one sentence for a grown-up, `name` the English name.
4. Judge it: **Small:** at 96 pixels you can say what it is. **All round:** nothing hovers, no hole, the back is not empty. **On its ground:** the main colour is not the colour of the ground below it.
   **Neighbours:** on one sheet with four things of the same globe it has another outline and another main colour.
5. After each globe: `npm run tidy -w @game/creature-factory -- <ids>`, commit, push.

#### Backyard Wilds. Ground #74b84e, path #f8f0d4, water #45bfe3. Everything is huge here, because we are small
- **grass-blade-tree** · green · 3.5 to 6.5 m. Grass as high as a tree. Six giant blades from one root: `tube`, 2 long, `r` [0.05, 0.11, 0.09, 0.015], `"asp": [1.5, 0.4]` (flat), `satin`, each bends to another side, colours #5f9f3c, #74b84e, #a5d873, lightest at the tips. The longest one bows under one fat dew drop (`drop`, `glass`). At the root three round clover leaves and a red ladybird as big as a fist. Small: fountain of blades with a drop. There is no trunk: not a palm.
- **daisy-parasol** · green · 2 to 4 m. One daisy is a sunshade for two. Thick stem (`tube`, `r` 0.06, a slight curve, two leaves), flower 1.4 wide, tilted by 35 degrees to us (`flower`, `petals` 14, cream; heart #ffc845). In its shade a striped towel lies on the ground (`slab` `rect`, coral `stripes`) with a small picnic apple. Small: one big tilted daisy.
- **flowerpot-house** · green · 1.8 to 3.2 m. Somebody lives here. Terracotta pot upside down (`lathe`, `matte`, #c9704a, wide rim at the bottom), its saucer upside down as a roof that stands over (`lathe`, #e08a5c), on it a small pot with a yellow flower as chimney. Round green door with cream frame (`slab` and `loop`, `circle`), one lit round window (`ember`), moss on the rim, one flat stone as step. Small: hat, pot, round door. The finished `bucket-house` has a handle and stripes: this one has neither.

#### Crumb Kingdom. Ground #7dc99b, path #fff6e2, river of syrup #c8741c. The breakfast table as a landscape
- **broccoli-tree** · green · 3 to 5.5 m. Thick pale stem (#b7d98a, `tube`, `r` 0.17) that forks into three, on each fork one dark crown (`fluff`, #3f8a4a, `r` 0.44, 0.36 and 0.3, `amp` 0.32), one tiny crown low at the side. In the biggest crown a bite is missing (`dent`, 0.2). Small: broccoli. Crowns dark, stem light, or it melts into the ground.
- **whisk-bush** · green · 1.6 to 2.8 m. A whisk planted with its handle in the ground: short red handle (`lathe`, `wood`), out of it six wire arches (`tube`, `r` 0.022, `metal`) that together make a pear, 1.1 wide and 1.3 high. A blob of pink cream is caught inside (`fluff`) and one dollop hangs over the top. Three green leaves at the handle. Small: wire pear with pink inside.
- **butter-boulder** · green · 1.3 to 2.4 m. A pound of butter as a rock (`ball`, `"sq": 5`, 1.3 wide, 0.9 high, `cream`, #ffd95e), tilted by 5 degrees; its silver-blue paper is peeled down to a crumpled skirt (four `slab`s with own corners), on top one shaved curl (`tube` on a small spiral, flat). Small: yellow block in a paper collar. No cow, no letters.
- **salt-shaker-lamp** · pavement · 1.8 to 2.6 m. The lamp of this land. Post with a foot (`lathe`, red and cream `bands`, 1 high, 0.1 thick), on it a salt shaker: body with eight soft ribs (`lathe`, `"flute": { "n": 8, "a": 0.05 }`, 0.5 wide, `ember`, #fff0b8), steel cap like a dome (`metal`) with seven dark holes (paint `icons`, `circle`). A small heap of salt at the foot. Small: a shaker on a stick.
- **waiting-chair** · pavement · 0.9 to 1.4 m. Keeps a place for somebody who comes late. Small red kitchen chair (#e0433f, `gloss`): four slightly spread legs (`tube`, `r` 0.045), seat 0.7 wide (`ball`, `"sq": 5`), back with three rounded bars, one round checked cushion, a napkin over the back (`sheet`). Small: a red chair, turned a little to us.
- **toast-raft** · water · 1.5 to 2.6 m. A slice of toast lies on the syrup (`slab` `bread`, 1.2 wide, `depth` 0.16, `rot` [-90, 0, 0], `side` #a8652c, top #f3d79a), butter melts in the middle. Mast = wooden skewer (`tube`, `r` 0.03, 1.6 high), sail = one curly lettuce leaf (`slab` `leaf`, 0.8 wide, deformer `wave`), on top a green olive and a red cherry tomato. Small: green sail on bread. The syrup is brown: keep the bread light.
- **loaf-castle** · edge · 4 to 7 m. A tin loaf is the keep (`slab` `bread`, 1.3 wide, 1.3 high, `depth` 0.9), two baguettes stand beside it as towers (`lathe`, 1.9 and 1.6 high, three pale cuts in paint), one with `battlement` of toast cubes, one with a paper flag. Four arch windows with light (`ember`), a gate. Flour on the shoulders (paint `spray`). Small: a castle out of bread.
- **toaster-volcano** · edge · 4 to 7 m. A chrome toaster as a mountain: `ball` with `"sq": 4`, 1.7 wide at the bottom, deformer `taper` so that it gets narrow on top, `metal`. Two slots glow orange, two slices of toast fly out at different heights, one tilted; red jam runs down in three thick tongues (`jelly`, #c8324a). Small: toast above a mountain. No face, no feet: the creature `toastuvius` is somebody else.

#### Hullabaloo Fair. Ground #b3486a, path #ffe7b0, water #3f9fd8, evening sky. Warm lights and stripes
- **popcorn-tree** · green · 3 to 5.5 m. The trunk is a striped box (`lathe`, `"sec": 5`, 0.55 wide at the bottom, 0.75 on top, 0.9 high, red and cream `stripes`), the crown is popcorn that boils over: one `fluff` (0.75, `amp` 0.35, #fff0c4) with five `smoke` balls (`n` 5) at its edge; four pieces on the ground. Small: a cloud out of a striped box.
- **sugar-cloud-bush** · green · 1.3 to 2.6 m. Candy floss that grows: a paper cone stands on its tip in a little heap of sugar, over it a wide cloud (`fluff`, [0.62, 0.5, 0.55], `flock`, fade from #ff9fc9 to #a9dcff). A torn-off piece shows that somebody was here. Small: pink cloud on a tip.
- **striped-tent** · green · 2.6 to 4.2 m. Round wall (`lathe`, 1.5 wide, 0.7 high) and a soft pointed roof that stands over (`lathe`, 1.7 wide, 0.85 high), `cloth`, painted `stripes` teal #17ad99 and cream, scalloped edge (12 half circles at most). The entrance is a dark arch with warm light in it and two corners of cloth folded back. A pennant. Small: striped roof, light in the door.
- **little-carousel** · green · 2.4 to 3.8 m. Round base with a gold band (`lathe`, 1.6 wide), a thick middle post, a cone roof with stripes and a round knob, three golden poles. On each pole one simple animal from three `ball`s: snail, duck, rabbit (one sign each: roll, beak, ears). Small: roof, poles, animals. No horse: the guardian `carouselle` is the horse that left.
- **bulb-garland-post** · pavement · 2.4 to 3.4 m. A teal post (`tube`, `r` 0.055, 1.9 high, round foot) with a short arm to each side; from tip to tip hangs a cable in two bows with five fat bulbs (`bulb`, `r` 0.1, `rot` [180, 0, 0], each with its own `id`): #ffd45c, #ff8a7a, #7cc8ea, #9be08a, #ffb3cf. Small: five coloured lights in a bow.
- **queue-rope** · pavement · 0.9 to 1.3 m. Two brass posts with a ball on top and a heavy round foot (`lathe`, `metal`), 1 apart and 1 high; between them sags one thick red velvet rope (`tube`, `r` 0.06, `flock`). A lost ticket on the ground (no letters). Small: two posts, one red bow.
- **swan-boat** · water · 1.6 to 2.8 m. A white pedal boat as a swan: hull (`ball`, 1.5 long, flat below, `gloss`), neck in an S (`tube`, `r` 0.12 to 0.08), small head with orange beak and one dark dot on each side as eye, two big wings as side walls (`slab` `wing`), between them a red bench. `yaw` -40, so that the neck is seen. Small: a swan. No feeling in its face: it is a boat.
- **helter-skelter** · edge · 5 to 8 m. A slim tower with wide red and cream `bands` (`lathe`, 0.95 wide at the bottom, 0.6 on top, 1.9 high), a yellow slide winds round it one and a half times to the ground (`tube` on a spiral path with 14 points, `"asp": [1.5, 0.4]`, `"up": "out"`), on top a small cabin with a teal cone roof and a flag, a lit arch at the bottom. Small: a striped tower with a yellow spiral.

#### Two wells. They are 3.6 metres high on the map; the app adds the ring of light and the sparks
- **well-crumb-kingdom** · the *Biscuit Barrel Well*. A round biscuit barrel (`lathe`, `ceramic`, cream with one red band, 1.4 wide, 0.95 high) inside a low wall of ten round biscuits (`row` or `ring` with paint). The surface glimmers just below the rim (`lathe` disc, `glow`, #ffe9a8). The `lid` leans open behind it, two biscuits look over the rim. Look at `well-cozy-hollow.json`: the same order of parts.
- **well-hullabaloo-fair** · the *Lemonade Well*. A wooden barrel with two brass hoops (`lathe`, `wood`, paint `planks`, 1.3 wide, 1 high), a tap in front (`spout`, kind `tap`) with one drop, glowing lemonade (#fff07a) with two ice cubes. Over it a slice of lemon as a tilted roof (`slab` `circle`, paint `rays`), carried by one striped straw. Small: a lemon slice over a barrel.

## Easy to get wrong
- Thin things vanish: nothing below `r` 0.02, wires and ropes thicker than in real life.
- No faces, no letters, no numbers, no prices, no brand colours of real sweets. Lamps shine in the middle, not as a white disc: `ember` for large areas, `glow` for small ones.
- The app does not play the movement of things today. Build them so that they look good while they stand still; one part with `move` (a flag, a flame) is welcome, more is wasted.
- Kit parts that "sit on the head" (`roof`, `lid`, `flag`, `battlement`) fit themselves to the part called `body`. When they land somewhere strange, give them `"on": null` and `at`.
- If a thing cannot be named at 96 pixels after three rounds, write in *Where it stands* what you tried and leave it to a stronger model.
- Create only new files here. Finished recipes with mistakes belong to T-019. Two builds at the same time on one computer overwrite each other's `build/assets/index.json`.

## Done when
- [x] The verify command ends without an error and without a warning
- [x] Every thing passed the four looks of step 4, and one sheet per globe shows all its things together
- [x] All files are tidy, have a `memory`, and are pushed

## Where it stands
- **Backyard Wilds is finished** (grass-blade-tree, daisy-parasol, flowerpot-house): four looks passed, no warnings, tidy.
- **All 21 were judged on 30 December by somebody who had not drawn them**: from 1 to 5 for outline, idea, softness, all round and on its ground, and everything below 4 was repaired. 14 recipes were changed:
  three of the garden, broccoli, shaker, castle, toaster, biscuit well, popcorn, sugar cloud, tent, bulb post, swan and slide. The reasons stand below.
- *The ladybird walks up the longest blade towards the drop* instead of sitting at the root: red next to blue high up is what one sees when the tree is small, and it tells a story.
- *The blades fade from #2f8055 to #d6f47e*, not in the greens of the brief: those are the colour of the ground, and the tree melted into it.
- *`nu` and `nv` are used after all*, but only to take triangles **away** from small parts and long tubes. Everything shares 3,600 triangles; without this the factory builds at 40 % and big round things get corners.
  Aim at a quality of 0.75 or more. Petals and biscuits: a `row` of `ball`s on a path of five points from u 0 to u 1 (with `closed` and four points it runs back and leaves a gap).
- *A part that bends towards the viewer or away needs no `up`*: with one the blade folds where the path turns into its direction.
- *The clover is three `heart`s with a pale moon each, and the daisy has round leaves at its foot*: the outline `flower` with three petals was a saucer, and a stem that simply stands on the lawn looks stuck in.
- *Blades and petals end round* (`caps` 1.3 at the tip, last radius 0.03 to 0.05; petals are `ball`s with `sq` 2.7): pointed tips get two or three corners and look chipped. The tall blade sways and is turned by 35
  degrees, otherwise it is a spike from the front and a thin line from the side.
- **Crumb Kingdom is finished** (broccoli-tree, whisk-bush, butter-boulder, salt-shaker-lamp, waiting-chair, toast-raft, loaf-castle, toaster-volcano): four looks passed, one sheet with all eight looked at, no
  warnings, tidy.
- *The broccoli has no bite any more.* Somebody has cut off its left branch, and the floret sits on a fork that sticks in the ground: the same joke, and one can read it at 96 pixels. Bites were tried in
  several ways; between so many round lumps they became a mushroom, a flower and an orchid.
- *The bite belongs to the castle*: a smooth loaf has a clear edge, so three round arcs in its outline are a bite at once, even in the black outline. The loaf is cut plainly, and a second `slab` (`crumb`) with the
  fine arcs lies over it, because the `side` of a slab has only one colour. With two windows above the gate the castle had a face, and the cracker was its tongue: now there is one window.
- *The paper of the butter is a striped tray with four flaps folded outwards*, not a crumpled skirt: foil became a tin tub with holes. In the butter
  sticks a knife, like the sword in the stone (from `looks/briefs/crumb-kingdom.json`). Melted butter looked like a leg, and as a puddle it told nothing.
- *The chair has begun to grow cherries.* The twig leaves its back in the red of the chair and turns green; without it the chair was only a chair. The napkin is one flat `tube` that bends over the back: two `sheet`s
  looked like a roll of kitchen paper.
- *The jam of the toaster runs down in five tongues of different length*: three equal ones were braces. The body is one calm chrome bell (folds made it a crumpled skirt), and it has one lever on its short side and
  never two round knobs: those would be eyes.
- *The shaker is the lamp, and the salt is its light*: amber glass (`gel`, `alpha` 0.36), white glowing salt in it, a chrome lid with holes. In two flat colours it was vanilla pudding. It leans a little and stands in a
  red saucer; the lid is `"loose": true`, because the check does not see that glass holds it.
- *Windows and gates have their own four corners* (`[[-0.5,-0.5,0.03],[0.5,-0.5,0.03],[0.5,0.5,0.48],[-0.5,0.5,0.48]]`), because the outline `arch` of the factory loses its lower
  left corner. Measured on 30 December: `roundPolygon` in `geometry/outline-shapes.ts` makes eleven identical points out of every point whose rounding is 0, and `outline()` then
  puts nearly all points on the arc. Without the doubles it is right from 12 points on. One can see it in bucket-house, boot-lighthouse, big-slipper and hearthold.
- *Boats keep their underside at -0.03*: `y = 0` is the water line, but the check warns from -0.04 on. The app may lower them by a few centimetres.
- *Three small bushes stand at the foot of the toaster*: they make a mountain out of it, and they keep it apart from the creature `toastuvius`.
- **Hullabaloo Fair is finished** (popcorn-tree, sugar-cloud-bush, striped-tent, little-carousel, bulb-garland-post, queue-rope, swan-boat, helter-skelter): four looks passed, one sheet with all eight looked at,
  no warnings, tidy.
- *The jokes come from `looks/briefs/hullabaloo-fair.json`* wherever they do not contradict the lines above: the clown's shoe on the doormat, the empty pole of the carousel, the firefly, the boot that is first in line,
  the popcorn on the bench of the swan, the cushions at the end of the slide. The colours and shapes are those of this task.
- *The popcorn is nine small `fluff`s with yellow hull spots*, not the kit part `smoke`: they look like popcorn and cost less. What lies on the ground is `"loose": true`, otherwise the check calls it floating.
- *No bite in the sugar cloud*: a `dent` in pink wool looks like a bruise. The piece on the ground tells the same story.
- *Five lights hang on the post, but the fifth is a firefly.* It hangs in the fifth socket itself; on a dark bulb it was a bee on a grey pear. The arms are flat and the pole is striped, so that arms and cable are no
  hoop. The colours of the bulbs are deeper than wanted: light washes them out.
- *The boot is teal and carries the ticket*: yellow vanished between the brass posts, and a ticket on the ground cannot be seen from a child's height.
- *The slide consists of two tubes on one spiral* (625 degrees, from 1.83 down to 0.6), a flat floor and a thick standing rim: one flat band is a thin line from the side. It ends above a heap of three fat cushions
  (`ball` with `sq`) that really lie on each other; the pink one still has the dent of the last landing.
- *The swan is one line from beak to belly*: neck and chest are one tube, the feathers lie on each other like roof tiles, the tail is one drop, and the eyes are painted with `oval` and two
  radii of their own: `icons` near the middle of a `ball` come out twice as wide as high.
- *The clown's shoe is a thick `slab` with the side view of a shoe*: built from balls it was a gravy boat, later a beer beside a croissant. It stands beside the door, not in front of it.
- *The popcorn sits on the far seat of the swan, and the wings are lower than the back of the bench*: otherwise neck and wing hide the joke. A black band at the beak instead of a black knob: the knob was a dog's nose.
- *A `smooth` lathe with few points instead of rounded corners* wherever a round thing is big: `nv` hardly limits the rows of rounded corners, and then everything else gets corners.
- **The two wells are finished** (well-crumb-kingdom, well-hullabaloo-fair): four looks passed, no warnings, tidy.
- *A biscuit is half a `ball`* (`half`, `nv` 3) that leans on the barrel: six triangles for each column, so it can be really round. Three chips must not lie like two eyes and a mouth.
- *The lid of the barrel needs its inner face although the lining covers it*: the baked shadow counts open shapes that look to the front as full, and paints a dark smudge on everything in front of them.
- *The lid of the biscuit barrel is lined with red checks*: plain and with a red rim it was a hand mirror.
- *The ice cubes are pale blue `slab`s with edges*: in `glass` they were invisible, as white `ball`s they were snowballs.
- *Large soft parts have a lower `density`* (0.5 to 0.85) in the slide, the popcorn, the sugar cloud and the biscuit well: a thing has one texture of 1024 x 512, and the real build (not the check) warns when all
  patterns together are less than 70 % sharp. What is large and plain gives its room to what is small and painted.
- **How they stand in the game** (looked at in the real app on 30 December: meeting, match, garden and map of all three globes). Both wells, broccoli, shaker lamp, tent, carousel
  and popcorn can be named on the map from far away (only the queue rope and the waiting chair were not met on these walks); castle, broccoli, carousel, popcorn and daisy frame a
  match at a good size, and none of them swallows a creature. Two things are not good yet. They belong to the scenes, not to these recipes:
  - `choose()` in `apps/mobile/src/stage/scenes/scenery.ts` only forbids the same thing twice **in a row**. Its dice are the same at every meeting, so there are always two castles,
    two slides or two grass trees side by side behind the creature, and the broccoli tree is never there. A bag that is emptied before it is filled again would show more of them.
  - The three low places of a meeting take everything that is smaller than 45 % of the tallest thing of the globe. So the bulb post (2.4 to 3.4 m in the content) becomes 0.56 m
    high and looks like a hoop at the ear of the creature; sugar cloud, whisk, chair and butter are 0.5 to 0.6 m high there.
- *Raft and swan are never seen behind a creature*, because `arrange()` leaves out everything that stands on water. On the ponds of the map both can be named from the shore: a swan
  with a red bench on blue, a slice of bread with a green sail on orange syrup.
