---
id: T-060
title: Build the kitchen table of the family
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-054, T-064]
files: [apps/mobile/src/features/family/index.ts (new), apps/mobile/src/features/family/FamilyScreen.tsx (new), apps/mobile/src/features/family/Table.tsx (new), apps/mobile/src/features/family/Jar.tsx (new), apps/mobile/src/features/family/felt.ts (new), apps/mobile/src/features/family/Cards.tsx (new), apps/mobile/src/features/family/Doors.tsx (new), apps/mobile/src/features/family/table.ts (new), apps/mobile/src/features/index.ts, packages/i18n/src/en/family.ts, packages/i18n/src/es/family.ts, apps/mobile/test/features/family.test.ts (new), e2e/family.spec.ts (new), apps/mobile/src/fx/reactions.ts, apps/mobile/test/ui/reactions.test.ts]
verify: npx vitest run --project mobile features/family && npm run e2e -- family
parts: [screens/family, texts/family]
---

## Goal
`family` is the fifth tab: a kitchen table with everybody who belongs to the family, and a jar in the middle that all of them fill together. From here a child sends a gift or trades, and a grown-up
finds the teacup, the only way into the grown-ups' room. It answers one question: who is here, and what do we do together?

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/UX_BLUEPRINT.md` sections 1 and 10, `docs/ENGAGEMENT.md` E3, E11, E12.
- `packages/core/src/quests.ts`: `questDone`, `familyBoard`. `packages/core/src/rules/quest-board.ts`: `questClaim`, `nextFamilyQuest`.
- `apps/mobile/src/ui/game/Goal.tsx` (T-054): `GoalRow`, `Rewards`. `apps/mobile/src/ui/text/problem.ts` (T-064): `problemText`.

## What is there already
- `useSession`: `status` 'guest' | 'signedIn', `role` 'adult' | 'kid', `playerId`, `family: { id, name, members } | null`, `approvals`, `problem` null | 'expired' | 'suspended' | 'importRefused', `refresh()`.
  The family is kept on the phone: it is there without a network. A member is `{ playerId, role, nickname, ageBand, avatar, level, lastDay? }`.
- The jar is `player.quests.family[0]`: `{ id, objective, progress, others?, claimed }`. `progress` is what this player did, `others` what the rest of the family did (the server sends it, T-082; until then it is
  missing and the jar fills with one's own things). Have = `progress + (others ?? 0)`, need = `targetOf(objective)`. Title and rewards: `content.questById.get(id)`, can be undefined for older content.
- `run({ type: 'quest.claim', id })` refuses `notFound`, `alreadyClaimed`, `notReady`. Sound, note and flying rewards come by themselves (`quest.claimed` in `src/fx/reactions.ts`).
- **A family quest has no deadline.** It waits until it is full. A new one comes by itself some days later, never while an old one is open. A guest has the jar as well.
- `KeeperMedallion{avatar, size, label}` without `level`, `IconButton{icon, label, caption, badge}`, `useCoversStage()` (exported by T-054), icons `parents` (the teacup), `gift`, `trade`, `friends`, `stage-together`,
  `envelope`, `jar`, `sign-eye`, `phone-pair`. There is no 3D scene for the family and none is planned: this page is drawn flat.
- `nav.has(id)`. `gifts`, `friends` come from T-062, `trades` from T-063, `coop` from T-052, `parents` from T-070, `joinFamily` from T-061, `account` from T-072, `legal` from T-073.
- `GET /v1/gifts` gives the parcels that wait (`GiftInfo[]`). The route is built by T-080, until then it answers 404.

## Steps
1. `family: { component: FamilyScreen, presentation: 'full', tab: 'family' }` and one line in `features/index.ts`. The first line of both text files speaks of a "weekly" family quest: correct it, there is none any more.
2. **`table.ts`**, pure and tested:
   - `seats(count, width, height): { x, y, size }[]`: places on an ellipse around the table, the first one at the front in the middle (that is me). Up to six people 72 points, up to twelve 52. No two touch each other at 320
     points of width. Order: me, then grown-ups, then children, as the server lists them.
   - `jarOf(player, content): { quest: QuestDef; state: QuestState; have: number; need: number; share: number; full: boolean } | null`. `have` never more than `need`; null for an unknown quest.
   - `tableState({ status, problem, family }): 'guest' | 'away' | 'paused' | 'loading' | 'family'` (`expired` = away, `suspended` = paused, signed in without a family = loading).
3. **Table** (`react-native-svg` for the table top in `colours.wood` with a cloth, `useCoversStage()`, warm paper wall): the medallion of each member with the name below (one line). A touch lets the person hop and,
   with `readAloud`, says the name. The own place says `family.you`. Nothing else about a person: no level, no metres, no last visit.
4. **Jar** in the middle of the table, 110 points high, own drawing: glass with felt pieces that pile up with `share` (12 pieces, `glide(..., 'settle')`). Below the table the title of the quest and one `GoalRow`. Full: the lid
   wobbles, `Rewards` are shown and the one big button is *Open the jar*. After `quest.claim`: empty glass, *"A new jar will stand here soon."*
5. **Doors** as four `IconButton`s with captions below: *Gift* → `gifts`, *Trade* → `trades`, *Cheer together* → `coop`, *Friends* → `friends`. Each only with `nav.has(...)` and only when signed in. *Gift* wears the number of
   parcels: call `GET /v1/gifts` when the screen comes to the front and on the notice `{ t: 'notify', topic: 'gift' }`; any error means no number, without a word.
6. **Teacup** at the top beside the name of the family: `IconButton icon="parents"`, label *For grown-ups*, `badge={approvals.length || undefined}` → `nav.push('parents')`. The gate asks by itself.
7. **Guest**: the own keeper, three empty chairs, the jar, and one envelope: *"A letter for your grown-up: with a family account everybody can sit here, each on their own phone."* → `nav.push('parents')`.
8. **Child** (`role === 'kid'`): one quiet line with `sign-eye`, always there, not a pop-up: *"Your grown-ups can see how far and how long you walked. Never where."* Touch → `legal { text: 'privacy-for-children' }`.
9. **Away**: *"This phone is not at the table any more. Everything on it is still there."* Child → `joinFamily`, grown-up → `account { step: 'login' }`. **Paused**: `problemText(t, 'suspended')`. In both the jar still works.
10. When the screen comes to the front, call `refresh()` and ignore its errors. No sign for "offline": everything here also works from memory.
11. Tests: seats for 1 to 12 people at 320, 390 and 820 points without overlap; the jar with and without `others`, full, claimed, unknown; every `tableState`. Pictures in `e2e/family.spec.ts`: guest; four
    people with a jar half full; twelve people on a small phone; full jar, then opened; a child with its line; away. A full jar for a guest: `g.run({ type: 'sys.family', number: 0, week: '2026-W20', others: 20 })`.
    Many people: `g.stores.session.setState({ status: 'signedIn', role: 'adult', playerId, family: { ... } })`, avatars from `DEFAULT_AVATAR`.

## Easy to get wrong
- **Never write "this week", a day or "still ... left"** near the jar, whatever `FamilyQuestInfo.weekKey` and older comments say: nobody in a family may be the reason why something ran out.
- Never show who put how much into the jar. The server knows it and, since T-082, tells nobody.
- The sentence for the child promises exactly what `GET /v1/family/report` shows: metres, minutes, helped Brumigos, talks. If that list grows, this sentence grows.
- An empty chair is a chair, not a sad face. No text says that somebody is missing or has not been here.
- A grown-up without children yet sees the same table with two people or one. The way to bring somebody is the teacup, not a second button here.
- `quest.claimed` flies its rewards by itself: do not call `flyRewards`.

## Done when
- [x] A child who cannot read finds the gift and the jar without help; the teacup is visible, but nothing pulls towards it.
- [x] Guest, family, away, paused and loading were looked at in both languages at 320 and 390 points and on a tablet.
- [x] With large letters all names can be read, with a screen reader the table is a list of names.
- [ ] `npm run check` is green.

## Where it stands
**Found by `everybody` (T-104, 30 December):** `family`: nothing is wrong. With letters of 2.0 on 320 x 568 one sees the upper half of the table first, as you wrote.

**Built and looked at by a second pair of eyes.**
- `table.ts` lays the table (places, one size of letters for all names, jar, state), `Table.tsx` draws wood, cloth, chairs and faces, `Jar.tsx` with `felt.ts` the glass and its twelve pieces, `Cards.tsx` everything below, `Doors.tsx` the
  four doors, `FamilyScreen.tsx` puts it together and opens the jar.
- All four doors are there since `coop` is registered (T-052). A door whose screen is missing in a build is not drawn.
- On a phone of 568 points one looks at the upper half of the table first: the jar, the gift and the teacup are in this first look, the own face and the sentence for a child come after a bit of scrolling.
- Not tried: a real phone (T-005), and the glass with a real voice of TalkBack or VoiceOver. In the browser the table is a list of names.

**Looked at by 2026-12-30-a:**
- The second tap on *Open the jar* opened a door that had just taken the place of the button. For 0.9 seconds the doors do not answer now.
- A full jar covered the name of the family and the teacup with a note, and the note led to the board of tasks. It leads to the table now (`fx/reactions.ts`), and at the table there is none; a screen reader is told instead.
- The large letters in the test are those of the phone now (`letters: 1.5`), so the picture `large` is true. *Big buttons* make the doors larger, as far as their neighbours allow. Names of two lines sit in a card that fits them. The blue card of a phone that is away is lower on the smallest phones, so the jar looks out above it.
- The words when a jar is full are true for a guest alone as well: *You filled it together.*
- New tests: small fingers that drum on everything, a Spanish family without a network, the order for a screen reader, the full jar in `reactions.test.ts`. All 14 tests of `e2e/family.spec.ts` were green, typecheck and biome too. `npm run check` is read on GitHub by the lead.
- The eight pictures for children promise less than the sentence on the table: T-264.

**Seen from outside** (2026-12-29-a, 15:25 UTC, from the second look at T-062): `features/family/Doors.tsx` counts every parcel (`value.length`), but `gifts` does not show one whose picture only a newer version of the game knows. Then a parcel waits on the table, and behind the door
there is none. `lyingThere(value, new Set()).length` (`features/friends/gifts.ts`) counts the same as the page.
