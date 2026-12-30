---
id: T-290
title: Write the own soft spots of Echo Attic
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/echo-attic.ts, packages/content/src/es/echo-attic.ts]
verify: npm run content:check -- --only=echo-attic && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Echo Attic gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| pebble | satchling, packodile, emigrandpa, danglodon, spaghettooth, molarch, laterpillar, eventufly, claybe, vasterpiece, capsoon | cozy, breeze, frost, zap, sweet, dream, shine, play |
| zap | pufftridge, unpluggle, highscorpion, cablamari, toldyousocket, zappyjama, borrowatt, onoffrey, rewindle | cozy, splash, breeze, frost, tune, sweet, shine, play |
| tune | recordito, mixtapir, wrongalong, tincanto, dialong, answerling, hellolo, housewarble, modemoiselle, anecdodo | cozy, splash, bloom, frost, zap, dream, shine, play |
| dream | inkvisible, postalgia, locketale, tiptoad, overgran, carrydoor, outgrowl, heirloomy, waithare, memorabelle | splash, bloom, breeze, pebble, frost, zap, sweet, shine |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: pufftridge → unpluggle. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe echo-attic, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

## Where it stands
Written (2026-12-30-a): forty soft spots in English and forty in Spanish, none longer than 60 letters (the limit that `content:check` holds since T-279). The charms: play 5, shine 5, cozy 5, dream 4, breeze 4, splash 3, zap 3, sweet 3, frost 3, bloom 2, tune 2, pebble 1.
unpluggle now has the ribbon `spiral` (its cable, still curled up) instead of `zigzag`.

**Left:** the page of three of them in the album (the open box above), then `done`. The warning in `validate.ts` belongs to whoever finishes the last of the eight tasks.

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty in both languages and rewrote nine: satchling, pufftridge, packodile, inkvisible, overgran, zappyjama, outgrowl, capsoon, and danglodon only in Spanish. No charm was changed. Two of them had to go because children copy: a robot that charges under a blanket gets hot, and an egg sandwich does not keep for years on ice.

| | Before | After |
|---|---|---|
| satchling | Five teddies make a football team. Saturday can wait. | Let us play Saturday. Teddy number three is Grandpa. |
| zappyjama | Under a blanket, a robot charges twice as fast. Try it! | How do you switch off a robot? Tuck it in up to the chin. |
| outgrowl | Cold water only! It has never shrunk, and it never will. | No, it has not shrunk. Somebody has been watering YOU! |

All the ribbons of the later forms fit their stories; none was changed. The box about the page in the album is the only thing between this task and `done`: it is for the lead.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Tincanto, Housewarble (three creatures played musical chairs) and Anecdodo (four creatures dreamed that something never happens). No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Claybe, Inkvisible, Locketale and Outgrowl, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
