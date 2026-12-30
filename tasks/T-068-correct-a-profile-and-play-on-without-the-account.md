---
id: T-068
title: Let a grown-up correct the profile of a child, and let a phone play on when the account is gone
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 06:43
by: 2026-12-30-a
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
- Only a guest makes its own `seeds`. An account gets them from the server, for yesterday, today and the next two days.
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
- [ ] Section 7 of the privacy notice and texts 2 and 3 of the consent are true, line by line, on two phones.
- [ ] A phone without its account still has somebody in the globe on the third day, also offline.
- [ ] `docs/legal/DATA_MAP.md` needs no new line: nothing new is stored. `apps/server/README.md`, "What the app has to know", says that a grown-up may correct name, figure and age of a child.
- [ ] `npm run check` is green.

## Where it stands
**Built, 30 December, from 06:46 UTC.** Every step is there: route and service with tests, `leaveAccount`, `Game.playOn`, `SessionStore.playOn`, the age on the rules page (`safety/Age.tsx`), name and figure (`account/NameAndFigure.tsx`), the button on both pages
(one way for both: `apps/mobile/src/state/play-on.ts`), the sentence about the thread on the globe, the sentence after a refused sign-in, English and Spanish, `e2e/play-on.spec.ts`.
**What comes next:** the first run of `e2e/play-on.spec.ts` on GitHub, a look at its pictures, then `account`, `safety`, `family` and `globe` again, because their pages have one thing more now.

## Seen from outside
**From the review of the app (30 December, 07:30 UTC). Small, and no reason to keep this task open: it is only here because `state/game/store.ts` belongs to it.** After a year of daily play a save has 748 KB (played with the real rules: 3209 friends, 704 KB of it are theirs). During a walk the whole of it is written every 15 seconds: 88 MB in half an hour, and a
moment every 15 seconds in which a cheap phone draws nothing. Nobody needs that: `settle()` saves when the app leaves the front, and whatever is not a step or a tick is kept after one second. So one number is enough: `saveWalk: 2 * 60_000` in `SOON`, with the comment *"Only metres wait that long. Whoever leaves the app has them kept at once, and a crash costs two
minutes of a walk at most."* Test: walk for five minutes in steps of a few seconds, and the storage was written three times at most; `settle()` in between keeps the last metre.
A full phone needs nothing here: whoever writes in vain is heard by `services/shared/room-left.ts`, and `saver` tries again as before.

**Seen from outside** (2026-12-30-a, 08:08 UTC, review of the rules; its repairs stand in the journal under *Decided, and why*):
1. A phone knows the seeds of the next **nine** days now, not of two, and commands older than seven days count when they cannot have been played before. So a sentence above (*yesterday, today and the next two days*) is old, and the tests *on the third day* and *three days later* would be green without `playOn`: they need the eleventh day
2. When an import is refused later, in the background, nobody is told: the game store needs a hook that sets `problem: 'importRefused'` in the session. Nothing is lost since today, the phone keeps the game (`game.left`)
3. A clock that fell **behind** without network (an empty battery) still loses all meetings after the first eight. In `talk()` of `state/game/store.ts`: `const asked = deps.now()` before the first empty letter, `const jump = deps.now() - asked` after its answer; when `jump > MINUTE`, move the waiting commands that were made since then later by `jump`, the
   counterpart of `noLaterThan` in `queue.ts`
4. `adoptGuest` drops trails, also the trail of a legend from a finished family jar (`packages/core/src/guest.ts`)
