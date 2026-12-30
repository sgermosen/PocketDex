---
id: T-288
title: Write the own soft spots of Crumb Kingdom
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/crumb-kingdom.ts, packages/content/src/es/crumb-kingdom.ts]
verify: npm run content:check -- --only=crumb-kingdom && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Crumb Kingdom gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| cozy | nothinoodle, undercarrot, refillippa, sandwish, swapwich, picnicolas, napkindly, tablittle, sitadel, tortillow, loafenstein | bloom, breeze, pebble, zap, tune, dream, shine, play |
| frost | skidget, unlabella, fridgerald, oopsorbet, drippopotamus, scoopberg, wasagna, leftoverlord, kneezer, zesterday | splash, bloom, pebble, zap, tune, sweet, dream, play |
| zap | hoptoast, scorchibald, toastuvius, grumpresso, cappucheery, insomnibat, falsalarma, ketchuproar, drawlrus, kimcheeky | cozy, splash, breeze, frost, tune, sweet, shine, play |
| sweet | stirlock, beaterix, bowliver, slicely, tiltoria, bananope, bananagain, jamuscle, wishember | cozy, splash, bloom, breeze, pebble, zap, dream, play |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe crumb-kingdom, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

## Where it stands
**Written** (2026-12-30-a, 11:14 UTC): all forty in English and in Spanish, each at most 60 letters. All twelve charms are used: bloom, play and dream 5 each; breeze, splash and tune 4 each; cozy, shine and pebble 3 each; sweet 2; zap and frost 1 each. No family has a charm twice. No later form had the feeling and the ribbon of the form before it, so nothing changed there.

**Good to know about the sentences:**
- Spanish goes its own way where it has the better joke: Leftoverlord (yesterday's rice enters with trumpets), Refillippa (the hummingbird of its mischief), Picnicolas (the name of its trick), Slicely
- Three of them need the voice of whoever reads: Insomnibat (cold and warmer, as in hide and seek), Grumpresso (from "Mmh" to "Mmmmm"), Falsalarma
- Tiltoria smiles at a famous leaning tower without its name
- Grumpresso gets a biscuit and Unlabella hopes for a cake. Neither has the gloomy feeling; keep it that way

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty of Crumb Kingdom, 11:20 UTC: eleven of the forty sentences are new in one language or in both. Before and after:

| Who | Before | After |
|---|---|---|
| Tortillow | Plate, spoon and blanket. Only the dream was missing. | Shh! The small cousin is asleep in the tortilla. |
| Wishember | Birthday wishes are like dough: they grow overnight. | It talks in its sleep: "You wished for a... for a... zzz." |
| Loafenstein, Spanish | No se levanta con el despertador. Se levanta con el sol. | Sube el sol, sube la masa. ¡Y ahora, siéntense a la mesa! |

The others: Hoptoast, Stirlock (its gift is in it now: the chocolate on your nose), Beaterix, Picnicolas, Sitadel (nobody is told to open a window any more: small children live on high floors, too), Bananagain, Wasagna, Ketchuproar. No charm was changed. In each language at most two sentences begin with the same word. Checks for the globe and for Spanish, the content tests and biome are green.

**Next step:** look at the page of three of them in the album (the open box), then `done`.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Scorchibald, Oopsorbet, Sitadel, Tiltoria (it leans on its stone; before one had to know a famous tower) and Bananagain, Ketchuproar in English, Undercarrot in Spanish. No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Scoopberg, Stirlock, Unlabella and Wasagna, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
