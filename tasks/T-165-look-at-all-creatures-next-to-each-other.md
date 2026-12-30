---
id: T-165
title: Look at all 368 Brumigos next to each other and repair twins, likenesses and empty faces
phase: 3
tier: opus
size: M
area: art
status: taken
since: 2026-12-30 02:07
by: 2026-12-30-a
needs: [T-090, T-091, T-092]
files: [tools/contact-sheet.ts, tools/test/contact-sheet.test.ts, packages/content/looks/creatures/*, packages/content/looks/briefs/*, packages/creature-factory/README.md, docs/research/01-references-and-ip.md]
verify: npm run content:check && npx vitest run --project creature-factory && npx vitest run --project content
parts: []
---

## Goal
Many artists drew the Brumigos, each of them one globe, and nobody has ever seen all of them on one table. Only there one sees that two are twins, that a face is empty, or that somebody looks like a figure that belongs to another company. The last one can cost us the game: after the store pages are open, a likeness is expensive.

## Read first
- `packages/content/looks/README.md` (how a recipe is written), `packages/creature-factory/README.md` (how to look at it)
- `docs/research/01-references-and-ip.md`: what is close to others, and why we stay away
- `packages/content/looks/briefs/<globe>.json`: what the picture was meant to be

## What is there already
- Portraits of all creatures: `build/assets/creatures/<id>.webp`, transparent, 512 points, made by `npm run assets:creatures`. The finished stickers of one globe: `npm run preview -w @game/creature-factory -- --globe cozy-hollow`
- On 24 December 222 recipes were looked at a second time. Of 82 things drawn twice that day the branch keeps the newer version. The older one is still there: `git show d9d68a7:packages/content/looks/creatures/<id>.json`
- Loafenstein, Holedini, Wishember, Grumpresso, Grandear and Poolligator were checked for likeness on 30 December and are our own. So are the two faces of Bravigate and the one eye of Kindspector. Winkatato got a sea-green blanket, because yellow, one eye and blue belong to somebody else. Vocabulorry, Gimmestar, Mushrumour, Promaybe, Grandoze, Sipphony and Lullawolf were looked at large, next to each other, and are our own; whoever sees them without names decides (last line of *Done when*)

## Steps
1. **`tools/contact-sheet.ts` is there** (30 December): `npx tsx tools/contact-sheet.ts OUT.png [--globe ID | --ids a,b,c] [--size 60] [--columns 23] [--ground own | '#rrggbb'] [--outline] [--nameless]` puts portraits with their ids into one picture, in
   the order of the album. It takes five seconds for all of them.
2. **Four sheets of all of them**, in the order of the album, 100 points each. Look at each sheet for likeness and twins **before** you read the names. Then the 60-point sheet: what is it? Whoever cannot be told apart from the neighbour at this size is too weak.
3. **Likeness to known figures of any brand**: cartoon, toy, fast food, game, cereal, children's book. When in doubt, change it: colour first, then one shape. These were noticed already:

   | Who | What to look at |
   |---|---|
   | Halfalion | **done on 30 December**: it had a yellow face, a red mane and a red nose, like the clown of a fast-food chain. Mane and scales are raspberry now, the nose is teal. It honours the lion dance: keep that respectful |
   | Vocabulorry | blue vehicle with a face in front, big round eyes, a grille with teeth |
   | Grandoze | blue dog with light eyebrows |
   | Cardbeep, Robstacle | boxes of cardboard as robots |
   | Promaybe | round bird with angry eyebrows |
   | Gimmestar | orange-pink star with a face |
   | Mushrumour, Cherishade | toadstool with dots and a face on the stalk |
   | Grandear | elephant of a circus: never a hat, never flying |
   | Tock | a dog with a clock in its body stands in a known book: ours is a clock and stays one |
   | Lullawolf | big sad cartoon wolves |
   | Goosebye, Byelong | the goose of a well-known game |
   | Sipphony | a straw, never a jug with a face |
   | Sorrito, Kneezer, Oopsorbet, Dunevan | no animal wrapped in a burrito, no toy bag of peas, never a cone with a face, no real van |
   | Loafenstein, Grumpresso, Castlump | no bolts, seams or green skin; no moustache with a raised finger; no mouth as a gate |
4. **Twins.** Pairs that must be told apart at 60 points: Grandear and Clamute · Cablamari, Lostopus and Drawlrus · Tiptoad, Tiptoegether and Tallmost · Floppool and Wheezebra · Woolcano and Toastuvius · Poolligator and Packodile · Insomnibat and Alphacrobat · Tentrum and Tantadrum · Refillippa and Samovarm · Dramatree, Flopera and Encora · Puffollow and Smellover. Members of one family may look alike, that is what they are for. Names that begin alike should at least look very different: Sitabit and Sitadel, Halfalion and Halloon, Splajesty and Splatrick. The checker does not warn about them.
5. **Faces and tone.** An empty or frightening face; Lollipost must clearly say no and still be kind; Splatrick is a creature and never a device; Nosewhere never makes the hand sign of the stolen nose; Rememberet and the third quest of its festival speak about somebody who has died: quiet, not sad.
6. **On their own ground.** Contact sheet with the ground colour of the globe (`packages/content/src/realms/<id>.ts`). Known to be weak: the blue lagoon of Puddle Harbor with its orange (contrast 1.4), the path of Snowdrift Lane (1.75), the red Flopera on raspberry in the festival.
7. Everything you repair: brief and recipe together, then `preview`, then the sheet again. A page in the journal lists what was changed and what was looked at and kept, with the reason. That list is what we show if somebody ever asks.

## Easy to get wrong
- Never write the names of other games, shows, toys or shops into code, content, briefs or commits (house rule 8). Describe the shape. Only the research page names them
- A picture that you made yourself looks right to you. The sheet should be seen by somebody who drew none of them
- A recipe that changes gets a new key and its model is built again: `npm run assets:creatures`

## Done when
- [ ] The four sheets and the 60-point sheet of the finished state were looked at, all 368 are on them
- [ ] Every row of steps 3 and 4 has a change or a reason in the journal
- [ ] A second agent, who sees only the pictures without names, was asked "who does this remind you of?" and named no figure of a brand
- [ ] The verify command is green

## Where it stands
Begun on 30 December by [2026-12-30 a](../docs/journal/2026-12-30-a.md).

- **Steps 1 to 4: done for all 368.** They were looked at in nine sheets of 192 points and in one of 60. Changed: Halfalion, Yawnder. Every other row of step 3 was looked at large and is our own. All pairs of step 4 are told apart at 60 points without their names, also the last five models
  (ladderador, branchive, discolander, tiptoegether, tock).
- **Step 6: looked at in the encounter itself, and no colour has to change.** On the flat colour of their own globe (`npx tsx tools/contact-sheet.ts own.png --ground own --size 60 --columns 23`) Fridgerald, Drawlrus, Boalero, Shadoggy, Shineanigan, Elephands and Squelchior seem to drown. In the
  scene everybody stands in a warm clearing with a shadow, and the two shadow puppets have a light edge: all of them stand out at first sight, on the smallest phone too.
- **Step 5: done.** All 368 faces were looked at in sheets of 230 points, and thirty of them large. Twelve were changed (the list is in the journal, [2026-12-30 a](../docs/journal/2026-12-30-a.md), "Faces"). Six of them had a mouth like an ink blot, because the reference said "1 = normal" for `line`, where
  0.14 is normal. The reference is right now, and the checker refuses such numbers (`packages/creature-factory/src/check/names.ts`).
- **Step 7: the list stands in the journal** under "Faces" and "Likeness".
- **Now:** the 95 of the list below are redrawn, globe by globe. After that somebody new looks at all of them once more without names.

### The list of the second pair of eyes
Three people who had never seen a Brumigo looked at the sheets without names on 30 December: one for likeness, one for tone, one for "what is it?". They misread 95 of our own. Whoever redraws one ticks it here and says in a few words
what is different now. **MUST** comes first; for all others the line names the effect, and a better idea that keeps the joke is welcome. (22 more are being drawn in T-090 to T-092: what was said about them stands there, under *Seen from outside*.)

**The festivals**
- [x] zippato (done: a yellow high-top shoe from the front: the round toe cap is the whole face, behind it three red laces, the tongue and a big red bow; sole in cream and sea green instead of navy): **MUST.** Everybody sees a bare bottom. A shoe from the front: one round toe cap with the whole face on it, the tongue of the shoe up behind it, the bow on top. No two halves, no crease.
- [x] bravigate (done: two wings of pointed pickets in yellow, red and blue with hinges between green posts; the tall yellow one holds hands with the small red one, paper flags beside the bell, no tear): **MUST.** Everybody sees gravestones. A gate of a school: two wings of pointed pickets in yellow, red and blue with hinges, holding hands where the latch is, a paper garland below the bell. No slab with a round top, no tear.
- [x] costumato (done: no pins and no needle: big buttons, a measuring tape, clothes pegs on the felt leaves, an open laugh): **MUST.** No pins near a face. A tomato in a costume that was sewn at home: big buttons, a measuring tape as a scarf, felt leaves, clothes pegs. It smiles.
- [x] moondesto (done: a pale yellow moon with craters that holds a small blue roof in front of its tummy; the chimney stands beside the whole face and hides one cheek): **MUST.** Everybody sees a bottom with a chimney in it. A pale yellow moon with craters (not the colour of skin), its face whole and in the middle; it is too modest to shine and peeps out from behind a small roof with the chimney beside it.
- [x] wettermelon (done: laughs under a leaf that it holds up like an umbrella; flat cheeks, knot and drops at the side): No leaf in front of the body, no two balls: a melon that laughs under its leaf as an umbrella; flat cheeks.
- [x] allofuss (done: one bright turquoise frame with three laughing faces, all eyes open, and a small empty coral frame beside it; no gold): All eyes open, everybody laughs and squeezes into one frame in a bright colour. No golden ovals, they look like pictures of the dead.
- [x] boxtimist (done: red gift tape with white flowers, an open laughing mouth, a painted sun, rocket windows and painted flames; Cartonaut wears the same tape now): **MUST.** A brown parcel with a wide smile and light blue tape belongs to a shop. Red and white string or tape with flowers, an open laughing mouth, windows and a sun painted on by children.
- [x] bravelly (done: lime jelly, the strawberry high where the heart is, legs apart, both fists up): The strawberry sits high up where the heart is, the legs stand apart, the body in lemon or green.
- [x] tomanorak (done: wooden toggles, a bright red face with the leaves as a fringe, the red sheet looks out below the hem, a striped paper lantern; the trick is called "Coat Off, Ta-Da!"): The anorak is closed with toggles; a bright tomato with a leaf as a fringe looks out of the hood. No laced chest.
- [x] crumplet (done: writing paper with blue lines, two corners of the sheet as ears, eyes in the usual size, a pink heart on the forehead): Unfinished: eyes in the proportion of all others, clear ears, one sees at once what it is made of.
- [x] wobbolt (done: a brass screw with a wide slotted head, a thread down to its tip and a loose nut; a slice of toast sticks in the slot, no band over the eyes): Say at once what it is. No mask, no blades, nothing that is not joined.
- [x] shelterella (done: all drops at the hem are blue and shaped like drops): All drops blue.

**Crumb Kingdom**
- [x] falsalarma: **MUST.** Not a white round cat with an ornament at one ear. A smoke alarm that cries over every slice of toast: grey or mint plastic with slits, a red lamp on the forehead, no cat's ears, no flower. The kitchen towels that fan air stay. **Now:** a mint green smoke alarm: slits all around the rim, a red lamp on the forehead, no ears and no flower; the tea towels stay. Its younger self Insomnibat has the same plastic.
- [x] ketchuproar: **MUST.** It looks like blood. Ketchup and roar: a laughing lion whose mane is made of golden chips, the body a bottle or sachet with a white label and a green cap; one flat splash with a chip in it, no drops in the air, no spikes. **Now:** a laughing lion: a red sachet with a round cream label as its face, a mane of golden chips, a green tomato leaf as a crown; one small flat splash with a chip in it, nothing flies.
- [x] beaterix: **MUST.** Two dark brown heads on metal hoops. Light dough (vanilla and strawberry), at first sight the two beaters of one mixer, on one body. **Now:** a turquoise mixer, in its two steel beaters one lump of vanilla dough and one of strawberry; the wires go around the heads and join above them. The Spanish text says dough.
- [x] scoopberg: No grey patch at the eye and no crumbs at the mouth, it looks beaten. The sauce runs over the top, a biscuit or a cherry sits there. **Now:** a clean face, a round tub in ice blue; chocolate sauce and a cherry on top, four spoons as a crown and the fifth, full of chocolate, in its own hand.
- [x] kneezer: A cool bag of frozen peas for a bruised knee: smooth, tied at the top, peas printed on it, both eyes at one height, clean ice crystals. No warts, no white spots like mould. **Now:** a plump smooth bag that sits: a pod with three peas printed on the belly, tied with a rubber band, clean ice crystals, the plaster on its own knee.
- [x] bananope: The round blue sticker belongs to a brand: make it a green star, lower down. **Now:** a green star, lower down between the freckles.
- [x] scorchibald: Only the rim and one corner are toasted dark, the arms have the colour of bread, no smoke from the head. It is proud of its crust, with a checked scarf. **Now:** golden bread, only rim and upper corners are dark with three scraped lines in one of them; arms like bread, a checked scarf, a proud smile, no smoke.
- [x] nothinoodle: The fork is a hairpin with noodles wound around it, or lies in its hand: never rammed into the head. The mouth can be seen. **Now:** the fork is in its hand and holds the green leaf far away; a noodle curls on top, the straight mouth is free.
- [x] insomnibat: It hangs by its feet, but its face stands upright for us, because upside down everybody takes it for a mistake. The wings join the body. **Now:** the face stands upright, the toes hold the edge of the ceiling; mint green with a lamp on the forehead, ears and wings in night blue that join the body.
- [x] wishember: A candle on a birthday: a small friendly flame, a calm smile, both hands around a secret wish; no wax over the face, no hand on an aching forehead. **Now:** a candle on its own small cake: small flame, calm smile, both arms around a shining star, no wax and no smoke.
- [x] drippopotamus: Not the colour of raw meat: mint, lilac or water blue; one sees at once what it lies in. **Now:** lilac with mint feet that melt into a mint puddle, the head lies flat, a closed blissful mouth instead of the gaping one.
- [x] oopsorbet: It says oops and giggles, it does not die: two colours of fruit ice, arms in another colour than the drops. **Now:** orange above, light blue below; slides down its stick, holds on with orange arms above its head and giggles, only the blue ice drips.

**Snowdrift Lane**
- [x] spoonpillo: Not a white plastic spoon with a worried look. A big old spoon of warm metal or wood, sleepy and content, with a larger pillow. **Now:** a hollow wooden cooking spoon with its handle up and a striped nightcap on it, sleepy and content, in front of a pillow larger than itself.
- [x] samovarm: No golden butler with a moustache and a towel: blue and white or red enamel with painted flowers, steam where the moustache was. **Now:** red enamel with painted white flowers, steam from the blue teapot, the tea towel as an apron, a cup in each hand; no gold, no moustache.
- [x] frousers: Dungarees: the face sits high up on the bib, far from the zip; frozen stiff, icicles at the hems and no claws; both hands wave in mittens. **Now:** dungarees with the face high on the bib and no zip; white with frost at the hems, feet in lumps of ice, both red mittens wave, icicles hang from the sleeves only.
- [x] bootquet: A rubber boot in yellow or red as a vase full of flowers, the face on the leg of the boot. No brown at all. **Now:** a yellow boot with a red toe cap as a vase, the face on its leg, fresh flowers, one of them has fainted from the smell; no brown.
- [x] toesicle: An ice lolly in the shape of a foot: two colours of fruit ice, the stick is seen, one bite is missing. Never the colour of skin or of frozen skin. **Now:** kiwi and lemon ice, a bite is missing, two wooden sticks are its legs and wear slippers; no blue, no skin.
- [x] angeloops: A snow child that has just got up out of its own print: rosy cheeks, wide awake, bright cap and mittens. No halo, no closed eyes. **Now:** a wide-awake snow child with coral cap, mittens and boots in front of the slab with its own print; one mitten print has spoilt it.
- [x] mistacle: Both eyes are seen, one of them through the misted glass where somebody has wiped a heart. **Now:** both eyes are seen, one of them through a heart wiped into the fogged lens; red nose on the bridge, smile and scarf below it.
- [x] zipsqueak: The face warm (cream or rosy) with red cheeks, the flake small; the suit stays teal. A blue face is a frozen child. **Now:** a warm rosy face with red cheeks, a tiny flake on the nose; a pointed hood with a bobble and no fur, the mittens are on the hands.
- [x] windoodle: Nothing runs from its mouth. What a finger has drawn is a sun or a cat. Awake. **Now:** no drip, round awake eyes, the cat with five legs is half as large again, one hand waves.
- [x] splatrick: Twin of Snowvenir. Orange or green arms and legs, and one sees the trick it is doing. **Now:** orange arms and legs, one mitten holds up the next snowball, the other points at somebody else, a pile of snowballs at its foot; the grey patch is gone and its text says what it does.
- [x] snowvenir: The legs hang over the rim, one left and one right, never as a knot in the middle. **Now:** orange like Splatrick, one leg hangs over the rim on the left and one on the right, the hands lie on the rim; the grey patch is gone.
- [x] radiabuela: First of all a radiator: ribs, tap, feet, the face on the ribs; the crocheted shawl over it. **Now:** a radiator with five ribs, connecting pipes, tap and slippers, the face on the ribs, a crocheted teal shawl around the shoulders.

**Puddle Harbor**
- [x] castlump: **MUST** (with Moatilda). Too close to a known pair of living sand castles. The sand still has the shape of the bucket: round ribs, a star printed on top, a small flag, the red handle still on it; rosy sand full of bits of shell; nothing stuck in the head, no lump falling off. **Now:** it wears the blue bucket upside down as a helmet, the handle under its chin, a red flag in its hand; the potato in its text is a bucket now.
- [x] moatilda: **MUST.** The lady of the castle: round like a cake with blue roofs of mussel shells, small windows, a drawbridge; the moat is her swinging blue skirt with a paper boat; arms of water or of seaweed ribbon, never of sand; proud and friendly, no angry brows in a wall. **Now:** a lady: a round tower with three roofs of mussel shell, a skirt of water with foam, paper boat and drawbridge, arms of water, a proud smile.
- [x] clamute: Not a blue shell with pink inside and a pearl. Another shell (amber, green, violet), its pearl is a bell without a clapper, the eyes sit on the rim and do not float. **Now:** amber scallop, lilac inside, a bell without a clapper hangs where the uvula is, the eyes are bumps of the rim, the bubble is solid and shows three dots.
- [x] chorustacean: Not a red singing crab: violet or sea green, the shell a gong of brass. **Now:** sea green, a brass gong in a wooden frame on its back, a mallet in the claw, the choir of four coral shells on the beam.
- [x] muchlonger: Nothing like bowels: a wind sock or hose in clear stripes of yellow, white and blue, a clean ring at the end, awake eyes. **Now:** yellow, white and blue in three tidy loops, a clean blue ring, no tongue, big awake eyes; the snail overtakes beside it.
- [x] armaduck: No pipe. A ring for soap bubbles or a spyglass. **Now:** the dark bath plug is gone, it holds a brass spyglass away from its beak.
- [x] spadoodle: The face is free: arms down, eyes with their white, the handle in a second colour. **Now:** fists on its hips, eyes with their white, the handle is yellow on both spades.
- [x] stayfish: It stays because it is so comfortable: it leans on its stone, face twice as large and happy, sunny orange with light spots. **Now:** sits upright and leans on its stone, light spots, a face twice as large that grins; the stone has a little front door, its text says so.
- [x] foghankie: **MUST.** Not a covered person of whom one sees only the eyes. A handkerchief with four knotted corners as a cap, the whole face free, the horn in the hand beside the mouth, blue and white. **Now:** a plump bean of blue cotton, a checked handkerchief with four knots as a cap, the whole face free, the horn in its hand beside the mouth.
- [x] tidelia: So pale that it disappears. Strong colours from sea green to coral, a clear face. **Now:** solid and strong: coral, gold and sea green, a crest of foam above large violet eyes, a striped shell.
- [x] sandalune: The moon in a sandal: the moon pale yellow, the sandal bright red or blue with a buckle, a larger face. **Now:** a pale yellow crescent moon sits in a bright red sandal with a golden buckle, the face on the thick part of the moon.
- [x] paragusto: Parasol and gust: one joke only, and one sees a sunshade that the wind has turned inside out. **Now:** an umbrella turned inside out in violet and yellow panels on its pole and curved handle; legs, socks, tail and struts are gone, a real sparrow stands in the puddle.

**Backyard Wilds**
- [x] earlyberry: **MUST.** In a dark round face the short thick orange-red beak reads as lips, and that is an old insulting picture of black people. A long, slim, pointed, clearly yellow beak without any red, a thin yellow ring around each eye, night blue instead of black, the wings well visible. **Now:** night blue instead of black, a long slim pointed yellow beak without any red, a yellow ring around each eye, a wing with feathers; the green star of an eaten strawberry lies on its head like a beret.
- [x] mudumpling: Nobody may think of a toilet: no brown, no shine, no drips, no sausages. A cake that children made of clay: ochre and grey, dull, with pebbles, blades of grass and a daisy pressed into it, in a red cake tin. **Now:** a cake of ochre clay in a red fluted tin, icing of grey clay with pebbles, a daisy and blades of grass as candles, a dull surface; the spoon with a helping stays.
- [x] mudame: The same: no coils, no brown. A lady at the spa: a pale green mask of clay on her face, slices of cucumber pushed up to the forehead, a rose towel as a turban, in her blue pot with bubbles. **Now:** she takes a bath in her blue pot full of foam: pale green clay on her face, cucumber on the forehead, a rose towel with stripes and the daisy as a turban; the menu now offers a mud mask.
- [x] pitooey: Cherry red or leaf green, not the colour of a body; one cheek full, never two equal balls; the stone flies away. **Now:** a red cherry that takes aim with one eye closed, one cheek full, the stone flies away; green leaf, stem and feet. The text says one cheek.
- [x] escargogo: Not the colour of skin: lemon or moss green with a racing stripe; the shell sits on its back. **Now:** lemon green, the spiral shell high on its back, a red headband, a red racing stripe and a chequered flag; no front legs.
- [x] strawbelly: Real berries that one can see and juice in berry violet, no red splash around the mouth. **Now:** a clean smile, violet berry juice only on a white bib, a big bitten strawberry in the hand that wants to hide it, a gingham cloth; the text speaks of the bib.
- [x] mossquire: One must see who the creature is: a light face under the acorn, one mount only (the snail), a lance of grass. **Now:** a light face under an acorn helmet, he sits on the orange shell of his snail, a lance of grass, the dandelion under its jar on the tail; walnut, stone, saddle and leaf cape are gone.
- [x] compozart: No dark face under white curls, no slits for eyes. Light fresh green or warm yellow, big open eyes, the curls are peel of potatoes and apples in yellow and red. **Now:** a yellow potato with big open eyes and a wig of red and yellow peel rises from a green bin; beside it a small cabbage with its own face sings the solo.
- [x] tentrum: Tent and tantrum: the outline of a small ridge tent at first sight, two flaps, ropes with pegs, a zip as a mouth that one can read. Not low like a crab. **Now:** a tall red ridge tent with two open flaps and crossed poles, ropes as arms that shake their pegs, the zip is a big frown of steel teeth; bag and slipper stay.

**Echo Attic**
- [x] waithare: **MUST.** Rings on its flank look like a target. A red heart or a flower is painted there, no spider; it looks out for somebody, hopeful and not afraid. **Now:** a red heart painted on the thigh, no rings, spider or scarf; one paw shades its open eyes, the other holds out its own red cord; it has waited so long that the wood has sprouted two green leaves.
- [x] pufftridge: The two pink balls read as a bottom: cheeks smaller, higher, apart, in the colour of the cartridge. **Now:** two small violet cheeks with a rosy glow, high up at the edges and far apart, no pink; a tiny pursed mouth directly on the plastic.
- [x] mixtapir: A real tapir: dark in front, light saddle, short trunk, in plum or teal with cream. No brown bear with a player in its belly. The tape shines violet or gold and is worn as a scarf, it never hangs out of nose or mouth. **Now:** a plum tapir with a cream middle and a short trunk; the cassette lies over its back as a saddlebag, the golden tape is a scarf with a curl; open eyes. Recordito's curl of tape is golden, too, and so is the tape in the text.
- [x] packodile: What hangs out is a flat empty sleeve with buttons, no leg. A suitcase first: cognac leather with corners and stickers, so that it is no twin of Boardquake (globe Hullabaloo Fair). **Now:** a cognac suitcase with brass corners, sea-green lining and three travel stickers; a flat striped sleeve with cuff and two buttons hangs over the edge; the eyes are more open.
- [x] satchling: What looks out of its zip is a pencil, a ruler or an apple, no roll in the colour of skin. **Now:** the mouth is a closed, wavy zip; a whole sky-blue teddy looks out at the top under one high handle (its text speaks of teddies, so no pencil).
- [x] housewarble: A gable roof with a chimney, no cone (with laughing slits as eyes it can be taken for an insult); open eyes. **Now:** a gable roof with a brick chimney that wears the party hat, the bulb hangs under the gable, two round windows with open eyes, the tongue is a red carpet.
- [x] anecdodo: Eyes with light in them like everybody else's; the ring becomes a pocket watch or spectacles. **Now:** two open, sparkling eyes behind round golden glasses, light lids, a brighter blue; a big pocket watch hangs from its wing on the red dog lead.
- [x] onoffrey: A clear wink with a curved line instead of a hanging lid; the knob in the middle yellow and marked like a switch. **Now:** one round eye and one clear curved wink, a yellow lever in a cream frame with a sun above and a moon below, an open mouth, the fingerprint small and low.
- [x] modemoiselle: She stands upright and elegant; the spiral cable is her curls; a small light blinks. One must see a telephone modem or at least a machine with a voice. **Now:** she stands upright in green dancing shoes, one violet telephone cable is her head of curls with the plug at its end, a necklace of five lamps of which one blinks, loudspeaker slots, and the striped paper with the cat's ears runs out of her front.
- [x] toldyousocket: Sockets must not invite small fingers: each one wears the plastic cover for children, in the shape of a flower. So the picture itself teaches it. **Now:** every socket is closed with a child-proof cover in the shape of a flower (yellow, orange, sea green), no hole is seen, no spark at the plug, a small sure smile.

**Cozy Hollow**
- [x] soxolo: **done.** toe and heel in the cobalt of its boots with a cream knitted seam, a sharp heel, a longer foot that points to the side. Pairadise follows: each sock wears toe and heel of the other colour.
- [x] mallowink: **done.** cream marshmallow filled with golden caramel, no pink, no strings: it lifts its upper half like a hat with a band, and laughs.
- [x] boogentle: **done.** a wardrobe of light wood with two open doors, gold knobs, a rail, a striped shirt on a hanger and a suitcase on top; the purple one sits on the edge and lets its legs hang. No bow tie.
- [x] lampadour: **done.** one round gold foot, a light blue belly with painted flowers, a yellow glow under a shade that is as wide as the body, pompoms; the mirror stays.
- [x] blankito: **done.** a zip and one flap that is folded open, both hands hold the rim, awake eyes, a curl of hair; one foot still comes out in the wrong place.
- [x] hugworn: **done.** rose check, two living eyes, a smile, a blue heart as a patch, one ear hugged thin and one new one of blue stripes, open arms. Its text now loses an ear, not an eye.
- [x] yawnder: **done.** a small rosy mouth with a glowing moon as a night lamp, no teeth, both arms stretch, its pillow behind it and the star blanket in front: the bed is outside now.
- [x] cinnamonk: **done.** it stands in habit and sandals and leans on a cinnamon stick, eyes open, the bun is its hair, the middle of the one in its hand is eaten. No disc behind the head.
- [x] hushabye: **done.** rosy plush, the stars only on the blanket, the moon is a cradle that hangs from a cloud on two cords.
- [x] flaplet: **done.** a round golden pancake with a pale rim and blueberries instead of butter; a small burnt one has run away at its side. The walkthrough in the README of the recipes follows.
- [x] ouchitect: **done.** a house of toy blocks: natural wood with a blue frame, red gable, green chimney, printed blocks below; the stars sit on wires on the roof, the plaster is one slanted strip in skin colour on the raised foot.

**Dreamlight Library**
- [x] justaminnow (done: a laughing fish in an hourglass of water with a little beach, bubbles above, its tail waves out of the top): It has its own little sea in there: it laughs, the tail looks out at the top, water and bubbles instead of sand that buries it.
- [x] prunaut (done: a bright violet-blue plum with bloom and a green leaf, round eyes and a small smile, pale blue foam suit with golden rings, in the hand only a small orange flag): **MUST.** Nobody may see a dark face with rolling pale eyes and a small red mouth. A violet-blue plum with a leaf and a bloom on its skin, eyes like everybody else's, a mouth in the colour of the plum, the helmet with a golden ring, nothing in the hand but a small flag.
- [x] shadoggy (done: light violet felt, two fingers as snout, a third as jaw, the thumb as floppy ear without a nail, in a striped pyjama sleeve before a round spot of lamplight; no red nose, no cut-out edge; the shadow is on the back of the light): A shadow made by a hand, not a black animal with a red nose: lighter violet, a warm rim of light, the thumb as a floppy ear without a nail.
- [x] vocabulorry (done: post yellow with a green box, eyes in the windscreen, real lamps, a grille without teeth; the words rise out as speech bubbles): Not blue. A lorry full of letters in post yellow or green; the eyes sit in the windscreen, the lamps are lamps, no teeth in the grille.
- [x] whyvern (done: the wings are two open halves of a book with a coral cover, the body a pile of pages, the back the spine, the tail a question mark with its dot; the puff stays): It falls out of the family, because nothing of a house or a book is in it. A dragon of question marks and paper: wings are pages, the tail is a question mark, the back is the spine of a book; no round body in two blues.
- [x] promaybe (done: a flat copper weathercock with green patina and long tail feathers on an arrow with two points, a sun under one end, a cloud under the other; one eyebrow up, one down. No letters, because models carry none): It cannot decide, it is not angry: one eyebrow up and one down, copper and verdigris of an old weathercock, arrow and letters; not a round green bird.
- [x] winkatato (done: three eyes without lashes (one awake, one winking, a small one asleep), a sly smile, a sprout; the text says three eyes now, in English and Spanish): Three sleepy eyes at the most, without lashes, and a smile.
- [x] elephands (done: lilac, larger friendly face with a smile, open hands with soft fingers and knitted cuffs as ears, pyjamas, the lamplight behind it): A lighter violet, warm light around the hands, a larger friendly face; the hands clearly play an elephant.
- [x] soapiter (done: both eyes free and a smile, the sponge is a yellow hat with foam, a wide ring of foam it holds on to, a tiny planet beside it instead of the plug): A planet of soap in the bath: the sponge is yellow and worn as a hat, both eyes are free, the ring is foam or a towel, a smile.
- [x] skipgoat (done: no blocks any more: round paper body, tapered head, awake eyes, ink-blue horns and hooves, a blue book as saddle with bitten pages, the green ribbon hangs between them): The ribbon is a bookmark: blue or green, from the horn or between the pages, never out of the mouth. Awake cheeky eyes, hooves the blue of ink.
- [x] somebodear (done: a round soft blue body that one can see, cardigan closed up to the scarf, hat on the head, arms open for a hug, two bus tickets in the pocket): An invisible friend whom one could hug: more body (soft blue, clearly visible), the coat closed, everything holds together.
- [x] lullawolf (done: no red: a soft blue blanket with stars in one paw, the straw house is a night lamp with a ring and a lit window, only two small teeth): What it carries in its paw is a soft blue blanket, nothing red. The little house is a night lamp.

**Hullabaloo Fair**
- [x] letgorilla: **done.** both long arms go up together, palms open and fingers spread, one shoe lost; dusty blue with a peach face instead of violet, forehead of a gorilla.
- [x] hatishoo: **done.** the hat stands upright, a pink rabbit with the red nose looks out in the middle of Ah... ah..., lilac lining with golden stars, the handkerchief is the endless chain of silk scarves.
- [x] cardbeep: **done.** a round turquoise biscuit tin as head with the biscuit under its lid, a yellow painted shoebox with dial and buttons, big eyes on the tin; the red bottle caps are its ears. The text says biscuit tin now, in English and Spanish.
- [x] robstacle: **done.** same tin head with the lid pulled down over a sulking face, a wide yellow box with the stripe of a road barrier and a meter that is low on hugs. Stayborg got the same tin and paint, so that the three stay a family.
- [x] boalero: **done.** single feathers with plum tips, one long loose loop over a coat stand, a crest, grandpa's bowler hat on the other hook; no heap.

**Remarks of the lead about the redrawn ones** (30 December, sheets of the festivals, the harbour, the kitchen, the cosy globe, the garden, the snow and the library; for whoever finishes this task, together with what the strangers say):
- *kneezer:* the printed pea pod between the legs reads as a big mouth with green teeth. Put it higher and smaller, or on the side of the bag.
- *scorchibald:* four long limbs make a knot in front of the slice, and at the size of a sticker nobody finds the pose. Shorter legs, standing or sitting on the rim of a toaster; scarf and scraped lines are lovely.
- *crumplet:* looks like a cat in bandages. *allofuss:* one thumb looks broken. *bravelly:* lumpy legs.
- *yawnder:* the rosy ring around the mouth is thick; a thinner lip makes it a yawn. The moon in it is the right idea.
- *tentrum:* inside of the zip there is a second small mouth with teeth. Only the zip should be the mouth.
- *mistacle:* the brown chin with nose, smile and scarf is a second little face under the glasses. Nose on the bridge, smile straight on the scarf or on the rim, and no chin.
- *justaminnow:* one sees a small whale in a jar. The joke needs the waist of the hourglass: narrower in the middle, and a little sand below.
- Everything else on these seven sheets: keep. Castlump, Chorustacean, Stayfish, Boogentle, Cinnamonk, Hushabye, Nothinoodle and Insomnibat are now among the best of the album.
