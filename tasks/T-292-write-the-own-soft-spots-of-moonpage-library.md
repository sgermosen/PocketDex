---
id: T-292
title: Write the own soft spots of Moonpage Library
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/realms/dreamlight-library.ts, packages/content/src/es/dreamlight-library.ts]
verify: npm run content:check -- --only=dreamlight-library && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of Moonpage Library gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| breeze | nobodear, somebodear, everybodear, whyvern, whatiffin, idunnocorn, prunaut, soapiter, promaybe, promisunday, windnocent | cozy, splash, frost, zap, tune, sweet, dream, shine |
| tune | alphacrobat, syllabug, libroar, skipgoat, lullawolf, siestory, hoppitopter, vocabulorry, monotome, tock | cozy, splash, bloom, frost, zap, dream, shine, play |
| dream | readish, pageturnip, artichapter, winkatato, sackatato, justaminnow, nowhal, babushkoala, goudanight, chronocle | splash, bloom, breeze, pebble, frost, zap, sweet, shine |
| shine | covertorch, shineanigan, wattaknight, staroplane, gimmestar, generostar, shadoggy, elephands, squintillion | splash, bloom, breeze, pebble, frost, tune, sweet, play |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: every one of the twelve is somebody's own soft spot (where the table allows it), none of them more than five times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: readish → pageturnip, covertorch → shineanigan, nobodear → somebodear, whyvern → whatiffin, whatiffin → idunnocorn, hoppitopter → vocabulorry, shadoggy → elephands. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names globe dreamlight-library, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No charm is the own soft spot of more than five
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

## Where it stands
**Written** (2026-12-30-a, 11:16 UTC): all forty in English and in Spanish, each at most 60 letters. All twelve charms are used: cozy and splash 5 each; frost, tune and sweet 4 each; bloom, breeze, dream, shine and play 3 each; pebble 2; zap 1. No family has a charm twice.
Ribbons of the seven later forms: Pageturnip `spiral` (it grows round and round), Shineanigan `moon` (an eye that is shut), Somebodear `circle` (the wheel of the bus), Whatiffin `triangle` (a wing), Idunnocorn `wave` (shoulders that shrug), Vocabulorry `zigzag` (the tour of a delivery), Elephands `spiral` (the trunk).

**What the editor looks at first:**
- Spanish goes its own way where it has the better joke: Leerábano ("hojas" are leaves and pages), Hipocóptero (a glass of water against hiccups), Prometalvez ("consultarlo con la almohada"), Matriokoala ("tallas" are sizes of clothes), Lejosleo (reads the word "postre" without a long arm)
- Vocabulorry is the only one who needs `zap`, and its sentence names a battery

**Next step:** look at the page of three of them in the album (the open box), then `done`.

**Looked at by 2026-12-30-a:** an editor who had not written them read all forty in both languages and rewrote seven: readish (only in English), shineanigan, whyvern, idunnocorn, winkatato, soapiter, chronocle; gimmestar has other words in Spanish. No charm was changed. Everybodear stays as it is: the choir is the reason for seventeen tickets.

| | Before | After |
|---|---|---|
| shineanigan | Snore, page, snore, page: that is nearly a song. | If you are really asleep, why are you humming along? |
| whyvern | Thirty-one whys fit under a blanket. And one more, too. | "Why a blanket?" "It is cold." "Why?" "Come under here." |
| chronocle | Twenty-seven o’clock, and the sun is still up. Perfect! | The sun says it is early. And the sun was here first. |

All the ribbons of the later forms fit their stories; none was changed. The box about the page in the album is the only thing between this task and `done`: it is for the lead.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Everybodear (the empty bus in which Everybody sings), Promisunday (Tutuboot already loves puddles) and Windnocent (Dramatree already blames the wind), and Readish and Hoppitopter in English. No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Idunnocorn, Justaminnow, Sackatato and Skipgoat, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
