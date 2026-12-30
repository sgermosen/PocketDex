---
id: T-094
title: Draw the missing scenery of the attic, the snow and the library
phase: 1
tier: haiku
size: M
area: art
status: done
needs: []
files: [packages/content/looks/props/feather-duster-tree.json (new), packages/content/looks/props/dust-sheet-chair.json (new), packages/content/looks/props/hatbox-tower.json (new), packages/content/looks/props/birdcage-lamp.json (new), packages/content/looks/props/photo-lily-pad.json (new), packages/content/looks/props/tv-aerial.json (new), packages/content/looks/props/suitcase-cliff.json (new), packages/content/looks/props/mitten-tree.json (new), packages/content/looks/props/too-big-snowball.json (new), packages/content/looks/props/snow-fort.json (new), packages/content/looks/props/scarf-bollard.json (new), packages/content/looks/props/gold-lantern-post.json (new), packages/content/looks/props/puzzled-ice-duck.json (new), packages/content/looks/props/hat-chimney.json (new), packages/content/looks/props/gold-window-house.json (new), packages/content/looks/props/page-leaf-tree.json (new), packages/content/looks/props/potted-star.json (new), packages/content/looks/props/rolling-library-ladder.json (new), packages/content/looks/props/open-book-bench.json (new), packages/content/looks/props/lidded-telescope.json (new), packages/content/looks/props/inkwell-boat.json (new), packages/content/looks/props/page-corner-moon.json (new), packages/content/looks/props/book-canyon-wall.json (new), packages/content/looks/props/well-snowdrift-lane.json (new), packages/content/looks/props/well-dreamlight-library.json (new)]
verify: npm run build -w @game/creature-factory -- --only=feather-duster-tree,dust-sheet-chair,hatbox-tower,birdcage-lamp,photo-lily-pad,tv-aerial,suitcase-cliff,mitten-tree,too-big-snowball,snow-fort,scarf-bollard,gold-lantern-post,puzzled-ice-duck,hat-chimney,gold-window-house,page-leaf-tree,potted-star,rolling-library-ladder,open-book-bench,lidded-telescope,inkwell-boat,page-corner-moon,book-canyon-wall,well-snowdrift-lane,well-dreamlight-library
parts: [props/feather-duster-tree, props/dust-sheet-chair, props/hatbox-tower, props/birdcage-lamp, props/photo-lily-pad, props/tv-aerial, props/suitcase-cliff, props/mitten-tree, props/too-big-snowball, props/snow-fort, props/scarf-bollard, props/gold-lantern-post, props/puzzled-ice-duck, props/hat-chimney, props/gold-window-house, props/page-leaf-tree, props/potted-star, props/rolling-library-ladder, props/open-book-bench, props/lidded-telescope, props/inkwell-boat, props/page-corner-moon, props/book-canyon-wall, props/well-snowdrift-lane, props/well-dreamlight-library]
---

## Goal
23 things of the landscape (trees, lamps, boats, houses, cliffs) and two wishing wells have a name and a size, but no model. The app simply leaves a missing thing out, so Snowdrift Lane and Dreamlight
Library are empty fields today, and Echo Attic has one bench: on the map, behind every meeting and in every match. You write one recipe (a JSON file) for each. A thing has no face, two or three
colours and one clear shape.

## Read first
- `packages/content/looks/README.md`, sections 2 to 7, 12 and 14. Use the reference behind them only for the words you need.
- `props` and `wellName` in `packages/content/src/realms/echo-attic.ts`, `snowdrift-lane.ts`, `dreamlight-library.ts`: the sizes. There are no briefs for things: the lines below are the brief.
- Two or three finished recipes in `packages/content/looks/props/`, for example `cassette-bench.json`, `well-cozy-hollow.json`, `book-stack.json`.

## What is there already
- `npm run preview -w @game/creature-factory -- mitten-tree,book-stack --out build/preview/a.png` draws up to 12 recipes from the front, `--angles` from five sides, `--size 96` small. It takes some
  seconds and needs Chromium once (`npx playwright install chromium`). `build/` is not in git. Things and creatures may stand on the same sheet.
- `npm run build -w @game/creature-factory -- --only=mitten-tree` writes `build/assets/props/mitten-tree.glb` and `.webp`. It ends with an error only when a chosen recipe is broken.
- T-095 adds a check without a browser. When it is done, use it first: it is faster than a picture.
- **Size.** Build everything about 1.5 to 2 units high, standing on `y = 0`; the units do not matter, because the file is scaled to one and the app multiplies it by the height below. So a thing that is
  much wider than high gets huge: width divided by height should lie between 0.4 and 1.4.
- **Where they stand.** `arrange()` in `apps/mobile/src/stage/scenes/scenery.ts` puts green, pavement and edge things 2 to 7 metres behind a creature, with their front to the camera. On the map they are small, and
  one walks around them: the back counts too. Water: `y = 0` is the water line. Roof: they stand on the ridge of a house. Edge: seen from very far.
- **Triangles.** The factory makes everything as fine as fits into 3,600 and warns above 4,500. Dear are ribs (`flute`), long `scatter`, `row` and `fringe`, and your own `nu` and `nv`: leave those two out.
- **Colours.** 40 of the 126 kit parts (`book`, `crate`, `roof`, `flag`, `leaf`, `rope`, `door`, `scarf`, `bow`, `beak`, `gear`, `key` and more) shade their colour once again, and then only the browser
  complains: `Cannot read the colour "b-12+30"`. Until T-019 or T-095 has repaired that, give kit parts a plain letter or a hex colour. The palette always needs `a` and `b`.
- Snow to copy: the heap at the foot is `mittsing/drift` in `packages/content/looks/creatures/`, a cushion of snow on top is the kit part `moss` in #f4f8ff.

### A finished recipe, and why it is good
```json
{ "id": "home-lantern", "name": "Home lantern", "memory": "Every way leads back to this light.", "pal": { "a": "#e2604a", "b": "#fff1dc", "c": "#ffd45c", "d": "#5b4470", "e": "#a8703f", "g": "#6faf68" }, "mat": "vinyl", "yaw": -20,
  "parts": [
    { "id": "mound", "shape": "ball", "r": [0.34, 0.12, 0.3], "at": [0, 0.03, 0], "c": ["g-10", "g+8"], "mat": "flock", "deform": [["sit", 0.4]] },
    { "id": "pole", "shape": "tube", "path": [[-0.02, 0.05, 0], [-0.05, 0.8, 0], [-0.03, 1.5, 0], [0.14, 1.76, 0], [0.4, 1.74, 0], [0.44, 1.62, 0]], "r": [0.06, 0.05, 0.045, 0.04, 0.034, 0.03], "c": "e", "mat": "wood", "nu": 10 },
    { "id": "house", "at": [0.44, 1.6, 0], "rot": [0, 0, 3], "move": ["dangle", 5, 0.4], "parts": [{ "shape": "ring", "R": 0.05, "r": 0.016, "at": [0, 0, 0], "rot": [90, 0, 0], "c": "d", "mat": "metal", "nu": 12, "nv": 6 }, { "shape": "lathe", "sec": 6, "at": [0, -0.62, 0], "prof": [[0, 0], [0.25, 0, 0.04], [0.27, 0.05, 0.03], [0.23, 0.07, 0.02], [0.23, 0.36, 0.02], [0, 0.36]], "c": "b" }, { "id": "glass", "shape": "lathe", "sec": 6, "at": [0, -0.54, 0], "prof": [[0.2, 0], [0.238, 0.03, 0.02], [0.238, 0.24, 0.02], [0.2, 0.27]], "c": ["c", "#fff0b0"], "mat": "glow", "paint": [{ "p": "stripes", "c": "a", "n": 4, "w": 0.12, "shift": 0.5 }] }, { "shape": "lathe", "sec": [6, 3], "at": [0, -0.28, 0], "prof": [[0.36, 0, 0.02], [0.34, 0.04, 0.02], [0.05, 0.25, 0.03], [0, 0.26]], "c": "a", "mat": "satin", "paint": [{ "p": "scales", "c": "a-16", "nu": 14, "nv": 4 }] }, { "shape": "slab", "out": "heart", "size": [0.13, 0.12], "depth": 0.05, "bevel": 0.02, "at": [0, -0.41, 0.24], "c": "a", "mat": "gloss" }] },
    { "use": "flower", "at": [-0.26, 0.08, 0.2], "size": 0.16, "stem": 0.1, "stemC": "g", "c": "b" },
    { "use": "flower", "id": "flowerB", "at": [0.24, 0.06, 0.2], "size": 0.13, "stem": 0.06, "stemC": "g", "c": "#ffb3cf" }
  ] }
```
- **A lamp is a light first.** The house with its warm glass hangs in the middle of the picture, and everything else only leads there. `glow` is used for one small part, not for all of it.
- **Thin, but not too thin:** the pole is 0.12 thick on a height of 1.8 and curves, so it is not a line. On the map it can still be seen.
- **Only one joke:** the lamp is a house with a heart, because it shows the way home. The two flowers say how big it is.
- **Three colours** with different brightness: dark wood, cream wall, red roof. It stands out from green grass and from a blue evening.

## Steps
1. Look at the finished ones: `preview … home-lantern,cassette-bench,book-stack,coat-stand,garden-lamp,bucket-house,boot-lighthouse,well-cozy-hollow,wishing-well --out build/preview/style.png`.
2. Take the things in the order of the lists. Write the biggest part first and give it the `id` `body`: kit parts look for it. Then two to six more parts. Set `yaw` to -20.
3. `preview` with `--angles`, repair, then `--size 96`. Two or three rounds are normal. `memory` is one sentence for a grown-up, `name` the English name.
4. Judge it: **Small:** at 96 pixels you can say what it is. **All round:** nothing hovers, no hole, the back is not empty. **On its ground:** the main colour is not the colour of the ground below it.
   **Neighbours:** on one sheet with four things of the same globe it has another outline and another main colour.
5. After each globe: `npm run tidy -w @game/creature-factory -- <ids>`, commit, push.

#### Echo Attic. Ground #a0719c, path #fdeec9, water #4aa39f. What was put away has become a landscape, dusty and golden
- **feather-duster-tree** · green · 3 to 5.2 m. A feather duster planted on its handle: turned wooden handle as trunk (`lathe`, #b5713f, 1 high, 0.12 thick), crown of ten thick feathers (`slab` `feather`, 0.9 long, deformer `bend`, `satin`) in rust, gold and teal that fall outwards. One feather lies on the ground. Small: a firework of feathers on a stick.
- **dust-sheet-chair** · green · 1.8 to 3 m. An armchair asleep under a white sheet. One soft shape shows the chair below: back, two arm rests, seat (`ball`s with `"sq": 4`, `cloth`, #f6efe2), a hem with six wide folds to the floor. At one corner the sheet is lifted: a turned wooden leg and red velvet. A dent where somebody sat. Small: a white armchair. No holes that look like eyes: it is not a ghost.
- **hatbox-tower** · green · 1.4 to 2.8 m. Three round boxes, 1.1, 0.9 and 0.7 wide, crooked on top of each other (`lathe`, `paper`): teal with cream `stripes`, mustard with `dots`, plain rose. A wide ribbon with a `bow` round the middle one. The top one is open, its lid leans at the side, and a straw `hat` looks out. Small: three crooked drums with a hat.
- **birdcage-lamp** · pavement · 1.6 to 2.6 m. A golden birdcage on a slim stand with a round foot: eight bars (`tube`, `r` 0.024, `metal`) from a round floor to a ring on top, the small door is open. Where the bird was, there is a lamp (`ball`, `r` 0.17, `glow`, #ffd45c). One blue feather on the ground. Small: a cage with light.
- **photo-lily-pad** · water · 1.4 to 2.6 m. A round green leaf (`lathe`, 1.2 wide, 0.08 thick, rim turned up) carries an upright gold picture frame (`loop` and `slab` `rect`, 0.8 wide, 1.1 high), leaning back by 8 degrees. The photo is brown: one big and one small round shape in front of a hill (paint `icons`, `circle`), without faces. One white water lily. Small: a frame on a leaf.
- **tv-aerial** · roof · 1.2 to 2.4 m. An old television aerial: mast (`tube`, `r` 0.04, 1.6 high), one long bar and four cross bars that get shorter (`r` 0.03), one of them bent. A striped sock hangs there to dry, a round little bird sits on top (three `ball`s). Small: a comb with a sock.
- **suitcase-cliff** · edge · 3.5 to 7 m. Eight big suitcases piled up into a cliff with a step in it (`ball` with `"sq": 5`), rust, teal, mustard, plum, cream, each with a handle or two straps (paint `bands`). The one in the middle is open, and clothes flow out like a waterfall (three `sheet`s in blue, pale blue and white) into a pool of socks. Small: a stack with a blue waterfall.

#### Snowdrift Lane. Ground #a5c3e3, path #fffaf0, ice #4fb3c4. Snow is #f4f8ff in the light and #bcd3ee in the shade; everything warm is orange and gold
- **mitten-tree** · green · 3 to 5.5 m. Where lost mittens grow. A bare brown tree (`tube`, `r` 0.13 to 0.05, #7a5a48) with six branches; on the tip of each one a big mitten (`slab` `mitten`, `knit`, 0.36 high, six different colours), snow in the forks, a heap at the foot. Small: a bare tree that waves with six hands.
- **too-big-snowball** · green · 1.2 to 2.2 m. It was fun until nobody could move it. One ball, 1.4 wide, not quite round (`ball`, `lump`, `matte`), two red mittens stuck to its side where somebody pushed, a twig and two leaves rolled into it, behind it a short flat track. Small: a snowball with two red hands.
- **snow-fort** · green · 1.6 to 2.6 m. A curved wall out of blocks of snow (`ball`, `"sq": 5`): five below, four above, three on top, in a half circle that opens to the back; an arch as a gate; a red scarf flies as a flag from a stick; five snowballs wait in a small pyramid. Small: a white wall with a red flag.
- **scarf-bollard** · pavement · 0.8 to 1.3 m. Somebody thought that this post was cold. A short thick stone post with a round head (`lathe`, `stone`, #6f7b91, 0.5 wide, 1 high), a cap of snow, a thick striped `scarf` (orange and cream) with one end that hangs down. Small: a post in a scarf. It has no face, although everybody wants to give it one.
- **gold-lantern-post** · pavement · 3 to 4.5 m. A dark blue post (#34406b, `tube`, `r` 0.055) that bends over at the top like a walking stick; from it hangs a big four-sided lantern (`lathe`, `"sec": 6`, 0.45 wide, 0.55 high, `ember`, #ffd45c) with a small roof and a cushion of snow. At the height of a child the post wears a knitted sleeve, red and cream. Small: warm light on a hook. It must differ from the finished `home-lantern` and `garden-lamp`.
- **puzzled-ice-duck** · water · 0.8 to 1.5 m. The pond froze while it was swimming. A round duck out of pale blue ice (`jelly`, #bfe4f5, lighter edges) on a small floe, its head tilted by 14 degrees; orange `beak`, two dark beads as eyes (`ball`, `r` 0.04), one orange foot up in the air. The only thing with eyes: no `face`, or it costs 2,400 triangles. Small: a tilted duck.
- **hat-chimney** · roof · 0.9 to 1.7 m. A brick chimney (`ball`, `"sq": 5`, 0.6 wide, 0.8 high, paint `bricks`, #c9684a) wears a knitted hat because of the cold: `lathe`, `knit`, teal, a rolled `ring` as brim, a `fluff` as pompom, tilted. A curl of `steam` escapes at its side. Small: a chimney with a bobble hat.
- **gold-window-house** · edge · 3.5 to 7 m. The light is on, somebody is waiting. A narrow high house (`ball`, `"sq": 5`, 1 wide, 1.3 high, #b5563c), steep roof under thick snow (own `slab` triangle, `depth` 1, and `moss`), two rows of golden windows with cream frames (`window`, five at most, the rest as paint `windows`), in one of them the dark shape of a cat (`slab`, own corners). A small stair with snow. Small: a dark house full of golden light.

#### Dreamlight Library. Ground #4f5aa3, path #f6ead0, water #3cc3cf, a night sky. On dark ground paper and gold shine, dark blue disappears
- **page-leaf-tree** · green · 3 to 5.5 m. Its leaves are pages. A trunk of brown leather (`tube`, `r` 0.14, forks into four), on each branch three or four big cream pages (`slab`, own corners like a leaf, `paper`, `bend`, grey `lines` on them), 14 at most. Two pages have fallen. Small: a tree with pale, pointed leaves.
- **potted-star** · green · 0.8 to 1.5 m. A star that is still growing. Clay pot (`crate`, kind `pot`), a green stem with two leaves, on top a plump `star` (0.75 wide, #ffd45c, `ember`), tilted a little, one of its five points still folded in like a bud. Small: a star as a flower.
- **rolling-library-ladder** · green · 2.6 to 4.2 m. A wooden ladder, 0.85 wide and 2 high (two rails `r` 0.05, six steps `r` 0.04), it leans back against two thin legs, brass wheels at the bottom. On the third step lie two books, from the top hangs a small `lantern`. Small: a ladder with wheels. No ears, no tail: the creature `ladderador` is somebody else.
- **open-book-bench** · pavement · 1.2 to 2 m. A bench for one more chapter. A thick open book: one half is the seat, the other one the back (two `slab` `rect`, 1.4 wide, 0.7 deep, `depth` 0.16, at 100 degrees), pages cream with grey `lines`, cover wine red and a little larger, four gold balls as feet, a red ribbon hangs out in front. Small: a book you can sit on.
- **lidded-telescope** · pavement · 1.4 to 2.4 m. A brass telescope on three wooden legs that has fallen asleep: its tube nods to the ground by 20 degrees, and over the big lens somebody pulled a striped `nightcap`. Small: three legs and a nightcap.
- **inkwell-boat** · water · 1.6 to 2.8 m. A round glass inkwell as a boat (`lathe`, 1 wide, 0.6 high, `jelly`, #31407f with a pale rim, gold ring), a cream quill is mast and sail (`slab` `feather`, 1.4 high, deformer `bend`, it leans in the wind), a small gold star on a thread as anchor. Small: a feather above a round pot.
- **page-corner-moon** · roof · 1 to 1.8 m. Somebody folded down the corner of a page, and it became a moon. A plump crescent (kit `moon`, `size` 1, `paper`, #fff1c9, faint grey `lines`), one tip folded over in a second colour, standing on three small closed books. Small: a paper moon.
- **book-canyon-wall** · edge · 3.5 to 7 m. A wall of rock out of six giant books, 1.6 wide and 1.7 high together (`ball` with `"sq": 5` or `slab`): wine red, ochre, teal, cream, violet, some lean, one lies on top; gold `bands` on the spines, pages to one side. In the middle a gap with warm light in it (`ember`). A tiny ladder shows how big it is. Small: leaning books with light between them.

#### Two wells. They are 3.6 metres high on the map; the app adds the ring of light and the sparks
- **well-snowdrift-lane** · the *Soup Pot Well*. A huge enamel pot (`lathe`, `gloss`, #d8433f, 1.4 wide, 0.9 high, cream rim, two ear handles) stands on a ring of snowy stones. Golden soup glimmers just below the rim (`lathe` disc, `glow`, #ffd98a) with three slices of carrot. A ladle as long as an oar leans in it, two curls of `steam`, snow on one side of the rim. Look at `well-cozy-hollow.json`: the same order of parts.
- **well-dreamlight-library** · the *Inkwell*. A square inkwell of thick glass (`lathe`, `"sec": 5`, 1.3 wide, 0.9 high, `jelly`, #3f56b0 with pale edges) with a brass collar and an open brass lid at the back. The ink glimmers (`glow`, #9fd8ff) with a few golden `stars` in it, a long cream quill stands in it. Square and heavy, so that nobody takes it for `inkwell-boat`.

## Easy to get wrong
- Thin things vanish: nothing below `r` 0.02, bars and ropes thicker than in real life.
- No faces, no letters, no numbers. Photos show shapes, never people. Lamps shine in the middle, not as a white disc: `ember` for large areas, `glow` for small ones.
- White snow on a light ground needs a shaded side (#bcd3ee) and one strong colour, or the thing cannot be seen.
- The app does not play the movement of things today. Build them so that they look good while they stand still; one part with `move` (a flag, a feather) is welcome, more is wasted.
- Own corners of a `slab` must all be visible from its middle, or the shape folds over. Kit parts that "sit on the head" fit themselves to the part called `body`; if they land somewhere strange, give them `"on": null` and `at`.
- If a thing cannot be named at 96 pixels after three rounds, write in *Where it stands* what you tried and leave it to a stronger model.
- Create only new files here. Finished recipes with mistakes belong to T-019. Two builds at the same time on one computer overwrite each other's `build/assets/index.json`.

## Done when
- [x] The verify command ends without an error and without a warning
- [x] Every thing passed the four looks of step 4, and one sheet per globe shows all its things together
- [x] All files are tidy, have a `memory`, and are pushed

## Where it stands
- **How these recipes are built, for all three globes:** every part has its own `nu` and `nv` and the recipe has `"detail": 1`, so that the sum stays near 3,600. The advice above to leave the two out makes a thing with
  many parts coarse: round things get corners. Soft boxes (`ball` with `sq` 5 or 6) need `nu` 16 and `nv` 8, or their corners are cut off.
  The cheapest flat board with straight edges and blunt ends is a `lathe` with a square section: `"sec": 20`, `nu` 8, `stretch` to pull it flat, `rot` [90, 0, 0] to lay it down, every point of the profile with a third number `0`
  (64 triangles, see the books of `book-canyon-wall`). A round stick whose open ends hide in other parts is a `lathe` with two points (36 triangles with `nu` 6, see `rolling-library-ladder`).
- **Echo Attic: 7 of 7 finished** (`feather-duster-tree`, `dust-sheet-chair`, `hatbox-tower`, `birdcage-lamp`, `photo-lily-pad`, `tv-aerial`, `suitcase-cliff`), all without a warning, seen from all sides, small and on their ground.
  Decided: the lamp in the birdcage is a glowing egg in a nest, because a ball in a cage could be anything. The bird on the television aerial has the blue of the lost feather below the birdcage: it moved there. The bird has no
  eyes (no faces). The photo shows a big and a small round shape with a balloon. The fallen feather of the duster is teal and lies on its edge, so that one sees
  its broad side: in ochre it was a banana, and in coral, seen from the camera of the globe, a carrot.
- **Snowdrift Lane: 8 of 8 finished** (`mitten-tree`, `too-big-snowball`, `snow-fort`, `scarf-bollard`, `gold-lantern-post`, `puzzled-ice-duck`, `hat-chimney`, `gold-window-house`), all without a warning, one sheet with all
  eight looked at. Decided: no string between the two mittens on the snowball, because with it they made a smiling face; two leaves
  stick to its back, because one walks around it. The mittens are not at the same height either (seen in the game: side by side they were two red eyes, and the ridges of the track were paws): one still pushes, the other was carried up. The scarf of the bollard ends wide and with six tassels, because a narrow end with four looked like
  an arm with a hand. The duck has one icicle on its beak: two were fangs. Arches of the house have their own corners, because the outline `arch` loses its
  corners at few segments. The cornice of the house hides the seam between wall and gable. Its roof is a `ball` that lies on its side, so that its large face can be painted: the cat has left a track in the snow, and slipped once at the edge.
- **Dreamlight Library: 8 of 8 finished** (`page-leaf-tree`, `potted-star`, `rolling-library-ladder`, `open-book-bench`, `lidded-telescope`, `inkwell-boat`, `page-corner-moon`, `book-canyon-wall`), all without a warning, one
  sheet with all eight looked at. Decided: the pages of the bench follow a wave and have lines at their edges, because flat pages made a laptop. The boat has a row of lit portholes instead of a label (the label was an eye)
  and writes a line of ink on the water. The moon is a flat tube, not a `slab` (a slab fills the bay of a crescent), and orange is its reverse, so the folded tip shows the reverse as real paper does. The two books in the
  middle of the wall lean together like a tent, so the light between them can be seen from both sides.
- **The two wells: finished** (`well-snowdrift-lane`, `well-dreamlight-library`), no warnings, looked at from all sides. Decided: the pot carries a knitted row of snowflakes (`nordic`), and one slice of carrot is a heart, because this
  is a wishing well. The inkwell stands on a letter, because dark blue glass disappears on the dark blue ground of the library; the inside of its lid is a night sky, so the open lid says something from the front as well.
  With this all 25 recipes exist.
- **Movement:** sixteen things have a part with `move` (chimney and soup pot have two, their waves of steam), where it tells something: the top mitten waves, the nightcap of the telescope breathes, the moon rocks on its books, the cat moves its tail. The ice duck has none on
  purpose, it is frozen. Looked at with `--clips`: nothing tears off. All 25 were drawn again afterwards and stand as before.
- **Second pair of eyes, Echo Attic (30 December):** all seven looked at again, large and from five sides, and repaired; they stay without a warning. Five of them were built below full quality without saying so (`hatbox-tower` with 0.79,
  `birdcage-lamp` 0.80, `suitcase-cliff` 0.83): as soon as the sum is above 3,600, the factory makes every part coarser. That was where the cut corners came from; now all seven are built at 1.0. What costs too much: a profile
  corner with rounding in a `lathe` adds three to five rows (write the rounding as two or three own points with `0`), and a `tube` thicker than `r` 0.04 gets six to eight rows for its two ends (write `r` divided by 3 and `asp` times 3:
  the same tube with four). Decided: the sheet of the chair falls to the floor in four pieces (back, seat, two arms), because one skirt around everything had a seam. The velvet below it is
  one band with one lower edge, because two boxes with different edges looked like a red bow. The feathers of the duster are plumes with a bare quill and a broad
  round tip, held by a cream ferrule, because with leaf shapes it was a palm with banana leaves. From the open suitcase flows a stream of soft bands with a sleeve and a sock. The walls of the hatboxes end below their lids, because
  they looked through them as a thin line.
- **Second pair of eyes, Snowdrift Lane (30 December):** nine looked at, four rebuilt. `snow-fort`: the single blocks looked like teeth, now every row is one curved wall with narrow blue joints, five turned blocks are the battlements and
  everything stands on one patch of snow. `puzzled-ice-duck`: tail, back, breast and neck are one skin (a collar was where three parts met), the ice is bluer (#a6e2fb instead of #bfe4f5, which turned grey in the warm light of the pictures).
  Steam: a closed curl was read as a trunk or as a hook, stacked puffs as snowballs. `hat-chimney` and `well-snowdrift-lane` now have two soft waves each, as one draws them above a hot cup, and they sway. The soup of the pot reaches the
  rim from below, so the inner wall is gone. Unchanged in their shape, because every look was at least a 4: `mitten-tree`, `scarf-bollard`, `gold-lantern-post`, `gold-window-house`.
- **Second pair of eyes, Dreamlight Library (30 December):** nine looked at, eight changed. `page-leaf-tree`: the pages were strips of paper that all looked to the front; now three pages sit at the tip of every branch, turned by 120 degrees
  to each other, so that one can read them from every side, with two columns of print and a star, a moon or a heart. A `slab` with a `bevel` below 0.015 costs half as much, that paid for them. `rolling-library-ladder`: steps are boards one can
  stand on, not bars, and the castors have a brass hood. `book-canyon-wall` and `page-corner-moon`: the covers were thin wedges with pointed corners, now they are soft boards with blunt edges, the pages have flat ends, and the ladder that shows
  how large the books are is thick enough for a phone. `inkwell-boat`: `gloss` instead of `jelly` and a deeper ink, because boat and well had the same blue; now the lit portholes glow. `lidded-telescope`: round at full quality. `open-book-bench`:
  the page no longer pokes through the ribbon, the painted moon stays inside of its frame. `well-dreamlight-library`: glass and feather without a fade. Unchanged: `potted-star`.
- **The real build (30 December):** the first run ended with seven warnings that neither `looks:check` nor the pictures show: "too many painted parts: patterns are 45 % sharp" (`book-canyon-wall`, `suitcase-cliff`, `dust-sheet-chair`,
  `gold-window-house`, `open-book-bench`, `hatbox-tower`, `well-snowdrift-lane`). Everything that is painted or has a texture (`cloth`, `knit`, `paper`, `stone`, `wood`) shares one picture of 1024 x 512 pixels, 230 for every unit, and what does
  not fit is shrunk together. So plain cloth, covers, pages and stones have a `density` of 0.35 to 0.6 now, and spines, windows, straps and snowflakes keep theirs: 78 to 100 % everywhere. A board made with `lathe` spends 60 % of its picture on
  its two ends, unless the profile is written narrow and stretched more (0.15 wide, see `book-canyon-wall`). A fade over a large smooth part shows fine hatching, so the glass of the inkwell and the two feathers have one colour.
- **Seen in the game (30 December):** all 25 in the real app, on their globes in front of the keeper (roofs, water and edge as well), and what stands behind a creature in the three worlds. Three things were repaired because only
  the game shows it: the lost feather of the duster was a carrot, the two mittens on the snowball were eyes, and the moon lay grey on its roof. One side of everything lies in the shade there, so the moon shines by itself now: `glow` 0.7
  over a fade from pale yellow to amber, like every other lamp (0.42, the strength of `ember`, is only a seventh of real light and does nothing on cream).
  To see it again in a test of `e2e/`: set `world.setState({ pos })` **before** `g.move('steps')`, because the walker writes its own position back, and show another scene before the globe, because its camera turns only lazily. The places come from
  `propPlacements(map, realm.props)`.
- **Not repaired, because it is not in these files:** things at the edge stand 2.5 to 6.5 metres behind the line of the globe, whatever their size, so the front of a thing of 7 metres (rug of the suitcases, light of the book wall, steps of the
  house) comes through the misty wall (`edge()` in `packages/globe/src/models/props.ts`). Roofs that carry something are rare (0 to 3 of 422 things), and 1 to 1.8 metres are little for a moon up there. In an encounter `arrange()` calls only
  suitcases and duster `big` in the attic (limit 0.45 of the tallest = 3.15 metres; the armchair has 3.0), so one sees the suitcases four times and the armchair 0.4 metres high.
  Two more things that one sees next to these: lit windows shine through roofs and tree tops, because only the material `lamp` writes into the engine's picture of the glow and nothing in front of it wipes that away
  (`apps/mobile/src/stage/look/materials.ts`), and where several ways meet around a well, small slivers of bare ground stay between them, blue like holes in the library (`layersOf()` in `packages/globe/src/models/layers.ts`: `dropScraps` takes the
  green away there, but the way does not fill the place).
- **Next step:** none. All boxes are true.
