---
id: T-289
title: Write the own soft spots of Hullabaloo Fair
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/hullabaloo-fair.ts, packages/content/src/es/hullabaloo-fair.ts]
verify: npm run content:check -- --only=hullabaloo-fair && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Hullabaloo Fair gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| zap | cardbeep, robstacle, stayborg, clawmost, conicorn, pushalala, gigglitch, bumpardon, jamboreep, tallmost | cozy, splash, breeze, frost, tune, sweet, shine, play |
| tune | potatatam, tantadrum, rumpustra, hairoke, fantenor, microphoenix, waitingale, carouselle, encora | cozy, splash, bloom, frost, zap, dream, shine, play |
| shine | dramatree, blankespeare, flopera, mopolka, discolander, tiptoegether, nosewhere, hatishoo, fizzper, tiglitter | splash, bloom, breeze, pebble, frost, tune, sweet, play |
| play | twobble, letgorilla, pedalican, rerollo, paragraffe, boardquake, threelegant, halfalion, tutuboot, boalero, halloon | cozy, splash, bloom, breeze, pebble, frost, tune, shine |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: twobble → letgorilla, potatatam → tantadrum, rerollo → paragraffe, paragraffe → boardquake, mopolka → discolander, clawmost → conicorn. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe hullabaloo-fair, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

## Where it stands
**Written** (2026-12-30-a, 11:14 UTC): all forty in English and in Spanish, each at most 60 letters. All twelve charms are used: cozy, bloom, splash and tune 5 each; breeze 4; shine, frost and dream 3 each; pebble, play and sweet 2 each; zap 1. No family has a charm twice. New ribbons: Letgorilla `heart`, Tantadrum `circle`, Paragraffe `spiral`, Boardquake `zigzag`, Discolander `star`, Conicorn `triangle`. The feelings are as they were.

**Good to know about the sentences:**
- Spanish goes its own way where it has the better joke: Clawmost ("no se agarra con garra: se abraza"), Boardquake ("no hay camión que valga"), Tiglitter (brilla, mantequilla), Conicorn, Fantenor
- Conicorn: a traffic cone is of course the very best thing for a game of rings. A child sees the game, the grown-up hears the rest
- Tutuboot thinks of a famous ballet with swans, without its name
- Cardbeep and Blankespeare get something sweet. Neither has the gloomy feeling; keep it that way. Clawmost is gloomy and gets a cuddle

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty of Hullabaloo Fair, 11:20 UTC: eight of the forty sentences are new in one language or in both. Before and after:

| Who | Before | After |
|---|---|---|
| Pedalican | It looked around the corner for you. There are flowers! | Report from round the corner: one dog, two ducks, flowers! |
| Conicorn | Ring toss! At last somebody sees the point. | Three rings on one horn! Would a traffic cone manage that? |
| Letgorilla, Spanish | Tantas cuadras con los brazos abiertos piden un abrazo. | Tanto correr con los brazos abiertos pide un abrazo. |

The others: Cardbeep, Bumpardon (pardon number forty-two), Discolander, Nosewhere (the waffles of its story are back), Encora. In Spain a "cuadra" is a stable, so it is not in the sentence of Letgorilla any more. No charm was changed. All six new ribbons fit: open arms, a round drum, a neck as long as the rules, a quake, stars on the ceiling, a cone. In each language at most two sentences begin with the same word. Checks for the globe and for Spanish, the content tests and biome are green.

**Next step:** look at the page of three of them in the album (the open box), then `done`.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Twobble and Cardbeep, and Discolander in Spanish. No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Bumpardon, Jamboreep, Paragraffe and Tiptoegether, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
