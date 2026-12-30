---
id: T-091
title: Draw the 21 missing creatures that live indoors
phase: 1
tier: sonnet
size: L
area: art
status: taken
since: 2026-12-29 23:48
by: 2026-12-29-a
needs: []
files: [packages/content/looks/creatures/pieceful.json (new), packages/content/looks/creatures/jigsawyer.json (new), packages/content/looks/creatures/napkindly.json (new), packages/content/looks/creatures/tablittle.json (new), packages/content/looks/creatures/sitadel.json (new), packages/content/looks/creatures/squintillion.json (new), packages/content/looks/creatures/windnocent.json (new), packages/content/looks/creatures/monotome.json (new), packages/content/looks/creatures/babushkoala.json (new), packages/content/looks/creatures/goudanight.json (new), packages/content/looks/creatures/chronocle.json (new), packages/content/looks/creatures/tock.json (new), packages/content/looks/creatures/danglodon.json (new), packages/content/looks/creatures/spaghettooth.json (new), packages/content/looks/creatures/molarch.json (new), packages/content/looks/creatures/inkvisible.json (new), packages/content/looks/creatures/postalgia.json (new), packages/content/looks/creatures/locketale.json (new), packages/content/looks/creatures/tiptoad.json (new), packages/content/looks/creatures/overgran.json (new), packages/content/looks/creatures/carrydoor.json (new)]
verify: npm run build -w @game/creature-factory -- --only=pieceful,jigsawyer,napkindly,tablittle,sitadel,squintillion,windnocent,monotome,babushkoala,goudanight,chronocle,tock,danglodon,spaghettooth,molarch,inkvisible,postalgia,locketale,tiptoad,overgran,carrydoor
parts: [creatures/pieceful, creatures/jigsawyer, creatures/napkindly, creatures/tablittle, creatures/sitadel, creatures/squintillion, creatures/windnocent, creatures/monotome, creatures/babushkoala, creatures/goudanight, creatures/chronocle, creatures/tock, creatures/danglodon, creatures/spaghettooth, creatures/molarch, creatures/inkvisible, creatures/postalgia, creatures/locketale, creatures/tiptoad, creatures/overgran, creatures/carrydoor]
---

## Goal
21 creatures of Cozy Hollow, Crumb Kingdom, Dreamlight Library and Echo Attic have a name and a story, but no body. In the app a plain egg stands in their place and their stickers are missing.
You write one recipe (a JSON file) for each. **Begin with Cozy Hollow:** `pieceful` and `jigsawyer` are the only gap in the first globe, the one that every family sees on the first evening.

## Read first
- `packages/content/looks/README.md`, sections 1 to 10, 13 and 14. Use the reference behind them only for the words you need.
- `packages/content/looks/briefs/crumb-kingdom.json`, `dreamlight-library.json` and `echo-attic.json`. **The brief decides what is seen;** the lines below add how to build it. Cozy Hollow has no file of
  briefs: for its two creatures the lines below are the brief.
- `moment`, `mischief`, `gift` in `packages/content/src/realms/<globe>.ts` (search for `id: 'pieceful'`), and section 9 of `docs/STORY_BIBLE.md` (originality).

## What is there already
- `npm run preview -w @game/creature-factory -- pieceful,blockle --out build/preview/a.png` draws up to 12 recipes from the exported files, `--angles` from five sides, `--clips` in 16 moments. It takes
  some seconds and needs Chromium once (`npx playwright install chromium`). `build/` is not in git.
- `npm run build -w @game/creature-factory -- --only=pieceful` writes `build/assets/creatures/pieceful.glb`, `pieceful.webp` (the sticker of the album: clip `wave` at 0.62 s, turned by `yaw`) and
  `pieceful.mist.webp` (its shape in the Mist, made from the same picture: **this is the outline test**). It ends with an error only when a chosen recipe is broken.
- T-095 adds a check without a browser and a card with all views of a creature. When it is done, use both. If it is open and you will do more than one of T-090 to T-094, do T-095 first.
- **Triangles.** A face costs 2,448 (eight expressions; 2,048 with `"mouth": false`; 2,754 with the trick `wink`). The rest is built as finely as fits into 7,000, so about 9,450 is normal and two faces
  end near 11,900. Dear are ribs (`flute` takes four columns for each: 12 at most), long `scatter`, `row` and `fringe`, and your own `nu` and `nv`.
- **Colours.** 40 of the 126 kit parts (`leaf`, `bow`, `boot`, `shoe`, `rope`, `book`, `windkey`, `bell`, `roof`, `gear`, `key`, `button`, `crate` and more) shade their colour once again, and then only the
  browser complains: `Cannot read the colour "b-12+30"`. Until T-019 or T-095 has repaired that, give kit parts a plain letter or a hex colour. The palette always needs `a` and `b`.
- **Two different eyes** cost no more than a pair: `"face": { "eyes": 1, "x": -0.2, "mouthX": 0.2, … }` and `"faces": [{ "eyes": 1, "x": 0.2, "mouth": false, … }]`.
- **Own outlines:** a `slab` is filled from its middle outwards, so every corner must be visible from there. A bay that is wider inside than at its mouth folds over. This jigsaw piece works (tested):
  `[[-0.3,-0.3,0.05],[0.3,-0.3,0.05],[0.3,-0.09,0.04],[0.41,-0.12,0.07],[0.5,0,0.1],[0.41,0.12,0.07],[0.3,0.09,0.04],[0.3,0.3,0.05],[0.09,0.3,0.04],[0.12,0.41,0.07],[0,0.5,0.1],[-0.12,0.41,0.07],[-0.09,0.3,0.04],[-0.3,0.3,0.05],[-0.3,0.13,0.04],[-0.16,0.08,0.07],[-0.16,-0.08,0.07],[-0.3,-0.13,0.04]]`
- Finished parts to copy (open the recipe, take the part with this `id`, change the letters): cheese with holes `midnibble/cheese`, tooth `tincanto/toothA`, jam jar `jamuscle/jar`, alarm clock `snoozle`.

### A finished recipe, and why it is good
```json
{ "id": "hellolo", "name": "Hellolo", "memory": "The first word in an empty new home, and the home answered.", "pal": { "a": "#c9e4e8", "b": "#4f97a8", "d": "#235061", "e": "#fff3d6", "k": "#e7704b", "m": "#d3dae0" }, "mat": "matte", "yaw": -24, "spine": [0.7, 1.2], "life": { "sway": 0.8, "hop": 0.3 },
  "parts": [
    { "id": "body", "shape": "slab", "out": "arch", "size": [1.12, 1.24], "depth": 0.34, "bevel": 0.075, "puff": 0.02, "at": [0, 0.72, 0.12], "c": ["a-6", "a+25", 0.05, 0.95], "rings": 14, "deform": [["dent", [0, -0.25], [0.35, 0.35], 0.2, 0.5]], "paint": [{ "p": "oval", "c": "d", "at": [0.5, 0.3], "r": [0.27, 0.245] }] },
    { "shape": "ring", "R": [0.335, 0.3618], "r": 0.055, "at": [0, 0.47, 0.285], "rot": [90, 0, 0], "c": "a+18", "nu": 44, "nv": 10 },
    { "shape": "ring", "R": [0.2, 0.216], "r": 0.042, "at": [0.015, 0.455, 0.2], "rot": [90, 0, 0], "c": "a-2", "nu": 44, "nv": 10 },
    { "shape": "ring", "R": [0.105, 0.1134], "r": 0.032, "at": [0.025, 0.445, 0.165], "rot": [90, 0, 0], "c": "a-14", "nu": 44, "nv": 10 },
    { "id": "two", "shape": "slab", "out": "arch", "size": [0.92, 1.02], "depth": 0.24, "bevel": 0.075, "puff": 0.02, "at": [0.26, 0.57, -0.24], "c": ["b+30", "b+48"], "bone": "root", "move": ["bob", 0.016, 0.5, 0.25] },
    { "id": "three", "shape": "slab", "out": "arch", "size": [0.72, 0.8], "depth": 0.2, "bevel": 0.075, "puff": 0.02, "at": [0.5, 0.43, -0.52], "c": ["b+6", "b+22"], "bone": "root", "move": ["bob", 0.016, 0.5, 0.5] },
    { "use": "foot", "x": 0.3, "z": 0.2, "r": [0.17, 0.11, 0.2], "c": "b", "yaw": 14 },
    { "id": "lamp", "at": [0.02, 1.33, 0.12], "move": ["dangle", 10, 0.6], "pivot": [0, 0, 0], "parts": [{ "shape": "lathe", "prof": [[0.09, -0.02], [0.085, 0.015, 0.01], [0.03, 0.035, 0.01], [0, 0.04]], "c": "e", "mat": "gloss", "nu": 16 }, { "shape": "tube", "path": [[0, 0.02, 0], [-0.02, 0.18, -0.02], [0.05, 0.3, 0.04], [0.17, 0.32, 0.17], [0.25, 0.24, 0.29], [0.26, 0.15, 0.32]], "r": 0.018, "c": "d", "mat": "rubber", "nu": 8, "nv": 20 }, { "use": "bulb", "r": 0.105, "at": [0.262, 0.16, 0.322], "rot": [184, 0, 0], "c": "#ffe9a8", "base": "m" }] }
  ],
  "face": { "y": 1, "gap": 0.48, "eye": { "kind": "round", "size": 0.18, "ink": "#1c3a4a", "glow": "#7fd3dd", "shape": { "worry": true } }, "mouth": false, "blush": "#f6a08c", "blushX": 0.42, "blushY": -0.16 }, "pose": { "head": [-4, 0, -4] } }
```
- **The object is the creature:** an arch, the shape of a door. Nobody put a face on a ball. Two smaller, paler arches behind it (`"bone": "root"`) are the echo, and at the same time the family.
- **No mouth, but you see one:** a `dent` in the body and three rings that get smaller make a hall you can call into. So `"mouth": false`, and 400 triangles are left for the rings.
- **The feeling is in the eyes and in the tilt:** `round` eyes with `worry`, far apart and high, the head bends back a little.
- **One warm thing far from the face:** a single bulb on a bent wire. It dangles, so it lives, and it is the only yellow in a blue figure. Few parts, two calm finishes.

## Steps
1. Look at the example (`preview … hellolo --angles`), then at finished neighbours: Cozy Hollow `blockle,undabed,pillowallop,duvetta`; Crumb Kingdom `sandwish,oopsorbet,scoopberg,bananope`; Library
   `covertorch,generostar,shineanigan,skipgoat`; Attic `unpluggle,housewarble,recordito,anecdodo`.
2. Work family by family, in the order of the lists. Decide first what stays in the whole family, then give every form another outline.
3. For each creature: body, face, joke, `preview`; then `--angles` and `--clips`; then `build --only`. Most need three rounds. `memory` is one sentence for a grown-up.
4. Judge it, and repair before you go on. **Mist:** cover the name, would you know what it is? **Sticker at 96 pixels:** can you read feeling and joke? **Face:** both eyes and the mouth are free from
   the front, also in `happy`, `misted` and `talk`. **All round:** nothing hovers, the back is not empty. **Clips:** nothing flies off or passes through the face.
5. After each family draw one sheet with it and four neighbours: same softness, same size of eyes, different outlines and main colours. Then `npm run tidy -w @game/creature-factory -- <ids>`, commit, push.

#### Cozy Hollow. The green piece stays
- **pieceful** · curious · `wink` · #5cb88a #f7d774. Piece 500 of 500. It hides under the carpet and enjoys being talked about. One thick jigsaw piece of painted cardboard (`slab` with the corners above, `size` [1.5, 1.5], `depth` 0.3, id `body`, `paper`, `side` cream): the knob on top is its tuft, the knob at the side a stretched-out hand, the empty bay waits for somebody. On its corner a quarter of a yellow printed sun with two rays: the last bit of a picture. A corner of a small striped carpet (`sheet`, `cloth`) lies over its back and one shoulder like a hood. Eyes `round` that look aside, mouth `smirk`: it knows that everybody is searching. Small: jigsaw piece under a carpet. Never one blue piece, never the four bright colours together: both are signs of a cause.
- **jigsawyer** · curious · `split` · #3f7fc4 #f39c4a. Four hands wanted to place the last piece, so all four did. A little picture out of thick pieces with gaps as wide as a finger: the upper half in ONE piece, so that no seam runs through the face (id `body`, 1.2 wide), two pieces below, each turned by two or three degrees. One print runs over all of them: an orange evening sun, blue sea, one small boat. The green piece of `pieceful` goes in last, in the middle below the mouth, held by four hands of different size and colour (thick, small, old, tiny) from left, right and below. Eyes `round` that look down at it, mouth `tongue`: it is concentrating. Two lower knobs are its feet. Small: orange sun on blue, and hands.

#### Crumb Kingdom. The apple green checked napkin stays
- **napkindly** · grumpy · `sneeze` · #7f9f4a #f6ead2. Nine years under a table leg. Four or five flat, squashed folds of cloth on each other (`ball` with `"sq": 4`, `cloth`, paint `gingham`), each of another width; the face is squeezed into the lowest two (id `body`), cheeks pushed out. On its head a piece of round table leg like a much too heavy top hat (`lathe`, `wood`, 0.5 wide). Heavy `brows`, eyes `stern`, mouth `flat`, short arms braced on the floor. The cobweb on the leg is paint (`rays` and `rings`, pale), threads would be too thin. Small: a column on a crushed cushion.
- **tablittle** · silly · `bubbles` · #6fb7e6 #ffd75e. Not while drinking! A round table as thick as a cake (`lathe`, id `body`, 1.1 wide, 0.5 high) on three stubby legs, one kicks. The face fills the side: eyes `smiling`, mouth `laugh`, a fat white milk moustache (`moustache`, kind `walrus`). Napkin as bib, on top one yellow cup with two striped straws (`tube`, `bands`) bent outwards like feelers. Small: two straws and a laugh.
- **sitadel** · gloomy · `grow` · #b5713f #a9c46a. Squeezes everybody in. A round table as a castle: the checked cloth hangs to the floor as the wall (`lathe`, `flute` with 10 folds, id `body`), an open gate in it is the mouth (`slab` `arch`, dark, warm light inside, `"mouth": false`), two lonely eyes (`puppy`) above. Garden chair, kitchen chair, stool and upright suitcase stand close round it like towers, a big soup pot is the dome, the small blue table is pushed to one end, the folded napkin lies under the short leg. Each piece of furniture from at most five fat parts. Small: a castle with a pot as dome. No legs that walk.

#### Dreamlight Library. Six that stand alone, and Tock
- **squintillion** · grumpy · `wink` · #c2452f #d9f3ff. The menu goes further and further away. A thick round lens (id `body`, `ceramic`, pale blue: not `glass`, the eye needs a ground) in a fat brass `ring` = ONE huge eye (`"eyes": 1`, `size` near 0.3, `"shape": { "lid": 0.4 }`), `"mouth": false`. The red wooden handle is its body (`torso`), two short legs, and two arms three times as long hold a tiny blank card up to one side. Leans back. Small: one eye, very long arms. Rim and handle must be seen: it is no yellow or green one-eyed film figure.
- **windnocent** · grumpy · `puff` · #eef6fb #b98a4e. "Who, me?" A gust like soft ice (`tube` on a spiral, or kit `swirl`): narrow at the floor, WIDE on top, tipping into a curl; `satin`, warm cream with a few sky-blue stripes. Both hands up, both `brows` up, mouth `whistle`. In the tip of its tail it hides a torn-off brass door handle. Small: a swirl with raised hands. Never silver-blue (that is the Mist). Wide at the bottom it would look like the well-known heap: do not.
- **monotome** · sleepy · `notes` · #cdbfa5 #8f8672. One single note. The plainest book: a closed block as wide as high (`slab`, `depth` 0.6, `cloth`, id `body`, cream pages with `lines` on three sides), two flat grey feet, eyes `sleepy`, mouth `flat`, arms that hang. One small striped sock as bookmark. `"life": { "hop": 0.1, "speed": 0.6 }`. Small: a square with a sock. The joke is that there is nothing else.
- **babushkoala** · gloomy · `shrink` · #9aa3ad #d8485a. Smaller and smaller. A lacquered nesting doll (`gloss`) as koala, open at the waist: the lower half with one red flower on the belly, the upper half with big ears (`earRound`), a big blue-black nose and the first face (id `body`), lifted by its own arms like a hat. In the gap (0.35 or more) a smaller koala does the same (second face, `faces`), inside that one a thumb-sized one waves. The two big ones worry, the tiny one does not. Exactly two real faces, the tiny one gets two dark `ball`s. Small: big ears, and ears again below.
- **goudanight** · shy · `sneeze` · #f6b93b #c8352e. Smells stronger with every chapter. A thick wedge of cheese squeezed between two small dark blue book covers (`slab`, `cloth`) so that it bulges in front (id `body`), face on the bulge, lips pressed (`tiny`), pink cheeks. Four big holes, red wax rind, one pale green curl of smell (`tube`, `r` 0.04) that a finger pushes back in. Small: yellow wedge between blue covers. Never a square yellow block with trousers.
- **chronocle** · grumpy · `stars` · #31407f #f0c35a. The tower clock has sat down. A huge round face of blue enamel (`slab` `circle`, 1.1 wide, `gloss`, id `body`) with brass rim and simple marks (paint `dial`), on a short broad stone body with a few glowing `window`s and two steps. The pointed roof has slipped like a nightcap. **The two brass hands are the eyebrows:** at ten to two they frown, with `cheer` they lie flat. Eyes `stern` below them, mouth `flat`. At the side the edge of one `gear`, behind it something small and red. Small: a round frowning clock. The hands are never a moustache: that is a film clock.
- **tock** · shy · `hearts` · #e5484f #ffe2a8. Waits for somebody to say "tick". A small dented alarm clock (`gloss`, id `body`) with two brass `bell`s as ears and the hammer as tuft. Its dial is a heart painted by a child with one thick brush, a bit crooked, with two big quiet eyes in it and only a tiny hole where the hands were. Sits with dangling legs, hugs its `windkey` like a teddy bear, head tilted 8 degrees. Small: red circle, bells, heart. The finished `snoozle` is a sleeping alarm clock: this one is smaller, red and awake.

#### Echo Attic. The red thread stays
- **danglodon** · scared · `dance` · #fff3dc #e6515c. A tooth that has wobbled for nine days. Cream milk tooth (`lathe`, `ceramic`, id `body`) on two short root legs, tilted by about 22 degrees, one foot already in the air. Both hands hold a slice of apple. Red thread (`tube`, `r` 0.02) round the head in a `bow`; its other end is tied to a brass door knob on the floor (`"bone": "ground"`). Eyes `wide`, one bigger (`odd`), mouth `wobble`. Small: leaning tooth with a red bow.
- **spaghettooth** · silly · `splash` · #f08aa2 #ffdc8c. Whistles on every S. A smile on two legs: a fat gum-pink half moon (own corners, 1.2 wide, 0.7 high, `gloss`, id `body`), dark red inside, five chunky teeth and one gap. Two merry eyes on bumps on the upper lip, `"mouth": false`. One thick spaghetti comes through the gap and loops over the head, a blob of tomato sauce at its end. Red thread round one ankle. Small: the grin with the gap. No tongue sticking out: famous lips do that.
- **molarch** · sleepy · `bubbles` · #e6e2f5 #7656b0. Rinse and reign. A broad molar of milky pearl (`"sec": 4`, `pearl`, id `body`) on two thick roots; the four bumps on top ARE the crown, so it wears none. Eyes `sleepy`, chin up. An embroidered violet `pillow` hangs from its shoulders as a cape, tied with the red thread. One hand holds a tiny round silver box, the other shows a plain coin. Small: tooth with four bumps and a cape.

#### The lemon seal stays
- **inkvisible** · shy · `glow` · #f6e5b0 #f2c715. "Do you need glasses?" A thick cream envelope (`slab`, `paper`, id `body`) on two folded corners, the pointed flap pulled down like the brim of a hat, dark paper `glasses` slipped down so that both eyes look over them. One hand proudly holds up an empty sheet; where its warm thumb touches it, one small brown heart has appeared. Lemon slice as seal (`slab` `circle`, paint `rays`). Small: envelope, brim, glasses.
- **postalgia** · gloomy · `snowfall` · #8cb4cc #c93f48. "The weather is lovely." A wide low shoebox (`"sq": 6`, `paper`, id `body`, 1.2 wide, 0.6 high), the lid crooked like a hat, bundles of cream letters bulge out below it like wild hair (8 to 10 `slab`s). Eyes `asleep` in a happy sigh, red `bow` under the chin, one hand presses a postcard of the sea to its heart, elegant shoes that are much too big (`shoe`, kind `lady`). A lemon slice seals one letter. Small: lid, letters, bow.
- **locketale** · silly · `hearts` · #dca43c #3c908d. Two versions of one story. A fat gold heart locket that stands open like a book: two hearts (`slab` `heart`, `metal`) at an angle on one hinge = two characters. Left: apricot inside, eyes `smiling`, mouth `laugh`. Right: teal inside (`faces`), one brow up, mouth `flat`, finger raised. One leg each, walking apart, one long red scarf round both, a tiny lemon slice on the hinge. Exactly two faces. Small: two arguing hearts.

#### Toad, book and notches stay
- **tiptoad** · curious · `grow` · #79b768 #f3ecdf. Measured with a trick. A squat toad of painted wood (id `body`, 0.9 wide, 0.6 high, two eye bumps), on its back a chipped white door post twice its height with coloured notches (short bars, no numbers), a flat `book` on its head. Mouth `flat`. One eye looks straight ahead, very honestly, the other one checks the heels: two different eyes, see above. Under each heel a squashed `marshmallow`. Small: toad with a tall post. No crown.
- **overgran** · scared · `grow` · #ecc046 #4f79b5. Afraid of its own height. The toad's head (id `body`, 0.6 wide) and flat feet, in between a mustard-yellow folding ruler as thick as an arm in a slight zigzag, plain marks. Its head sticks through a wooden shelf board that it wears like a collar, jam jar on one side, biscuit tin on the other; both hands hold on. A blue striped pyjama top ends below the chin. Eyes `wide`, mouth `chatter`. Not higher than 2.1, or the eyes get tiny.
- **carrydoor** · curious · `spin` · #f3ecdf #79b768. Insists that you knock. A door frame out for a walk: two posts are long legs with green toad feet, the beam on top is the body (id `body`, 1.2 wide, 0.35 high) with the wide toad mouth and two kind eyes (`wise`), the book on it. Notches climb one post, a brass door knocker (`ring`) hangs from its nose and swings. One can look right through. The trick shows its back: put a coat hook there. Small: a frame with a face on top.

## Easy to get wrong
- **A ball with things on it.** If the Mist picture says that, begin again with the body. Take a third of the parts away before you add one.
- **Arms and things in front of the face**, above all in `happy` and in the sticker: smaller `cheer`, or `"portrait": { "clip": "idle", "at": 0 }`. What flies far out is cut off in the sticker.
- **At most two real faces.** Three are over the limit of 12,000 triangles.
- **Eyes too small.** Eye `size` divided by the whole height must stay above 0.055. Make the figure shorter, not the eyes strange.
- No letters and no numbers anywhere: clocks have dots, rulers have marks, letters have grey `lines`.
- What a hand holds goes into `holds` of that `arm` (the hand is at `[0, len, 0]`), or it stays in the air while the arm waves. **12 joints** are the limit: three belong to the body, a pair of arms and a pair
  of feet take two each. What moves alike goes into one group (`parts`) with one `move`.
- Threads and strings below 0.02 vanish on a phone. What sits at the end of a `chain` of 2 follows its last link: `"bone": "tail_1"`.
- Create only new files here. Finished recipes with mistakes belong to T-019. Two builds at the same time on one computer overwrite each other's `build/assets/index.json`.

## Done when
- [ ] The verify command ends without an error, and no warning is left that you cannot explain in *Where it stands*
- [ ] Every creature passed the five looks of step 4, and every family its sheet with neighbours
- [ ] No outline is called the same as another one, and nobody can name a character from elsewhere
- [ ] All files are tidy, have a `memory`, and are pushed

## Where it stands
Two artists work here at the same time: "indoors" (pieceful to tock) and "attic" (danglodon to carrydoor).

**Indoors**
- `pieceful`, `jigsawyer`: finished. The empty bay of `pieceful` is at the bottom, not at the side: the face needs the whole width, and so the two lower corners become legs. The carpet is plum and cream, so that red, yellow, green and blue never stand together. In `jigsawyer` the evening sun IS the face, and the four hands are its own four arms that come out of the edges of the lower pieces. A slab is filled from its middle: every corner has to be visible from there, otherwise a dark line crosses the face. That is why the knobs at the sides are only a little thicker than their necks.
- `napkindly`, `tablittle`, `sitadel`: finished. The apple green checks (#6f9c33 on #f6ead2) stay in all three: folded band under the table leg, bib with a bow at the back, wall of the castle. The folds are ONE flat tube that runs to and fro, not a pile of cushions. `sitadel` has its table legs outside the cloth, like pillars, because only so the short leg and the napkin below it can be seen; its mouth is the gate and does not move. The factory builds everything coarser when a recipe is above 7,000 triangles: sit on few parts, corners without rounding and `nv` are what saves most.
- `squintillion`, `windnocent`, `monotome`, `babushkoala`: finished. The eye of `squintillion` lies on lens AND rim (`"on": ["body", "rim"]`, `rx` 0.92): a sticker that misses its part bends backwards and gets a ragged edge. Its lids are glass blue and not red, because the shade around closed eyes is mixed from the colour of the lids and looked like a bruise. `windnocent` is one tube with a single groove (`flute` with `n` 1, `crest`, `twist`) and one blue stripe in it; both pass under the chin and above the brows, so the face sits on one turn. `babushkoala`: both big ones look past us, only the tiny one looks at the player.

**Attic**
- `danglodon`, `spaghettooth`, `molarch`: finished. The red thread is a cord as thick as a finger (radius 0.026), otherwise it is gone at 96 pixels; in `danglodon` knob and thread hang on the root and not on the ground, because a thread between both tears with every hop. Its apple is half an apple with stalk and leaf: a thin slice looked like a melon. The coin of `molarch` is held in front of the body: with a raised arm its outline in the Mist was an elephant. The four bumps of the crown are dents in one ball that lies on its back; a dent that reaches the outline leaves a crease there, so each of them ends just before it.
- `inkvisible`, `postalgia`, `locketale`: finished. The lemon slice is the same in all three (rind, white ring, eight segments painted with `rays`), only its size changes. The brim of `inkvisible` sticks out by 60 degrees, and `yaw` is -13: steeper or further turned, its tip covers the left eye. In `postalgia` the ribbon runs from the lid under the chin like the strings of a bonnet, so it also explains why the lid stays on. `locketale` has `yaw` 0, because its two halves are already turned by 31 degrees to each side; its raised eyebrow is a part and stays up in every mood, which is the joke.
