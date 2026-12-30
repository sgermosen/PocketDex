---
id: T-286
title: Write the own soft spots of Backyard Wilds
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/backyard-wilds.ts, packages/content/src/es/backyard-wilds.ts]
verify: npm run content:check -- --only=backyard-wilds && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Backyard Wilds gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| splash | knozzle, wateringo, pouradox, floppool, patchlantic, poolligator, escargogo, slimousine, firstdrop | cozy, bloom, pebble, frost, tune, sweet, dream, shine |
| bloom | shyberry, earlyberry, strawbelly, thirstle, swoonflower, geraniumph, zucchinini, zuccolosso, pitooey, cherishade, carrotango | cozy, breeze, pebble, zap, tune, sweet, dream, play |
| breeze | quacklip, shirtwheel, linenoceros, stuckite, ladderador, branchive, wishoosh, dandelawn, tentimid, tentrum | cozy, splash, frost, zap, tune, sweet, dream, shine |
| pebble | pebblob, triplop, keepstone, mudumpling, mudame, compozart, gnomotion, wormbulance, mushrumour, mossquire | cozy, breeze, frost, zap, sweet, dream, shine, play |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: quacklip → shirtwheel, swoonflower → geraniumph. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe backyard-wilds, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

## Where it stands
**Written** (2026-12-30-a, 11:10 UTC): all forty in English and in Spanish, each at most 60 letters. All twelve charms are used: dream 5; cozy, play, shine and pebble 4 each; frost, tune, bloom, sweet and breeze 3 each; splash and zap 2 each. No family has a charm twice. Shirtwheel now has the ribbon `spiral` (it goes round the line) and Geraniumph the `star` (its trick has stars).

**Good to know about the sentences:**
- Spanish goes its own way where it has the better joke: Wateringo (flamenco with a flower in its hair), Knozzle (no rumba without music), Linenoceros (sabana and sábana), Earlyberry ("A quien madruga, la siesta le ayuda": the old form of the proverb with "le", so that nobody is a boy or a girl), Firstdrop
- Stuckite and Gnomotion get a biscuit and a slice of cake. Neither has the gloomy feeling; keep it that way
- Cherishade: a swing on a branch. It is a swing that hangs there, nobody climbs

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty of Backyard Wilds, 11:20 UTC: twelve of the forty sentences are new in one language or in both. Before and after:

| Who | Before | After |
|---|---|---|
| Gnomotion | Put a slice of cake beside it. Now it can stand still. | Our gnome did not move an inch. But the cake is gone. |
| Carrotango | Two orange feet, one flat stone: that is a dance floor. | Lettuce is too slippery. A proper tango needs solid rock. |
| Pouradox, Spanish | ¿Llueve en el picnic? ¡Pues estiramos la mantita en la sala! | El picnic se muda al sofá. ¡Ahí nunca llueve! |

The others: Pebblob, Linenoceros, Patchlantic, Poolligator, Stuckite, Mudame, Zucchinini, Escargogo, Cherishade. No charm was changed. Mudame needs the sun now and not a star, because the picture of the charm is a sun. The ribbons fit: a spiral goes round the washing line, a star is the medal of Geraniumph. In each language at most two sentences begin with the same word. Checks for the globe and for Spanish, the content tests and biome are green.

**Next step:** look at the page of three of them in the album (the open box), then `done`. The verify command was green at 11:10 UTC. If it is red later, first look whose creature it names: it checks all globes.

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Swoonflower (it faints for the ninth time, into the cushion) and Zucchinini (the photo that blinked was close to Memorabelle’s). No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Poolligator, Strawbelly, Tentimid and Thirstle, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
