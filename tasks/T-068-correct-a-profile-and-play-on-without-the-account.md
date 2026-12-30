---
id: T-068
title: Let a grown-up correct the profile of a child, and let a phone play on when the account is gone
phase: 2
tier: sonnet
size: M
area: app
status: done
needs: [T-060, T-072, T-075]
files: [packages/core/src/guest.ts, packages/core/src/api.ts, packages/core/src/routes.ts, packages/core/test/saves.test.ts, apps/server/src/services/players.ts, apps/server/src/services/families.ts, apps/server/src/routes/family.ts, apps/server/test/accounts/family.test.ts, apps/server/README.md, apps/mobile/src/contracts/state.ts, apps/mobile/src/state/game/types.ts, apps/mobile/src/state/game/store.ts, apps/mobile/src/state/session/store.ts, apps/mobile/src/features/safety/*, apps/mobile/src/features/account/*, apps/mobile/src/features/family/*, apps/mobile/src/features/globe/*, packages/i18n/src/en/*, packages/i18n/src/es/*, apps/mobile/test/session.test.ts, apps/mobile/test/game-players.test.ts, apps/mobile/test/privacy-gate.test.ts, e2e/play-on.spec.ts (new)]
verify: npx vitest run --project core saves && npx vitest run --project server accounts/ && npx vitest run --project mobile session game-players privacy-gate && npm run e2e -- play-on
parts: []
---

## Goal
Two sentences in our legal texts are not true yet. *"Correct something: change the name, the figure, the age group in the app"* (privacy notice, section 7): nobody can do that for a child that plays on its own phone. And *"The child can go on playing on this phone, without an account"* (consent, texts 2 and 3): after the profile is
deleted the phone gets no new days any more, and after two days nobody appears in the globe. Children would pay for a decision of their parents.

## Read first
- `packages/core/src/rules/profile.ts`: `profileUpdate`, `changeAge`, `safetyForAge`. `packages/core/src/rules/calendar-roll.ts`: `issueGuestSeeds`. `packages/core/src/guest.ts`: `adoptGuest`.
- `apps/server/src/services/families.ts`: `changeSafety` (the pattern for a change by a grown-up), `apps/server/src/services/players.ts`: `give`, `lockFamily`, `save`, `memberInfo`.
- `apps/mobile/src/state/game/store.ts`: `join`, `open`, `begin`, `sender`; `apps/mobile/src/state/session/store.ts`: `logout`, `expired`.
- `docs/legal/en/privacy-notice.md` section 7, `docs/legal/en/parental-consent.md` texts 2 and 3.

## What is there already
- `profile.update { nickname?, avatar?, ageBand?, helper?, locale? }`. Name and figure only from the lists. `ageBand` needs `ctx.parent`. It also sets the helper mode, brings the rules of the new age (nothing gets looser by itself) and refits the walking quests. All tested in `packages/core/test/profile.test.ts`.
- `players.give(row, cmd)` runs a command as the server with `{ parent: true, confirmed: true }`. Its type only allows `sys.*` and `safety.update`.
- Only a guest makes its own `seeds`. An account gets them from the server, for yesterday, today and the next nine days (two, when this task was written).
- A deleted child: every call of its phone answers 401 `session`, `useSession().problem` becomes `'expired'`, the game stays on the phone, and the commands wait for ever. The same happens after 12 months, after a new password, and when a grown-up signs the phone out in the list of phones.
- **And when nobody has confirmed the address within 14 days** (T-078). Then there is nothing left to sign in to: the page `again` says *"Sign in with the same address and go on"*, and the server answers `credentials`, as to a stranger. In that state the refusal needs one sentence more: *"If nobody has opened the link in our letter, we have forgotten the
  address, as the letter said. Play on without the account, or make a new one: the game on this phone comes along."*
- `Game.join(playerId, how, keep)`: the pattern for a change of the owner that survives a crash. When a saved game belongs to somebody who is not signed in, `open()` puts it on a shelf and the phone looks empty.
- `LookPicker { look, onChange }` (T-030), `nickname(seed)`, `t.nickname` (T-026), the rules page with `PeoplePicker` (T-075), the page `again` and the list of children (T-072), the state *Away* (T-060).

## Steps
**A. Correct a profile**
1. Contract: `ChangeKidRequest { ageBand?: 'little' | 'kid' | 'tween'; nickname?: string; avatar?: AvatarLook }` in `api.ts`, `'PATCH /v1/family/players/:id': { body: ChangeKidRequest; reply: MemberInfo }` in `routes.ts`, an example in `BODIES` of `privacy-gate.test.ts`.
2. Server: `families.changeKid(session, playerId, patch)`: family lock, `players.lockFamily`, the child (`notFound`; a grown-up: `invalid`), `give` with `profile.update`, `save(..., { tell: true })`, notice `family`. Route: access `adult`, 60 an hour by family, schemas `z.enum(['little', 'kid', 'tween'])`, `avatarSchema`. An empty body is `invalid`. Widen the type of `give`
   to `'safety.update' | 'profile.update'`.
3. **Age** stands on the rules page (`safety`), because the rules follow from it: first row *Age group* with three cards. Before a change `ask()`: *"The rules and the walking goals follow the new age. What you have set yourself stays when it is stricter."* Then load the rules again. A guest: `run({ type: 'profile.update', patch: { ageBand } }, { parent: true })`.
4. **Name and figure** stand in *Account → the child*: dice for the name, `LookPicker`, *Keep it*. Send only what has changed. The child sees it after its next sync, without a note.

**B. Play on**
5. Core, in `guest.ts`: `leaveAccount(state: PlayerState, id: string): PlayerState`, the way back of `adoptGuest`: `guest: true`, new `id`, `seeds: {}`, `purchases: 'off'`, `modes.gps: false` (steps on when no way to walk is left). Everything else stays: friends, album, bag, globe, rules, day, quests.
6. `Game.playOn(keep: () => Promise<void>)`: a new epoch, an empty queue (its commands are in the state already), owner `GUEST`, `begin(leaveAccount(...))`, **write the save, then `keep()`**, then `showSync()`. A guest already (crash in between): only `keep()`.
7. `SessionStore.playOn()`: only when `problem === 'expired'`, otherwise it rejects. `keep` clears the vault and removes `ME`; then the store is `NOBODY` again.
8. **The button**, always behind `askOnce()` (T-066): on `account` in the state `again` and on `family` in the state *Away*: *Play on without the account*. Before it one honest sentence: *"Everything on this phone stays. It no longer belongs to the family table. If you connect it again later, the game of the account counts."* Afterwards `toast`: *"Here you go on, with everybody who is here."*
9. **On the globe**: `expired` and no seed for today (`player.seeds[dayKey(clock)]`) → the quiet line where the troubles of the walk stand (`troubleOf` in `features/globe`): *"The thread to your family has come off. A grown-up can tie it on again."* → `nav.reset('family')`. Never before that day: until then everything works.
10. Tests. Core: `leaveAccount` keeps every creature, gets seeds with the first `tick`, survives `migrate`, and `adoptGuest` takes it back. Store: crash before and after the save, waiting commands are not lost, no request leaves the phone afterwards. Server: another family, a grown-up, a name that is not on the list, a child as the caller, the rules after
    a change of age. e2e: a grown-up deletes a child; the phone of the child plays on, three days later somebody is in the globe; it joins again with a code.

## Easy to get wrong
- **A guest never becomes `adult` on the rules page.** On a phone that plays as a grown-up the door opens with the face that unlocks the phone, and that may be the child's (`isKid` in `apps/mobile/src/state/index.ts`). Only the three ages for children are offered. A grown-up who has tapped wrong makes an account.
- `playOn` never runs by itself. A session can also end because somebody chose a new password, and then the family is still there.
- The globe on this phone stays where it is. Do not call `removeGlobe`.
- Say nothing about who has deleted what. The phone does not know it, and a child must not learn it from a screen.
- Creatures from an account are not `bound`. That is no hole: they become `bound` when they move into an account again.

## Done when
- [x] Section 7 of the privacy notice and texts 2 and 3 of the consent are true, line by line, on two phones.
- [x] A phone without its account still has somebody in the globe on the third day, also offline.
- [x] `docs/legal/DATA_MAP.md` needs no new line: nothing new is stored. `apps/server/README.md`, "What the app has to know", says that a grown-up may correct name, figure and age of a child.
- [x] `npm run check` is green.

## Where it stands
**Built and played, 30 December, 06:46 to 08:35 UTC.** All ten steps are there, in English and Spanish:
- **Server and rules:** `PATCH /v1/family/players/:id` (`families.changeKid`), `leaveAccount` in `packages/core/src/guest.ts`. Tests: `accounts/family.test.ts` ("the profile of a child"), `saves.test.ts` ("a phone that goes on without its account").
- **App:** `Game.playOn`, `SessionStore.playOn`; one way for both pages in `apps/mobile/src/state/play-on.ts` (sentence, grown-up, toast, globe). The age is `safety/Age.tsx`, name and figure are `account/NameAndFigure.tsx`. The sentence about the thread stands
  in Wick's place before a walk and with the troubles during it; it keeps quiet while there is something within reach.
- **Played in the browser:** `e2e/play-on.spec.ts`, seven tests, most of them with two real phones: deleted, eleventh day offline, app closed and opened, a new chair with a new code; and what a grown-up corrects arrives on the phone of the child.
  After the last repair (30 December, 10:05 UTC) all seven were green, and so were `account`, `family` and `globe`; `safety` and `pairing` were green on GitHub just before it.
  All steps of `npm run check` were green on GitHub for commit e363114 (09:21 UTC), which has every change of the app and the server from this task.

**Known, and on purpose:** a session that is over is not written down (nothing new is stored). After the app was closed, a phone without a network learns it only with its next answer from the server, and until then neither the buttons nor the thread are there. Whoever wants it
otherwise needs a line in the data map.

**Looked at by 2026-12-30-a** (30 December, from 08:27 UTC). The route on the server held against everything: a child, a stranger, a grown-up of another family, three changes and a walk of the child in the same moment, a child that is deleted meanwhile, an older age that would loosen a rule. Those are tests now. What was wrong, and is repaired with a test each:
1. **A deleted child that got a new chair at once lost everybody.** Only the way over *Play on* had been played. *Back to the table*, the large button above it, loaded the empty new player over the game, although the page says that everything is still there. Now the game moves in, unless its old player still sits at the same table (then the
   server has it, and a brother does not get the friends of his sister). A grown-up who signs in with another address finds the game again after signing out. `onlyHere` in `state/game/store.ts`.
2. **A phone that had played on for weeks and came back to its old chair lost those weeks without a word**, because `alreadyImported` was always read as "the answer got lost". Now the phone compares (`hasAll` in `replies.ts`), keeps its game (`game.left`) and says so, also when the answer comes long after signing in.
3. **Two grown-ups at the same time:** whoever chose other hair took the new name back that the other one had just given. Only what was touched is sent now.
4. The app closed in the last step of *Play on* left the name of the family on the phone. The next start clears it.
5. Correcting a child to an **older** age said "the rules follow", and no rule changed. It has its own sentence now. The question shows which age was touched, and the card is chosen at once instead of after the answer.
6. The test for "the third day" was green without *Play on*, because phones know nine days ahead since this morning. It plays the eleventh day now.
7. The page for a new account sometimes lost a touch on "back" on a slow phone (red on GitHub twice, `account.spec.ts` line 119): it counted from the page that was drawn last. Every touch is one page now, and the test touches quicker than anything is drawn.

**Seen from outside, and answered** (reviews of the app and of the rules, 07:30 and 08:08 UTC; both notes had got lost here): metres are written every two minutes instead of every 15 seconds; a move that is refused later in the background is told (`stayedOutside`); the clock that falls behind is **T-276**; the trails that `adoptGuest` leaves behind are **T-277**.
