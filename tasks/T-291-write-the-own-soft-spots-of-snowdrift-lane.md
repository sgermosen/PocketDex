---
id: T-291
title: Write the own soft spots of Snowdrift Lane
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/snowdrift-lane.ts, packages/content/src/es/snowdrift-lane.ts]
verify: npm run content:check -- --only=snowdrift-lane && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Snowdrift Lane gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| cozy | coatinue, goosebye, byelong, toesicle, slosheep, bootquet, radiabuela, nopaw, avalaunt | bloom, breeze, pebble, zap, tune, dream, shine, play |
| frost | mittsing, mittamigo, lostopus, snowkay, snowrious, stubberg, tissnow, frousers, angeloops, lollipost, snowsolo | splash, bloom, pebble, zap, tune, sweet, dream, play |
| shine | spoonpillo, yaybell, snowmnibus, notyettle, spoutfit, samovarm, windoodle, panepal, mistacle, palmitten | splash, bloom, breeze, pebble, frost, tune, sweet, play |
| play | traytor, sledward, tobogganza, smallegend, yarnstick, tallegend, zipsqueak, woolcano, splatrick, snowvenir | cozy, splash, bloom, breeze, pebble, frost, tune, shine |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: spoonpillo → yaybell, traytor → sledward, sledward → tobogganza, notyettle → spoutfit, coatinue → goosebye, goosebye → byelong, snowrious → stubberg, smallegend → yarnstick, tissnow → frousers. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe snowdrift-lane, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

## Where it stands
Written (2026-12-30-a): forty soft spots in English and forty in Spanish, none longer than 60 letters (the limit that `content:check` holds since T-279). The charms: play 5, bloom 5, tune 5, breeze 4, sweet 4, shine 4, frost 3, splash 3, pebble 3, dream 2, cozy 1, zap 1.
New ribbons: yaybell `infinity`, sledward `wave`, tobogganza `circle`, spoutfit `wave`, goosebye `spiral`, byelong `wave`, stubberg `triangle`, yarnstick `zigzag`, frousers `triangle`.

**Left:** the page of three of them in the album (the open box above), then `done`. The warning in `validate.ts` belongs to whoever finishes the last of the eight tasks.

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty in both languages and rewrote eight: mittamigo, traytor, notyettle, spoutfit, byelong, stubberg, slosheep, avalaunt. No charm was changed. Stubberg no longer goes away: its gift is that it is still there, so now it only practises for the seaside.

| | Before | After |
|---|---|---|
| stubberg | Drop by drop, it is off to the seaside. Not melting. Going. | That puddle? It is only practising for the seaside. |
| byelong | With a light behind it, you can see it wave from the corner. | One car flashed its lights. It waved back! It WAVED BACK! |
| slosheep | One sheep... one sheep... one sheep... zzz. | In its dream there are TWO sheep. Which one goes first? |

All the ribbons of the later forms fit their stories; none was changed. The box about the page in the album is the only thing between this task and `done`: it is for the lead.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Yaybell, Mittamigo, Lostopus (a stone in the shoe is no present) and Coatinue (Tiptoegether already asks for one more song), and Frousers in Spanish. No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Bootquet, Notyettle, Stubberg and Tissnow, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
