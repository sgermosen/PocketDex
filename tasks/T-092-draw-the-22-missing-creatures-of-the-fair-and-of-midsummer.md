---
id: T-092
title: Draw the 22 missing creatures of the fair and of midsummer
phase: 1
tier: sonnet
size: L
area: art
status: taken
since: 2026-12-29 23:48
by: 2026-12-29-a
needs: []
files: [packages/content/looks/creatures/dramatree.json (new), packages/content/looks/creatures/blankespeare.json (new), packages/content/looks/creatures/flopera.json (new), packages/content/looks/creatures/potatatam.json (new), packages/content/looks/creatures/tantadrum.json (new), packages/content/looks/creatures/rumpustra.json (new), packages/content/looks/creatures/rerollo.json (new), packages/content/looks/creatures/paragraffe.json (new), packages/content/looks/creatures/boardquake.json (new), packages/content/looks/creatures/mopolka.json (new), packages/content/looks/creatures/discolander.json (new), packages/content/looks/creatures/tiptoegether.json (new), packages/content/looks/creatures/hairoke.json (new), packages/content/looks/creatures/fantenor.json (new), packages/content/looks/creatures/microphoenix.json (new), packages/content/looks/creatures/tiglitter.json (new), packages/content/looks/creatures/carouselle.json (new), packages/content/looks/creatures/encora.json (new), packages/content/looks/creatures/puffollow.json (new), packages/content/looks/creatures/smellover.json (new), packages/content/looks/creatures/lamppostpone.json (new), packages/content/looks/creatures/solstilts.json (new)]
verify: npm run build -w @game/creature-factory -- --only=dramatree,blankespeare,flopera,potatatam,tantadrum,rumpustra,rerollo,paragraffe,boardquake,mopolka,discolander,tiptoegether,hairoke,fantenor,microphoenix,tiglitter,carouselle,encora,puffollow,smellover,lamppostpone,solstilts
parts: [creatures/dramatree, creatures/blankespeare, creatures/flopera, creatures/potatatam, creatures/tantadrum, creatures/rumpustra, creatures/rerollo, creatures/paragraffe, creatures/boardquake, creatures/mopolka, creatures/discolander, creatures/tiptoegether, creatures/hairoke, creatures/fantenor, creatures/microphoenix, creatures/tiglitter, creatures/carouselle, creatures/encora, creatures/puffollow, creatures/smellover, creatures/lamppostpone, creatures/solstilts]
---

## Goal
18 creatures of Hullabaloo Fair and all 4 of the festival Long Light have a name, a story and a written brief, but no body. In the app a plain egg stands in their place and their stickers are missing.
Hullabaloo Fair lacks its guardian and its legendary, and Long Light has nobody at all to meet. You write one recipe (a JSON file) for each of them.

## Read first
- `packages/content/looks/README.md`, sections 1 to 10, 13 and 14. Use the reference behind them only for the words you need.
- `packages/content/looks/briefs/hullabaloo-fair.json` and `long-light.json`. **The brief decides what is seen.** The lines below add how to build it and where it can go wrong.
- `moment`, `mischief`, `gift` in `packages/content/src/realms/hullabaloo-fair.ts` and `packages/content/src/festivals.ts` (search for `id: 'dramatree'` and `id: 'puffollow'`), and section 9 of
  `docs/STORY_BIBLE.md` (originality).

## What is there already
- `npm run preview -w @game/creature-factory -- potatatam,tutuboot --out build/preview/a.png` draws up to 12 recipes from the exported files, `--angles` from five sides, `--clips` in 16 moments. It takes
  some seconds and needs Chromium once (`npx playwright install chromium`). `build/` is not in git.
- `npm run build -w @game/creature-factory -- --only=potatatam` writes `build/assets/creatures/potatatam.glb`, `potatatam.webp` (the sticker of the album: clip `wave` at 0.62 s, turned by `yaw`) and
  `potatatam.mist.webp` (its shape in the Mist, made from the same picture: **this is the outline test**). It ends with an error only when a chosen recipe is broken.
- T-095 adds a check without a browser and a card with all views of a creature. When it is done, use both. If it is open and you will do more than one of T-090 to T-094, do T-095 first.
- **Triangles.** A face costs 2,448 (eight expressions; 2,048 with `"mouth": false`). The rest is built as finely as fits into 7,000, so about 9,450 is normal and two faces end near 11,900. Dear are ribs
  (`flute` and `folds` take four columns for each: 12 at most), long `scatter`, `row` and `fringe`, and your own `nu` and `nv`. Curtain, ruff, mop and wig of this fair all tempt you into ribs: count them.
- **12 joints.** Three belong to the body, a pair of arms and a pair of feet take two each, five are left. What moves alike goes into one group (`parts`), and gets one `move` together.
- **Colours.** 40 of the 126 kit parts (`bow`, `collar`, `shoe`, `boot`, `rope`, `beak`, `bell`, `button`, `leaf`, `stalk`, `peg`, `roof`, `medal` and more) shade their colour once again, and then only the
  browser complains: `Cannot read the colour "b-12+30"`. Until T-019 or T-095 has repaired that, give kit parts a plain letter or a hex colour. The palette always needs `a` and `b`.
- **Two different eyes** cost no more than a pair: `"face": { "eyes": 1, "x": -0.2, "mouthX": 0.2, … }` and `"faces": [{ "eyes": 1, "x": 0.2, "mouth": false, … }]`. An eye that is hidden on purpose is left
  out with `"eyes": 1`; one that stays shut is `"wink": 1` or `-1`.
- Finished parts to look at or copy (open the recipe): wooden spoon `mudame/spoon`, fire `hearthold/fire`, hand with fingers `handprince`, muzzle, nostrils and mane of a horse `wheezebra`, striped tail `snoozle/tail`.

### A finished recipe, and why it is good
```json
{ "id": "pushalala", "name": "Pushalala", "memory": "The toy that sang. Nobody ever said who took the batteries out.", "pal": { "a": "#ffd02e", "b": "#7a55c7", "c": "#fff4e0", "d": "#ff5d5d", "s": "#c9ced6" }, "mat": "gloss", "yaw": -14,
  "parts": [
    { "id": "body", "shape": "lathe", "c": ["b-6", "b+6"], "prof": [[0, 0.17], [0.36, 0.17, 0.05], [0.4, 0.23, 0.04], [0.375, 0.29, 0.03], [0.375, 0.66, 0.03], [0.4, 0.71, 0.04], [0.36, 0.78, 0.05], [0, 0.79]], "bands": [[0.255, 0.325, "c"], [0.62, 0.695, "c"]] },
    { "use": "foot", "r": [0.15, 0.1, 0.19], "c": "b-22" },
    { "id": "coil", "at": [0, 0.77, 0], "rot": [2, 0, -3], "move": ["pulse", 0.05, 0.9], "parts": [{ "use": "spring", "r": 0.2, "h": 0.42, "turns": 3, "wire": 0.042, "c": "s" }, { "id": "cap", "at": [0, 0.52, 0], "rot": [16, 0, -6], "parts": [{ "id": "top", "shape": "slab", "out": "circle", "size": [1.24, 1.2], "depth": 0.27, "bevel": 0.125, "puff": [0.03, 0], "nu": 40, "rings": 9, "rot": [-90, 0, 0], "c": "a", "side": "a-7", "deform": [["dent", [0.05, 0.02], [0.2, 0.29], 0.085]] }, { "shape": "lathe", "prof": [[0, -0.18], [0.27, -0.17, 0.03], [0.33, -0.1, 0.03], [0.33, -0.02]], "c": "b-8", "nu": 26 }] }] },
    { "use": "arm", "len": 0.36, "r": 0.07, "up": 38, "handC": "c", "cuff": "c", "c": "b", "cheer": [10, 0, 16], "droop": [0, 0, -62], "on": { "az": 84, "y": 0.72, "sink": 0.02 } }
  ],
  "face": { "y": 0.535, "gap": 0.36, "eye": { "kind": "smiling", "size": 0.135, "ink": "#2b1a52" }, "mouth": "laugh", "happy": "laugh", "sad": "wobble", "mouthY": -0.095, "mouthSize": 0.125, "blush": "#ff7fb0", "blushX": 0.27, "blushY": -0.07 }, "pose": { "head": [-4, 0, 6] }, "life": { "speed": 1.2, "hop": 0.42 } }
```
- **Five parts, one outline.** A tin drum, a spring, a button like a mushroom: you know it as a black shape. Everything that would make it "nicer" was left out.
- **The spring is the joke and the movement:** `"move": ["pulse", 0.05, 0.9]` keeps it bobbing, `"hop": 0.42` lets the whole toy jump. A dent in the button says how often it was pressed.
- **The face says one thing, loudly:** `smiling` eyes, `laugh` as big as fits, nothing in front of it. The arms are short, and even in `cheer` they stay beside it.
- **Far apart colours:** yellow on violet, cream bands between them, chrome in the middle.

## Steps
1. Look at the example (`preview … pushalala --angles`), then at the finished neighbours `nosewhere,tutuboot,tallmost,halloon,robstacle,conicorn`, and for the festival `knotlight,lampkin,lampadour,hearthold`.
2. Work family by family, in the order of the lists. Decide first what stays in the whole family, then give every form another outline.
3. For each creature: body, face, joke, `preview`; then `--angles` and `--clips`; then `build --only`. Most need three rounds. `memory` is one sentence for a grown-up.
4. Judge it, and repair before you go on. **Mist:** cover the name, would you know what it is? **Sticker at 96 pixels:** can you read feeling and joke? **Face:** both eyes and the mouth are free from
   the front, also in `happy`, `misted` and `talk`. **All round:** nothing hovers, the back is not empty. **Clips:** nothing flies off or passes through the face.
5. After each family draw one sheet with it and four neighbours: same softness, same size of eyes, different outlines and main colours. Then `npm run tidy -w @game/creature-factory -- <ids>`, commit, push.

#### The odd socks and the round spot of light stay
- **dramatree** · shy · `petals` · #5a9e4b #c98f52. "Did you see me standing still?" A brown cardboard tube (`lathe`, `paper`, id `torso`); in its round hole sits the small beaming face on a cream `ball` (id `body`, 0.45 wide, eye `size` 0.12 or more). Crown = ONE flat wavy piece of green felt (`slab` `cloud`, `flock`). Two branches held stiff (no `move`), only the smallest twig at the end waves. Two odd socks, and a warm flat disc of light (`lathe`, `ember`, `"bone": "ground"`, 1.1 wide). Small: a flat green cloud on a tube. A costume, never a real tree: the finished `cherishade` is one.
- **blankespeare** · scared · `shrink` · #d9d24f #fdfaf0. "O mighty king, I ..." A pear of thick yellow-green felt (`lathe`, `flock`, id `body`), so round that the arms reach only half way. An enormous white paper ruff (`collar`, kind `ruff`) like a cake plate below the face. One arm raised like a king, mouth `open`, eyes `wide` that stare straight on. The other hand hides an empty sheet behind its back. Socks, light. Small: a head on a plate on a pear. No beard, no portrait of a poet.
- **flopera** · gloomy · `confetti` · #b3263a #f3c14e. The best show ever. The torn-down curtain as an evening gown: one wide bell of red cloth (`skirt`, `folds` 10, `hem` gold), the brass rail with its last three rings crooked over the shoulders. Face above it (id `body`, 0.5 wide), eyes `dreamy` with heavy lashes, mouth `laugh`, one hand on the heart. The fallen plywood `moon` as a tiara. Below the hem two odd socks and one striped cat's tail. Small: red bell, crooked rail, moon.

#### The two wooden spoons stay
- **potatatam** · jumpy · `notes` · #9fb0bf #d98c45. Hears a beat in everything. An upside-down saucepan (`lathe`, `metal`, id `body`) with a copper bottom on top, on two short legs; the long handle sticks out behind like a tail. A `lid` lies on it and jumps (`["hopper", 0.6]`). `grin` as wide as the pot, both arms up with a spoon in each hand, a `dent` like a spoon in the forehead. Small: a pot, two spoons in the air. Keep the steel light and bluish, with a dark rim.
- **tantadrum** · jumpy · `puff` · #e23d3d #35b5a8. A present from an aunt who drove home. A huge marching drum on its side, so that the white drumskin looks at us and IS the face (`slab` `circle`, 1.1 wide, `matte`, id `body`), behind it the glossy red drum with cream rims. Eyes `wide`, mouth `teeth` from rim to rim. A gigantic teal `bow` on top like a propeller, a plain red heart on a string beside one eye (not over it), spoons behind the ears, two small feet. Small: round white face and big bow.
- **rumpustra** · silly · `dance` · #e0a93a #7d4fb0. Marches as fast as the smallest feet. Three round drums, brass, violet, red, each a little smaller, one behind the other like a caterpillar, turned so that all three are seen (`yaw` about -32). The first has the face (id `body`): cheeks puffed (`ball`), eyes `smiling`, mouth `whistle`. Over it two saucepan lids like wings that clap (`["flap", 14, 1.4]`), two spoons as feelers. Six short legs in slippers that do not match, one is grey, checked and much too big. Small: three circles, small feet, two lids. Only the first pair of legs moves; the other four get `"bone": "root"`.

#### The small red pawn stays, and never listens
- **rerollo** · grumpy · `backflip` · #f3e3c3 #d93a3a. "That did not count!" One wooden die with soft edges (`ball`, `"sq": 5`, `wood`, id `body`, 0.85 wide) that balances on one corner (`rot` about [20, -14, 28]). The dots are plain (paint `icons`, `circle`, a darker shade), the ones where the face sits are left out. Eyes `stern`, mouth `open`, one arm up with one finger. On top a grey ball of dust (`fluff`) like a wig, on it a red pawn (`lathe` and `ball`). Small: a tilted cube with a red dot on top. The finished `blockle` is a cube too: tilt this one more. The die of a family game: never two of them, no chips, no money.
- **paragraffe** · grumpy · `grow` · #f0c96a #3f8f7f. Has read the rules, and reads on. Small round golden body (`flock`, four thick legs) with green squares of a game board instead of spots (paint `checks`). The neck is one accordion-folded sheet (six `slab`s in a zigzag), cream with grey `lines`. On top the stern head (id `body`, 0.42 wide or more), `glasses` on the tip of the nose, eyes that look down. Horns = one green and one red pawn. Small: a zigzag neck. At most 2 high. It must not look like the rubber giraffe that babies chew.
- **boardquake** · grumpy · `split` · #2f8f83 #e2503f. "That must have been a bus." A thick game board, half folded: two square halves (`slab` `cushion`) that meet at the back like a mouth with a hinge, big teal and red squares inside (paint `checks`, `"nu": 4, "nv": 4`), standing on one edge. Four fat pawns along the front are its teeth, so `"mouth": false`. Two eyes on the front rim of the upper half (id `body`, `depth` 0.3 to give them room) that look hard to the side. The red pawn jumps off. Small: an open mouth of squares.

#### The yellow rubber gloves stay
- **mopolka** · silly · `bubbles` · #ffd23f #7cc8ea. Every boring job lasts exactly three songs. Thick cream strands (`skirt`, `folds` 10, `flare` 2, `flock`) are a ball gown in full swing, wider on one side. Out of it rises a short wooden handle (`lathe`, id `body`, 0.36 wide, so that the face fits) with a blissful face: eyes `asleep`, mouth `smile`. Long yellow gloves (`arm` with `handC` and `cuff`) held round a partner who is not there. A crown of sky-blue foam (`fluff`). Small: wide gown, yellow arms in an empty hug. No bucket, no water: that is the enchanted broom of a film.
- **discolander** · silly · `stars` · #b9c3cf #ffb36b. Lets the spaghetti wait. An upside-down colander as a proud dome (`lathe`, `metal`, id `body`); 8 to 10 big stars of light (thin `slab` `star`s, `glow`, peach, sunk into the skin). Its two handles are the ears. Eyes `sleepy`, one of two `brows` up, mouth `kiss`: very cool. One noodle hangs over a brow, not over the eye. One yellow glove points at the ceiling, the other one at the floor. Small: dome with stars, one arm up.
- **tiptoegether** · sleepy · `hearts` · #34407f #f7b6c6. The very last slow song. Two mirror balls: a big midnight-blue one (id `body`, 0.9 wide) and a small pink one that stands on the big one's plum slippers. Large soft squares (paint `checks`, two close shades), `gloss`. They hug with four yellow gloves, cheek to cheek, both faces turned to us. The big one: eyes `asleep`; the small one (`faces`): `"wink": 1`. Exactly two faces. Small: a big and a small circle, one hug.

#### The pink towel stays
- **hairoke** · shy · `spin` · #b5743f #f48fb1. A concert for the mirror. An upright hairbrush of polished wood: the face sits on its oval back (`slab` `egg`, id `body`), the handle is its body, two legs, one knee bent. A pink towel is tied round its head and falls to the floor like long hair (`sheet`, `cloth`). Eyes `asleep`, mouth `open`, one dab of toothpaste on each cheek, a toothbrush as microphone below the chin, never in front of the mouth. Small: long pink hair, one knee. The trick turns it round: the bristles are on the back, eight fat rows and not eighty hairs.
- **fantenor** · silly · `notes` · #5fc7c9 #ffe27a. One word of the song for everybody. A table fan that stands like an opera singer. The cage (four `ring`s, `r` 0.03 or more) is one enormous mouth in which three lemon-yellow blades turn (`["spin", 0, 0.4]`), `"mouth": false`. Two closed eyes (`asleep`) sit on a thick enamel bar on top of the rim (id `body`). One hand on the heart, one stretched out with the toothbrush, the towel streams out behind (`sheet`, `wave`). Small: round cage, open arm, towel in the wind.
- **microphoenix** · jumpy · `fireworks` · #ff7a2e #dfe4ea. "This is really my last song." A big round old microphone of chrome (`ball`, `metal`, paint `grid`, id `body`, 0.8 wide) is head and chest. Wings and tail are thick curling flames (kit `flame`, orange to gold), a small golden `beak`, `"wink": 1`, one wing held out to you, a bow tie that came undone, the towel round the neck, felt slippers. Small: silver ball between flames. Not a fighting fire bird: round, soft, in slippers.

#### Three that stand alone
- **tiglitter** · scared · `snowfall` · #f58a2c #ffe28a. Half a tiger. A soft drop-shaped sponge (`lathe` like a drop, `rubber`, id `body`): the left half orange with THREE bold stripes and one round ear, the right half a pale smear without an ear (paint `splat` in cream over that half). Eyes `wide`, mouth `gap`. It hugs a wet flannel and sits in a small orange `puddle`. The glitter is one surface (paint `speckle`, gold), no single grains. Small: a drop, half orange, half pale. Not a tiger on two legs: no scarf, no tail.
- **carouselle** · gloomy · `rainbow` · #fbeed3 #2b9c98. A day off, and no sea. The guardian, the largest of the fair. A carved cream horse (`gloss`): barrel (id `torso`), arched neck, head turned to us with the face on its broad front (id `body`, 0.55 wide), eyes `dreamy`. Teal and gold saddle, violet mane of five or six heavy curls (`mane`, kind `lock`, or fat `tube`s), four legs in a gallop. The twisted golden pole goes right through her and carries a small round striped roof with a scalloped edge and five fat bulbs. A little suitcase behind the saddle, sunglasses on the forehead, one hoof in a flip-flop. Small: a horse with a roof. Wooden and heavy: not a pastel toy pony, no picture on her flank.
- **encora** · curious · `confetti` · #ffcf4a #7d3fb5. "Again!" The legendary. Nine felt hands (`slab` `mitten`, coral, teal, yellow, pink) on green stems like tulips, in three groups of three with `["sway", 9, 0.8, 0]`, `0.33` and `0.66` as last number: a wave of applause runs through them. In front a small golden ball that glows softly (id `body`, `ember`, 0.6 wide), wrapped up to the nose in violet velvet with a golden `fringe` (`n` 10). Only one bright eye (`"eyes": 1`, `x` to the side) and half a smile (`mouthX`) peek out. The whole thing bends forward in a bow (`pose` `root`). Small: a bouquet of hands and one eye.

#### Long Light: smoke, marshmallow, dusk
- **puffollow** · jumpy · `sneeze` · #b7a7b8 #ff8b3d. You move. It moves. One thick comma of smoke (`tube`, `r` from 0.34 at the head to 0.06 at the tail, `matte`, `lump`, id `body`), bumpy, the tail ember-orange. Two puffs hang like floppy ears, eyes `puppy`, mouth `smile`, a toasted marshmallow on a `twig` behind one ear. Leans far over to one side. Small: a comma with ears. Warm mauve, never silver-blue: that would be the Mist itself.
- **smellover** · grumpy · `bubbles` · #4b7f5c #ffb35a. Sleeps between the clean shirts. A forest-green pullover that stands by itself (`lathe` for the trunk, thick `knit` `tube`s as sleeves on its hips, id `torso`), an orange patch on one elbow. Out of the collar comes the same smoke with the same ears and twig, with a deeply offended face (id `body`). A big wooden `peg` on its nose: between the eyes, above the mouth, in front of neither. Small: jumper with its hands on its hips.
- **lamppostpone** · sleepy · `glow` · #34406b #ffe084. "I am not on yet." A stocky street lamp of dark blue iron: the head is an oversized glass box with four sides (`lathe`, `"sec": 4`, `ember`, id `body`, 0.7 wide) and a small roof, the short thick post bends forward. Two big hands lie on the glass, light between the fingers, ONE sleepy eye peeks through (`"eyes": 1`). One big rubber boot, a red skipping `rope` round its middle. Small: a lamp that hides its light. A street lamp, never a hopping desk lamp; compare with `lampkin` and `lampadour`.
- **solstilts** · jumpy · `juggle` · #ffab2e #2fa8a5. "Bed? But it is still light!" A round sun (id `body`, 0.65 wide or more) with short, soft, messy rays like a fringe (12 `drop`s of different lengths), high up on two long stilts with turquoise and cream stripes, one lifted like a wading bird. One eye wide open, one half shut (two different eyes, see above), mouth `smirk`. Two tiny slippers. At most 2 high, or the eyes get tiny. Small: a circle on two striped lines. Not a sun with the face of a real baby.

## Easy to get wrong
- **A ball with things on it.** If the Mist picture says that, begin again with the body. Take a third of the parts away before you add one.
- **Arms, gloves, peg and microphones in front of the face**, above all in `happy` and in the sticker: smaller `cheer`, or `"portrait": { "clip": "idle", "at": 0 }`. What flies far out is cut off in the sticker.
- **At most two real faces.** Three are over the limit of 12,000 triangles. Eye `size` divided by the whole height must stay above 0.055.
- What a hand holds goes into `holds` of that `arm` (the hand is at `[0, len, 0]`), or it stays in the air while the arm waves.
- Confetti, bubbles, stars and flying glitter come from the app. The trick here is only a movement (`packages/creature-factory/src/rig/tricks.ts`).
- Create only new files here. Finished recipes with mistakes belong to T-019. Two builds at the same time on one computer overwrite each other's `build/assets/index.json`.

## Done when
- [ ] The verify command ends without an error, and no warning is left that you cannot explain in *Where it stands*
- [ ] Every creature passed the five looks of step 4, and every family its sheet with neighbours
- [ ] No outline is called the same as another one, and nobody can name a character from elsewhere
- [ ] All files are tidy, have a `memory`, and are pushed

## Where it stands
- **The pink towel stays (hairoke, fantenor, microphoenix): finished.** What stays in all three: a towel in #f48fb1 with two cream stripes, one of them broad, at the end; hairoke and fantenor share the periwinkle toothbrush (it has to show on brown and on turquoise). Decisions: hairoke wears the bristles as fifteen thick pegs, because eight rows closed to a ridge from the side, and they are so long that they show from the front; fantenor's rim swells outwards only, so that the mouth stays a perfect circle, and it has no kit brows, because a silly creature shows "grumpy" in the Mist and two pairs of brows would meet there; microphoenix hangs only one end of the towel in front, two ends looked like the sleeves of a cardigan.
