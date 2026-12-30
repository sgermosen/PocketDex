---
id: T-287
title: Write the own soft spots of Puddle Harbor
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/puddle-harbor.ts, packages/content/src/es/puddle-harbor.ts]
verify: npm run content:check -- --only=puddle-harbor && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Puddle Harbor gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| splash | plippet, squelchior, splajesty, brrmuda, modestowel, soggabond, rubberta, armaduck, leakaboo, pailgrim, bootswain | cozy, bloom, pebble, frost, tune, sweet, dream, shine |
| breeze | yetyet, muchlonger, seahoy, skippaper, origamiral, paragusto, umbrellope, critigull, wheezebra | cozy, splash, frost, zap, tune, sweet, dream, shine |
| pebble | castlump, moatilda, castleaway, grittle, sandalune, dunevan, spadoodle, holedini, portakid, cargoat, stayfish | cozy, breeze, frost, zap, sweet, dream, shine, play |
| tune | hummit, crabaret, chorustacean, helloyster, clamute, farawave, foghankie, ringadinghy, tidelia | cozy, splash, bloom, frost, zap, dream, shine, play |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: crabaret → chorustacean. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe puddle-harbor, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

## Where it stands
**Written** (2026-12-30-a, 11:10 UTC): all forty in English and in Spanish, each at most 60 letters. All twelve charms are used: sweet and bloom 5 each; cozy, dream, zap and shine 4 each; splash and play 3 each; pebble, tune, breeze and frost 2 each. No family has a charm twice. Chorustacean now has the ribbon `infinity`: its chorus never ends.

**Good to know about the sentences:**
- Spanish goes its own way where it has the better joke: Muchlonger (Faltamucho: "ya no falta nada"), Wheezebra, Stayfish ("¿Hora de irnos?" repeats its moment)
- Brrmuda only works read aloud: with chattering teeth in the water, without them in the towel
- Zap is a full battery, a spark in a button, an electric pump. No socket and no cable anywhere, and it stays like that
- Tidelia: toes in water, in Spanish a "balde". Never deeper

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty of Puddle Harbor, 11:20 UTC: nine of the forty sentences are new in one language or in both. Before and after:

| Who | Before | After |
|---|---|---|
| Armaduck | Even a fleet of one likes to see a lighthouse. | First the tap, now the sun! Who left that on? |
| Umbrellope | Phew! Five people out of breath, one cool patch of shade. | That tiny umbrella in the ice cream has not run off. Yet. |
| Bootswain, Spanish | Una bota vieja con flores adentro ya no tiene que zarpar. | Nunca zarpa. ¡Claro! Con tantas flores ya echó raíces. |

The others: Plippet, Castlump, Grittle (sand in the eyes is "arenita", because "granitos" are also pimples), Dunevan, Helloyster, Portakid. No charm was changed. The lying eight of Chorustacean fits a chorus that never ends. In each language at most two sentences begin with the same word. Checks for the globe and for Spanish, the content tests and biome are green.

**Next step:** look at the page of three of them in the album (the open box), then `done`. The verify command was green at 11:10 UTC. If it is red later, first look whose creature it names: it checks all globes.

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Seahoy, Sandalune, Stayfish and Ringadinghy, and Castlump in English. Four of them were a question that answers itself. No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Dunevan, Foghankie, Helloyster and Paragusto, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
