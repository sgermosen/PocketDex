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
- **Next:** the second pair of eyes that sees the sheets with `--nameless` and is asked "who does this remind you of?".
