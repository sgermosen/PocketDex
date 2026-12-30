---
id: T-293
title: Write the own soft spots of the twelve festivals
phase: 2
tier: haiku
size: S
area: content
status: done
needs: [T-279]
files: [packages/content/src/festivals/*, packages/content/src/es/*]
verify: npm run content:check && npm run content:check -- --language=es && npm test -- --project content
parts: []
---

## Goal
Every Brumigo of the twelve festivals gets one soft spot that is its own, with a sentence that fits nobody else, in English and in Spanish. The rule, the check and every screen that shows it are there since T-279; only the words are missing. Cozy Hollow, the first globe, has all forty and is the example to copy.

## Read first
- [`docs/guides/ADD_A_CREATURE.md`](../docs/guides/ADD_A_CREATURE.md#its-own-soft-spot), "Its own soft spot": what makes a sentence good, and what is refused
- `packages/content/src/realms/cozy-hollow.ts` and `packages/content/src/es/cozy-hollow.ts`: every `wish`, with the `moment`, the `mischief` and the `gift` above it. Then the voice at the top of the Spanish file
- `docs/STORY_BIBLE.md` section 4 (tone test, copy test)

## Who may need what
The last column is what is allowed: the two that the element needs anyway, its grumble and the element itself are left out already.

| Element | Creatures | One of these |
|---|---|---|
| cozy | hearthold, sorrito, hugloo, ladleship | bloom, breeze, pebble, zap, tune, dream, shine, play |
| splash | thumblot, handprince, wettermelon, shelterella | cozy, bloom, pebble, frost, tune, sweet, dream, shine |
| bloom | beanwhile, beanormous, pleasket, thanket, rememberet | cozy, breeze, pebble, zap, tune, sweet, dream, play |
| breeze | latecomet, puffollow, smellover, caperoll, kindspector | cozy, splash, frost, zap, tune, sweet, dream, shine |
| pebble | brownbow, mendelion, casserondo | cozy, breeze, frost, zap, sweet, dream, shine, play |
| frost | sitabit, azulolly, rainblep | splash, bloom, pebble, zap, tune, sweet, dream, play |
| zap | wobbolt, lamppostpone, zippato | cozy, splash, breeze, frost, tune, sweet, shine, play |
| tune | grandear, bravigate, ascensorry | cozy, splash, bloom, frost, zap, dream, shine, play |
| sweet | bravelly, sipphony | cozy, splash, bloom, breeze, pebble, zap, dream, play |
| dream | noonight, moonalong, nadapack, yadapack | splash, bloom, breeze, pebble, frost, zap, sweet, shine |
| shine | knotlight, tanglebright, crumplet, glowrinkle, solstilts, moondesto | splash, bloom, breeze, pebble, frost, tune, sweet, play |
| play | snapshut, allofuss, boxtimist, cartonaut, costumato, tomanorak | cozy, splash, bloom, breeze, pebble, frost, tune, shine |

## Steps
1. Read `moment`, `mischief` and `gift` of one creature and ask: *what would help exactly this one?* Write `wish: ['breeze', 'A pancake only turns when it flies.'],` on the line below its `gift`. About 60 characters, one or two short sentences that stand alone.
2. In the Spanish file `wish: '...',` below `gift`. Read the Spanish `moment` and the Spanish name first and write a Spanish joke. Nobody is a boy or a girl there.
3. Spread the charms: as many different ones as possible, none of them more than six times. No two forms of one family need the same.
4. Read all of them aloud, one after the other. Would a sentence also fit its neighbour? Write it again.
5. In these families a later form has the same feeling **and** the same ribbon as the form before it: knotlight → tanglebright. Give the later one another `seal` that fits (only the feeling is built into the model, the ribbon is not).

## Easy to get wrong
- A general truth ("Everybody likes flowers.") is the most frequent mistake. Something from **its** story has to be in it
- Children copy what helps a funny creature: nothing with sockets, candles, ice in the mouth or climbing
- Do not change `mood`, `element`, names or numbers. Other people may work in the same file: change only your lines
- Each festival has four creatures from a real feast. The joke is about the creature, never about the feast or the people who celebrate it: read `docs/guides/ADD_A_FESTIVAL.md` first
- Whoever finishes the last one of the eight tasks (T-286 to T-293) makes the warning in `packages/content/src/validate.ts` ("have no soft spot of their own yet") an error, with its line in `mistakes.test.ts`

## Done when
- [x] `npm run content:check` no longer names the festivals, and has no errors in both languages
- [x] Each sentence was read aloud and fits only this one
- [x] No later form has the feeling and the ribbon of the form before it
- [x] The page of three of them in the album was looked at (`npm run dev`, or the picture `friend-middle` of `npm run e2e -- album` as the example)

**Seen from outside** (2026-12-30-a, T-279, 11:10 UTC): a sentence has **at most 60 letters, in English and in Spanish**, and `npm run content:check` refuses a longer one. On the smallest phone it stands between the friend and five charms, and each line more takes away a piece of the face.

## Where it stands
**Written** (2026-12-30-a, 11:16 UTC): all 48 in English and in Spanish, each at most 60 letters. All twelve charms are used: bloom, cozy, play, shine and tune 6 each; breeze 4; pebble, splash and sweet 3 each; dream and frost 2 each; zap 1. No family has a charm twice, and only Seed and Spark has one charm twice (`play`: Beanwhile and Wobbolt). Tanglebright has the ribbon `wave` now, like a garland that hangs crooked.

**What the editor looks at first:**
- Rememberet and the days of the dead: the hat still knows Grandpa's song. It is meant to be warm and says no more than that
- Spanish goes its own way where it has the better joke: Hearthold ("el plato no estaba de más"), Wettermelon ("echar humo"), Ladleship, Sitabit ("¡Siéntate!"), Mendelion ("su mejor perfil"), Bravelly (an ant, not a pigeon, as in its Spanish mischief)
- Brownbow gets the chocolate of a bakery, Pleasket a second cherry. Neither has the gloomy feeling; keep it that way

**Next step:** look at the page of three of them in the album (the open box), then `done`. Since 11:15 UTC `npm run content:check` has no warning for any globe, so whoever says `done` to the last of the eight tasks can turn the warning in `packages/content/src/validate.ts` into an error (see above; `validate.test.ts` names it, too).

**Looked at by 2026-12-30-a:** an editor who had not written them read all 48 in both languages and rewrote four: glowrinkle, wettermelon, pleasket, ascensorry. No charm was changed. The others were already good: nothing in them is about the feast or the people who celebrate it.

| | Before | After |
|---|---|---|
| wettermelon | Some ice on a hot quarrel: psssss! Look, they laugh. | Some ice... psssss! It was not a quarrel. It was only hot. |
| ascensorry | Look, the right button shines! The other one says sorry. | Look at the little lights: 3... 2... 1... It came back! |
| pleasket | And what do we say? "More!" And what else? "More, please!" | Another cherry! And what do we say? "Two more, please!" |

All the ribbons of the later forms fit their stories; none was changed. The box about the page in the album is the only thing between this task and `done`: it is for the lead.

**Decided by the lead** (11:22 UTC): Wobbolt no longer makes a screw a piece of a board game. Nothing in the game invites a family to put small metal parts among the toys, because the little sister puts them into her mouth. It plays musical chairs now, and knows which chair is going to wobble.

**The last reader, who had all 368 before them** (2026-12-30-a, 11:28 UTC): new are Latecomet, Allofuss, Puffollow, Smellover, Sipphony and Ascensorry (so its line in the table above is older), and Rememberet in English. No charm was changed. Why: *Decided, and why* in the journal. A missing soft spot is an error of `content:check` now, so nothing about `validate.ts` is left.

**The pages of the album** (2026-12-30-a, 11:32 UTC, `web-try-wishes-mya1uhf9`): Allofuss, Cartonaut, Rainblep and Solstilts, among them the longest sentence of each language, were looked at in English and in Spanish, on the usual phone and on one of 320 points. Everything fits, and nothing is cut.
