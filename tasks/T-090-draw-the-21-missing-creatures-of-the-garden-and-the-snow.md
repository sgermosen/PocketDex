---
id: T-090
title: Draw the 21 missing creatures of the garden and the snow
phase: 1
tier: sonnet
size: L
area: art
status: done
needs: []
files: [packages/content/looks/creatures/knozzle.json (new), packages/content/looks/creatures/wateringo.json (new), packages/content/looks/creatures/pouradox.json (new), packages/content/looks/creatures/thirstle.json (new), packages/content/looks/creatures/swoonflower.json (new), packages/content/looks/creatures/geraniumph.json (new), packages/content/looks/creatures/floppool.json (new), packages/content/looks/creatures/patchlantic.json (new), packages/content/looks/creatures/poolligator.json (new), packages/content/looks/creatures/stuckite.json (new), packages/content/looks/creatures/ladderador.json (new), packages/content/looks/creatures/branchive.json (new), packages/content/looks/creatures/snowkay.json (new), packages/content/looks/creatures/snowrious.json (new), packages/content/looks/creatures/stubberg.json (new), packages/content/looks/creatures/smallegend.json (new), packages/content/looks/creatures/yarnstick.json (new), packages/content/looks/creatures/tallegend.json (new), packages/content/looks/creatures/palmitten.json (new), packages/content/looks/creatures/avalaunt.json (new), packages/content/looks/creatures/snowsolo.json (new)]
verify: npm run build -w @game/creature-factory -- --only=knozzle,wateringo,pouradox,thirstle,swoonflower,geraniumph,floppool,patchlantic,poolligator,stuckite,ladderador,branchive,snowkay,snowrious,stubberg,smallegend,yarnstick,tallegend,palmitten,avalaunt,snowsolo
parts: [creatures/knozzle, creatures/wateringo, creatures/pouradox, creatures/thirstle, creatures/swoonflower, creatures/geraniumph, creatures/floppool, creatures/patchlantic, creatures/poolligator, creatures/stuckite, creatures/ladderador, creatures/branchive, creatures/snowkay, creatures/snowrious, creatures/stubberg, creatures/smallegend, creatures/yarnstick, creatures/tallegend, creatures/palmitten, creatures/avalaunt, creatures/snowsolo]
---

## Goal
21 creatures of Backyard Wilds and Snowdrift Lane have a name, a story and a written brief, but no body. In the app a plain egg stands in their place, their stickers are missing, and six
families cannot be seen growing up. You write one recipe (a JSON file) for each of them. The factory turns it into the model, the sticker and the shape in the Mist.

## Read first
- `packages/content/looks/README.md`, sections 1 to 10, 13 and 14. Use the reference behind them only for the words you need.
- `packages/content/looks/briefs/backyard-wilds.json` and `snowdrift-lane.json`. **The brief decides what is seen.** The lines below add how to build it and where it can go wrong.
- `moment`, `mischief`, `gift` in `packages/content/src/realms/backyard-wilds.ts` and `snowdrift-lane.ts` (search for `id: 'knozzle'`), and section 9 of `docs/STORY_BIBLE.md` (originality).

## What is there already
- `npm run preview -w @game/creature-factory -- knozzle,quacklip --out build/preview/a.png` draws up to 12 recipes from the exported files, `--angles` from five sides, `--clips` in 16 moments. It takes
  some seconds and needs Chromium once (`npx playwright install chromium`). `build/` is not in git.
- `npm run build -w @game/creature-factory -- --only=knozzle` writes `build/assets/creatures/knozzle.glb`, `knozzle.webp` (the sticker of the album: clip `wave` at 0.62 s, turned by `yaw`) and
  `knozzle.mist.webp` (its shape in the Mist, made from the same picture: **this is the outline test**). It ends with an error only when a chosen recipe is broken.
- T-095 adds a check without a browser and a card with all views of a creature. When it is done, use both. If it is open and you will do more than one of T-090 to T-094, do T-095 first.
- **Triangles.** A face costs 2,448 (eight expressions; 2,048 with `"mouth": false`; 2,754 with the trick `wink`). The rest is built as finely as fits into 7,000, so about 9,450 is normal.
  Dear are ribs (`flute` takes four columns for each: 12 at most), long `scatter`, `row` and `fringe`, and your own `nu` and `nv`.
- **Colours.** 40 of the 126 kit parts (`leaf`, `bow`, `boot`, `shoe`, `rope`, `beak`, `tuft`, `flag`, `book`, `crate`, `roof`, `button`, `stalk` and more) shade their colour once again, and then only the
  browser complains: `Cannot read the colour "b-12+30"`. Until T-019 or T-095 has repaired that, give kit parts a plain letter or a hex colour. The palette always needs `a` and `b`.
- **Two different eyes** cost no more than a pair: `"face": { "eyes": 1, "x": -0.2, "mouthX": 0.2, … }` and `"faces": [{ "eyes": 1, "x": 0.2, "mouth": false, … }]`.
- Finished parts to copy (open the recipe, take the part with this `id`, change the letters): acorn crown `mudame/crown`, plaster `leakaboo/plaster`, snail `muchlonger/snail`, brick chimney
  `hearthold/chimney`, moustache `sledward/moustache`, wooden spoon `mudame/spoon`, heap of snow `mittsing/drift`.

### A finished recipe, and why it is good
```json
{ "id": "leakaboo", "name": "Leakaboo", "memory": "The bucket was full at the sea and empty at the castle, and nobody knew why.", "pal": { "a": "#4ba3e3", "w": "#ffffff", "q": "#a5e2f8", "p": "#f6c79e", "k": "#1d3a5c", "t": "#d5dee6" }, "mat": "gloss", "yaw": -16, "spine": [0.3, 0.95], "life": { "speed": 1.05, "breath": 0.9 },
  "parts": [
    { "id": "body", "shape": "ball", "at": [0, 1.02, 0], "r": [0.5, 0.4, 0.48], "c": ["#78cbee", "#d2f3fd", 0.35, 1], "mat": "jelly" },
    { "id": "torso", "shape": "lathe", "prof": [[0, 0.13], [0.36, 0.13, 0.05], [0.4, 0.27, 0.01], [0.42, 0.29, 0.02], [0.41, 0.33, 0.01], [0.53, 0.96, 0.01], [0.575, 0.975, 0.02], [0.58, 1.04, 0.025], [0.535, 1.045, 0.02], [0.5, 0.95], [0.3, 0.9]], "c": ["a-10", "a+3"], "bands": [[0.55, 0.605, "w"]], "deform": [["dent", [-0.3, 0.42], [0.15, 0.13], 0.07, 0.6], ["dent", [0.1, 0.27], [0.13, 0.09], 0.035, 0.6]] },
    { "id": "bail", "at": [0, 0.98, 0], "rot": [47, 0, 9], "joint": true, "move": ["sway", 4, 0.6, 0, 0], "cheer": [-30, 0, 0], "bone": "body", "parts": [{ "shape": "tube", "path": [[-0.61, -0.02, 0], [-0.58, 0.3, 0], [-0.34, 0.58, 0], [0, 0.67, 0], [0.34, 0.58, 0], [0.58, 0.3, 0], [0.61, -0.02, 0]], "r": 0.032, "c": "w" }, { "shape": "tube", "path": [[-0.17, 0.655, 0], [0, 0.675, 0], [0.17, 0.655, 0]], "r": 0.062, "caps": [0.4, 0.4], "c": "w-4" }] },
    { "id": "ear", "mirror": true, "shape": "ball", "at": [0.565, 0.96, 0], "r": [0.05, 0.085, 0.085], "c": "a-14", "bone": "body" },
    { "id": "hole", "at": [0, 0.68, 0.475], "rot": [11, 0, 0], "bone": "body", "parts": [{ "shape": "loop", "out": "circle", "size": [0.17, 0.17], "r": 0.027, "c": "a-20" }, { "shape": "ball", "half": true, "r": [0.085, 0.085, 0.022], "at": [0, 0, -0.006], "c": "k" }] },
    { "id": "jet", "bone": "body", "shape": "tube", "path": [[0, 0.68, 0.47], [-0.05, 0.72, 0.58], [-0.1, 0.6, 0.68], [-0.13, 0.32, 0.75], [-0.14, 0.03, 0.78]], "r": [0.036, 0.04, 0.044, 0.05, 0.06], "c": "q", "mat": "jelly" },
    { "use": "puddle", "at": [-0.14, 0, 0.76], "r": [0.2, 0.13], "c": "q", "mat": "jelly" },
    { "id": "plaster", "bone": "body", "at": [0.355, 0.66, 0.335], "rot": [9, 46, -28], "parts": [{ "shape": "slab", "out": "rect", "radius": 0.06, "size": [0.3, 0.12], "depth": 0.03, "bevel": 0.012, "c": "p", "mat": "matte", "deform": [["wrap", 0.48]], "paint": [{ "p": "dots", "c": "p-16", "nu": 12, "nv": 3, "r": 0.006 }] }, { "shape": "slab", "out": "rect", "radius": 0.02, "size": [0.11, 0.1], "depth": 0.035, "bevel": 0.014, "at": [0, 0, 0.008], "c": "p+26", "mat": "matte" }] },
    { "use": "foot", "r": [0.15, 0.1, 0.2], "x": 0.2, "z": 0.12, "c": "a-16" }
  ],
  "face": { "y": 1.185, "gap": 0.44, "eye": { "kind": "shy", "size": 0.18, "ink": "k", "glow": "#5cc4f2" }, "mouth": false, "blush": "#ff9db4", "blushX": 0.36, "blushY": -0.07, "blushSize": 0.09 }, "pose": { "head": [4, 0, -4] } }
```
- **The object is the creature.** The part with the face is called `body` (the water), the bucket below it `torso`: feet, arms and scarves then find their places.
- **One joke, far away from the face:** hole, jet, puddle. There is no mouth, because the leak says everything.
- **Alive:** the handle has a hinge (`joint`), sways and flies up when it is happy (`cheer`). Two dents and a crooked plaster take away the last perfect line. The head is tilted (`pose`).
- **Few parts, three finishes:** `gloss`, `matte`, and `jelly` for the water, which is not transparent, so that the face has a ground. White stripe and plaster stand out from the blue.

## Steps
1. Look at the example (`preview … leakaboo --angles`), then at finished neighbours: `quacklip,shirtwheel,strawbelly,zuccolosso,escargogo` and `yaybell,snowmnibus,mittsing,toesicle,slosheep`.
2. Work family by family, in the order of the lists. Decide first what stays in the whole family, then give every form another outline.
3. For each creature: body, face, joke, `preview`; then `--angles` and `--clips`; then `build --only`. Most need three rounds. `memory` is one sentence for a grown-up.
4. Judge it, and repair before you go on. **Mist:** cover the name, would you know what it is? **Sticker at 96 pixels:** can you read feeling and joke? **Face:** both eyes and the mouth are free from
   the front, also in `happy`, `misted` and `talk`. **All round:** nothing hovers, the back is not empty. **Clips:** nothing flies off or passes through the face.
5. After each family draw one sheet with it and four neighbours: same softness, same size of eyes, different outlines and main colours. Then `npm run tidy -w @game/creature-factory -- <ids>`, commit, push.

#### Backyard Wilds. Brass stays: hose, can, cloud
- **knozzle** · silly · `sneeze` · #2fa36b #e8b93f. Holds its breath until you look in. One fat green hose (`tube`, id `torso`, `rubber`, `r` 0.1 all along) tied into a pretzel knot that stands on its two lower loops. Head = the brass nozzle turned to you: a thick disc (`slab` `circle`, `metal`, id `body`, 0.6 wide), mouth `o` in a brass `ring`, two puffed cheeks (`ball`), eyes `wide`. A fat `drop` (`glass`) hangs from the other end. Small: pretzel with a brass face. Not a snake: no thin tail, no tongue. Not our example `hosenail`.
- **wateringo** · curious · `dance` · #ff8fb0 #2aa7a0. Checks whether your feet have grown. Can (`lathe`, `gloss`, id `torso`) high up on ONE long leg (`tube`, `r` 0.055) with a flat foot; the spout is an S-shaped neck, at its end the head (`ball`, id `body`, half as wide as the can) with the sprinkler as beak (`lathe`, `metal`, paint `dots`, `"mouth": false`); a `handle` (`cup`) is the tail. The other leg is tucked up in one wet teal `shoe` (`clog`, `"mirror": false`) with a green `twig`. Small: a flamingo pose. No wings, no feathers.
- **pouradox** · gloomy · `rainbow` · #7f93b8 #ffd24d. Did not know that everything had been watered. Heavy cloud (`fluff`, id `body`, 1.1 wide, 0.7 high) on four thick legs of rain (`tube`, `gel`, `r` 0.09), each out of a brass rose (`lathe`). Guilty `brows`, mouth `wobble`, hands behind its back. On its head a terracotta pot with a sprout, dry under a tiny yellow `umbrella`. Small: yellow umbrella on a dark cloud. Shade the blue towards violet, because the Mist is silver-blue.
#### Pot, plaster and red bud stay
- **thirstle** · grumpy · `puff` · #b9683f #d8c38a. The one pot nobody watered. Pot with a thick rim (`lathe`, id `body`, `matte`, paint `cracks`) and the plaster; hair = 7 to 9 fat straw stalks (`tube`, `r` 0.03 or more) in all directions, one small red bud deep inside; two curled brown leaves (`slab` `leaf`, `bend`) folded like arms below the mouth; eyes `stern`, one brow up, mouth `flat`; one foot points at a dry saucer (`lathe`, `"bone": "ground"`). Small: spiky hair and crossed arms.
- **swoonflower** · gloomy · `wink` · #6fae5c #ff8a78. Faints, and peeks whether you look. Same pot on the left (not the `body`). A soft stem (`tube`, `r` 0.07) makes one big arch over the rim down to the floor. The coral flower head lies on a small `pillow`: a round face (id `body`, 0.5 wide) in a ring of eight petals (`mane`, kind `petal`). One round `leaf` on the forehead, one hangs. Eyes `sleepy` that look aside (`"shape": { "look": [0.3, 0] }`). Small: the arch. Roll the head 25 degrees at most, or the face cannot be read.
- **geraniumph** · gloomy · `stars` · #e5422c #3c7a48. Survived two moves, three cats and a football. Thick green stem with the face (`lathe`, id `body`); hair = one scarlet `fluff` ball, 0.9 wide, with at most 12 `slab` `flower`s; two round leaves with a dark ring (paint `rings`) raised like fists, one with a bite (own corners); the plastered pot as shorts on short legs, tied with a `rope`, with a round `dent`; the acorn crown, crooked. Eyes `brave`. Small: red ball and two green fists. No gold-mended cracks, no climbing vine: festival creatures have those.
#### Valve nose and yellow stripes stay
- **floppool** · sleepy · `shrink` · #45c3cf #ffe169. Goes flat while you talk. Two fat glossy rings on each other (one `lathe` with two bulges, id `body`); taller than a real pool (1.1 wide, 0.8 high), or the face gets tiny. The left side stands proud, the right side has sunk and hangs over like melted cheese (`dent`, `drip`). Valve = nose, the plug hangs from the mouth like a tired tongue, eyes `sleepy`; a small green frog (two `ball`s, two eye bumps) in the last water (`jelly`). Small: the crooked rim.
- **patchlantic** · shy · `splash` · #2f6fd0 #ff8a5c. Eleven patches, two hands. The pool stands on its edge like a coin (`slab` `circle`, 1.2 wide, with a fat `ring` as rim), six to eight big coral patches with different outlines (paint `patch` or thin `slab`s), two `arm`s try to cover some of them. The face looks away and blushes. On top a curl of `glass` water with foam (`fluff`) and one sailing `leaf`. Small: blue coin with coral spots and a wave.
- **poolligator** · sleepy · `bubbles` · #4fb06d #ffc24a. One yawn, and the pool is empty. A blow-up alligator curled into a ring (`tube`, `r` 0.2, `gloss`), tilted to us so that the water in the middle shows; golden belly stripes, seams, valve on the nose, three coral patches. Head (id `body`) at the front with a broad flat snout that holds its own tail tip; round teeth (`marshmallow`), bulging cheeks, eyes `wide` on two bumps, one fat foot over the edge. Small: a ring with a snout. A pool toy: no scales, no claws, no clothes.
#### The red tail with three bows stays
- **stuckite** · scared · `float` · #e8503a #3b6fc4. "I am not stuck, I enjoy the view." `slab` `diamond` (id `body`, `paper`, red and blue quarters with the paint `panels`) at a slant in a forked branch (`tube`, `wood`, `"bone": "root"`: it takes the branch along when it floats). Two arms hug the branch below the face, the long red tail goes round it twice and carries three `bow`s. Brave `smile`, worried eyes that look up. The snail is not worried at all. Small: diamond, branch, bows. Not our example `kitewhale`.
- **ladderador** · jumpy · `grow` · #e0b04a #4a9a8f. A ladder that wags. A big A on four legs (bars: `ball` with `"sq": 5`, `wood`), two steps are the back, the top step is a broad head (id `body`, 0.7 wide) with teal cloth ears (`earFloppy`), eyes `puppy`, mouth `tongue`. Tail with three bows as collar, splashes of paint (`splat`) as spots, a short rope tail (`["wag", 25, 3]`), one rubber foot lifted. Small: the A with ears. Turn it half to the side (`yaw` about -35) so that one sees the ladder.
- **branchive** · scared · `confetti` · #6d8f3c #8a5a36. Cannot let go of anything. Short stout trunk (`lathe`, id `body`, `wood`, `roots`), two thick branches raised like arms (`tube`, `r` 0.12) with a faded kite, a blue ball, one left shoe, a plain postman's cap (`hat`, kind `cap`). Three round leaf puffs (`fluff`) with the acorn crown, the red tail as scarf, one low branch swept clean with a small `pillow`. Small: two full arms and three green balls. Must differ from the finished `cherishade`; not a talking tree from a film.
#### Snowdrift Lane. What is left of a snowman stays: carrot or cone, twigs, stubbornness
- **snowkay** · silly · `sneeze` · #8db255 #f2f7ee. More lawn than snow. Two lopsided balls (`ball`, `flock`, `lump`), grass green with patches of snow (paint `splat`), seven fat blades on top (`grass`), a fir cone as nose (`shell`, kind `cone`, brown), eyes `button` with a brown `leaf` lying round one of them, wide `smile`. One `twig` arm in its place, the other grows out of the head and waves. Small: green ball with a twig on its head. No carrot, no single big tooth, no three twig hairs: a famous snowman has those.
- **snowrious** · grumpy · `wink` · #eaf3fb #2f3a56. Laughs only inside. Three perfect balls (`matte`), carrot, eyes `stern`, mouth `flat`. Tower: straw `hat`, knitted hat with pompom, saucepan, dark top `hat`, on it a fat happy pigeon (`ball`, orange `beak`); it leans 5 degrees. Twig arms, one red mitten in salute. Small: the tower with the pigeon. The tower is at most as high as the body, or the eyes get tiny.
- **stubberg** · grumpy · `shrink` · #98a1ab #e8743b. Is not melting. A boulder of old slush, wider than tall (`ball`, `"sq": 3`, `lump`, paint `layers`, warm grey), dented orange traffic cone as hat (`lathe` on a square foot), carrot stump, heavy brows of ice, twig arms crossed below the mouth, a blue `puddle` it does not look at, one yellow dandelion (`flower`, 12 petals). Small: orange cone on a grey rock.
#### The flat hand that measures the snow stays, and climbs
- **smallegend** · silly · `grow` · #e0524a #f6f3ea. "The snow was THIS high." Short thick pole with a round cap (`lathe`, id `body`, 0.55 wide, 1 high, wide `bands` red and white) in a round foot of snow. Snow moustache, raised brows, one hand on the hip; the other arm is long, with a flat `mitten` hand (`slab`, turned flat like a table) at knee height. Small: stripes and the low flat hand.
- **yarnstick** · silly · `grow` · #2f9a8c #e0524a. "Up to my ears!" The same pole, twice as high, on tiptoe on a small wobbling chair (a third of the height at most). A thick teal scarf winds round it like a spiral staircase (`tube`, `knit`, `"asp": [1, 0.5]`) and trails on the floor; two `needle`s through the top with the next piece on them; the flat hand beside the ear; eyes `wide`. Small: the spiral.
- **tallegend** · sleepy · `grow` · #a8463a #f0b94a. Fell asleep in its own story. A very tall pole, bent over at the top (`bend`), with the whole brick chimney as hat and one fat curl of smoke. Leans on a copper soup ladle as big as a shovel, scarf as apron, flat hand straight up over the chimney. Eyes `asleep`, sure `smile` under the snow moustache. Keep the pole at least 0.5 wide and the figure below 2.2.
#### Three that stand alone
- **palmitten** · scared · `confetti` · #3fa35b #ff7d5c. A palm that moved north. Short round trunk with four soft rings (`lathe`, id `body`, brown) in a coral `scarf`; seven thick fronds (`slab` `leaf`, `bend`), each with one different sock or mitten on its tip (one part each, no ribs); eyes `wide`, mouth `chatter`, root feet on tiptoe in a thin patch of snow, dark `glasses` pushed up. Small: seven coloured tips.
- **avalaunt** · shy · `hearts` · #f2f7fc #d9486a. The hug that is bigger than you. One soft bell of snow (`lathe` with `"smooth": true`, id `body`, 1.5 wide, 1.3 high), violet-blue shade at the bottom; berry-red `knit` shawl, two thick arms wide open; big rosy face, eyes `puppy`; wide `hat` with a cushion of snow (`moss`); four parcels, a cake tin and a ball of wool stick out; a row of small gold `windows` along the hem. Small: white bell, red shawl, open arms. A mountain, not a person: no legs, no hair, no waist. Not a white blow-up robot, not a furry snow monster.
- **snowsolo** · scared · `float` · #9fd8ff #ffe08a. The first one that dares. One snowflake as thick as gingerbread: a round middle (id `body`, `jelly`, gold light in the core, 0.55 wide or more) and six rounded arms, all different; the lowest is stretched down like a foot that tests the water. Eyes `brave`, size 0.12 or more, mouth `wobble`. `"life": { "float": 0.2 }`, leans forward, one short gold trail (`"loose": true`). `glass` only for the tips. Small: six arms and a face.

## Easy to get wrong
- **A ball with things on it.** If the Mist picture says that, begin again with the body. Take a third of the parts away before you add one.
- **Eyes too small.** Tall figures lose their face: eye `size` divided by the whole height must stay above 0.055. Make the figure shorter, not the eyes strange.
- **Arms and things in front of the face**, above all in `happy` and in the sticker: smaller `cheer`, or `"portrait": { "clip": "idle", "at": 0 }`. What flies far out is cut off in the sticker.
- **At most two real faces.** Three are over the limit of 12,000 triangles. Snail, frog and pigeon get two dark `ball`s as eyes.
- What a hand holds goes into `holds` of that `arm` (the hand is at `[0, len, 0]`), or it stays in the air while the arm waves. **12 joints** are the limit: three belong to the body, a pair of arms and a pair
  of feet take two each. What moves alike goes into one group (`parts`) with one `move`.
- What sits at the end of a tail follows its last link: `"bone": "tail_1"` for a tail with `"chain": 2`. If the tail has only a `wave`, `"bone": "tail"` fails, and only in the browser.
- The trick is only a movement (`packages/creature-factory/src/rig/tricks.ts`). Bubbles, stars and snow come from the app: do not build them.
- The album page is light: pale creatures need a strong colour at their outline. On the night map dark ones need a light edge.
- Create only new files here. Finished recipes with mistakes belong to T-019. Two builds at the same time on one computer overwrite each other's `build/assets/index.json`.

## Done when
- [x] The verify command ends without an error, and no warning is left that you cannot explain in *Where it stands*
- [x] Every creature passed the five looks of step 4, and every family its sheet with neighbours
- [x] No outline is called the same as another one, and nobody can name a character from elsewhere (the redrawn ones: so far only the judge was asked, see *For T-165*)
- [x] All files are tidy, have a `memory`, and are pushed

## Seen from outside
Looked at by three people who had never seen a Brumigo and saw no names (30 December, for T-165; the number of people who said it in brackets). Everybody else of this task was read as it is meant.
- **Swoonflower** (1): a head that lies on a cushion with half-closed eyes and a mouth turned down reads as a deathbed. If it only sulks, one eye should peep.
- **Pouradox** (1): the water runs out below, between the legs, and the face is ashamed. A child that wets the bed will be teased with it.
- **Patchlantic** (1): crossed plasters on a ring, a whirl and a worried look say "drowning". **Floppool** (1): the yellow valve sits where a mouth belongs, and there is a second mouth below it.
- **Snowkay** (2): one red button eye and one dark eye in an orange patch look like an injury, not like a joke. **Yarnstick** (1): the many rounds of scarf look as if he were tied to his chair.

All six were drawn again, see *Where it stands*.

## Where it stands
**All 21 are drawn, judged and built.** Two artists drew them (30 December), then a judge looked at every card and every movement, at the seven families next to their neighbours, at both globes, and at the finished
stickers and shapes in the Mist. Everybody got marks from 1 to 5 for outline, face, joke, feeling, all round and movement. Whatever was below 4 was drawn again. Now nothing is.

**The build** ends without an error. Two warnings are left, and both are meant: *knozzle, lips covers 15 % of the mouth* (the mouth is the hole of the nozzle, the lips are its rim) and *tallegend, moustacheR covers 16 %
of the mouth* (the smile sits under the moustache, every expression was looked at).

### What the judge changed, and why
The first six answer *Seen from outside*.
- **Pouradox**: every leg of rain ends in a flower pot that runs over, the puddle is gone, and the eyes look up and hope that you are not angry. It meant well and overdid it, nothing has happened to it.
- **Swoonflower**: two dreamy eyes, one of them peeps, and a small smirk. It plays a faint. Larger flower, smaller pot.
- **Patchlantic**: no cross of plasters any more, but eleven outlines a child can name (star, circle, square, heart, drop, triangle in front, five more behind). The wave is an open quiff and no whirl, the mouth smiles.
- **Floppool**: the back wall is still full of air and carries the face above its own water, the right side has melted, the frog leans against the last bit of air. The valve is a small nose, the plug a tongue, so there is one mouth.
  With an even rim it was a loaf in the Mist, and with the frog at the very end it was a snail: the frog must sit **between** two pieces of rim.
- **Snowkay**: the whole face lies on one handful of snow. The button is blue, large and without thread (crossed thread reads as "knocked out"), the living eye is as big as the button, and the leaf is a raised eyebrow above it.
- **Yarnstick**: a real scarf with a knot and fringe. Only one loose round crosses the belly like a stair and leaves behind the chair; the back of the chair is so low that nothing is tied to it.
- **Geraniumph**: larger face, and flowers all over the red ball, which looked like a strawberry. **Thirstle**: larger eyes, a care label on its back. **Poolligator**: larger eyes, and the tip of the tail curls up beside the snout,
  otherwise nobody sees that it holds its own tail. **Snowrious**: larger eyes, a narrower brim. **Snowsolo**: everything 0.19 higher, because `float` swings around the rest position and the toe went into the ground.
- **Lighter lids** (`skin`) for all twelve of the garden: around closed eyes lay dark clouds that looked like bruises.

### What stays in a family, and what must not be undone
- **Hose, can, cloud**: brass and water blue. Wateringo looks to the right (`yaw` 8), because its head sits on the left. Pouradox hides the handle of the tap behind its back.
- **Pot**: terracotta with a thick rim, the plaster on it, and the red bud that becomes a flower and then a ball of flowers. What is glued to the rim hangs on `head`, or it sinks in when the pot nods. Swoonflower lies on the left, because
  `wink` leans to the right of the picture; its two lowest petals are missing, they would lie in the cushion. Geraniumph's arms `sway` around axis 0; sideways they go through the flowers.
- **Pool**: valve as nose, crisp yellow stripes, blue water. The pools are closed `tube`s, because only a tube can be fat on one side and flat on the other; both ends lie in each other. Floppool and Poolligator hang on `body` completely: on
  `head` the sleepy nod pressed them into the lawn. Poolligator has no painted mouth, its feelings are in eyes and brows.
- **Kite tail**: red with exactly three cream bows (two hollow `lathe` cones and a ball; the kit part `bow` turns into a knot when it is small). Stuckite's lower quarters are both red, so that the face lies on one colour. Ladderador's ladder
  is turned 54 degrees away and the head looks back, so that the A and the face are seen at once. Branchive's ball wears the cap: one pile instead of two things.
- **Snowman**: twig arms, carrot or cone, stubbornness. Snowkay has exactly three handfuls of snow. Snowrious keeps its ruler of a mouth even when it is grumpy; the carrot points straight ahead, or it lies across the mouth at every nod.
  Stubberg shrinks in its trick, puddle and dandelion do not (`ground`): that is the joke.
- **Pole**: stripes of the same height with one feature on each, teal sleeves, the flat hand. The top stays white: a red top, red sleeves or one big white face made an old man with a red cap out of it. The sticker is `idle` at 0, because
  the wave lifts the hand that measures. Tallegend is a straight pole, its bend is the pose; `q` 1.58 gives it an odd number of segments, with an even one an edge pokes through the painted mouth.
- **Alone**: Palmitten's seven tips are about 35 degrees apart, and its worried brows are parts of their own, because the painted ones are too thin. Avalaunt has no heaps of snow beside the hem, they looked like feet; one window at the back
  is dark, somebody is already asleep. Snowsolo's six arms all carry the same pair of twigs near the middle and differ only at their ends, otherwise nobody sees a snowflake.

### Learned here, true for every recipe
- **`skin`** is also the colour from which the shade around closed eyes is made, and it comes out much darker. On a strong colour set it yourself: each channel of the body colour (0 to 1) divided by 0.94, to the power of 1/2.8.
- **`float`** swings up and down by its amount, so the lowest part must rest at least that high. The checker says nothing.
- Scarf, shawl or folded arms below the mouth need `"soft": true` on each of their parts, or they slide over the mouth when the head sinks. Only `--clips --size 512` shows it.
- A single painted eye (`"eyes": 1`) is always drawn as a right one. Painted brows appear in *sad* and *grumpy* even when you have built your own.

### For T-165
- Three recipes go a little further than their brief: the flower pots under Pouradox, the face on the inside of Floppool's wall, Snowkay's leaf as an eyebrow (the brief lays it around the eye). When the briefs are touched, please follow the models.
- The three people from outside saw the old versions. Nobody but the judge has seen the new ones yet: they belong into the last look without names.
