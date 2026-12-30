---
id: T-064
title: Lay the common ground of the family screens
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021]
files: [packages/i18n/src/en/problems.ts (new), packages/i18n/src/es/problems.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, apps/mobile/src/ui/text/problem.ts (new), apps/mobile/src/ui/game/PeoplePicker.tsx (new), apps/mobile/src/ui/index.ts, apps/mobile/src/state/people.ts (new), apps/mobile/src/contracts/nav.ts, apps/mobile/src/features/gallery/pages/Pieces.tsx, apps/mobile/test/ui/problem.test.ts (new), apps/mobile/test/people.test.ts (new), e2e/support/family.ts, e2e/family-phones.spec.ts]
verify: npx vitest run --project mobile ui/problem people && npx vitest run --project i18n && npm run e2e -- family-phones
parts: []
---

## Goal
The family screens (T-060 to T-063, T-070, T-072, T-074, T-075) talk to the server, choose people and need phones with an account in their tests. Features never import each other, so what they
share is built once, here, before they start: words for everything that a server can refuse, a row of faces to choose from, and test phones that live in the right time.

## Read first
- `packages/core/src/api.ts`: `API_ERROR_CODES` with a comment for each code, `FriendInfo`, `MemberInfo`.
- `apps/mobile/src/contracts/services.ts`: `NetError` (`code`, `status`, `retryAfter` in seconds), `NetService.call`.
- `packages/i18n/src/en/common.ts`, group `error`: one text for every `GameErrorCode`. Nothing is there yet for the codes of the server.
- `e2e/support/family.ts`: `signUp`, `joinAsGrownUp`, `addKid`, `pair`. `e2e/family-phones.spec.ts`: how they are used. `e2e/support/game.ts`: `open` sets the clock of the phone.

## What is there already
- `services.net.call(route, { body, params, query })` rejects with a `NetError`. Codes that the phone makes itself: `offline`, `timeout`, `badReply`, `clockWrong`, `http<status>` such as `http502`.
- `useGame.getState().run(...)` returns `{ ok: false, error, message }`. `message` is English and for developers: it never reaches a screen.
- `useSession`: `family: FamilyInfo | null`, `playerId`, `status: 'guest' | 'signedIn'`, `problem: null | 'expired' | 'suspended' | 'importRefused'`.
- `services.realtime.listen((message) => ...)` returns a function that stops it. `{ t: 'notify', topic: 'friend' }` says that a friendship changed. The line `/v1/ws` does not exist yet (see the server
  tasks from T-080 on), so every list also loads when its screen opens and when `useInFront()` (`apps/mobile/src/nav/index.ts`) becomes true again.
- `KeeperMedallion{avatar, size, label}`, `Card{selected, label, onPress}`, `Icon`, `Words` in `apps/mobile/src/ui/index.ts`.

## Steps
1. **`problems.ts`** in both languages (`export const problems = { ... } as const;`), plus one import and one name in `src/en/index.ts` and `src/es/index.ts`, in alphabetical order. Calm, one or two
   short sentences, never blame, never a code in the text. The meaning of each key (write it warm and exact, English and Spanish):
   | Key | Says |
   |---|---|
   | `offline`, `timeout` | The postman is asleep. Try again when there is a connection |
   | `slowDown`, `busy` | A lot at once. Wait {time} and try again. Without a time: in a moment |
   | `notFound`, `conflict` | It is not there any more · It has changed in the meantime, here is how it looks now |
   | `session`, `suspended`, `importRefused` | This phone is not connected with the family any more, everything on it is kept · The support team has paused this family, write to {email} · The game of this phone could not move into the account. The account plays on with its own |
   | `clockWrong`, `clock` | The clock of the phone is wrong. Switch on "set automatically" |
   | `signature`, `replay`, `integrity`, `challenge`, `work` | This phone could not show that it is the real app. Close the app, open it, try again (one shared key `notGenuine`) |
   | `credentials`, `notAdult`, `emailTaken`, `weakPassword`, `emailUnverified` | Address or password is not right · Only a grown-up can open a family account · This address cannot be used, perhaps it already has an account · Too easy to guess, take a longer one · Confirm the address first, the link is in our mail |
   | `code`, `familyFull` | This code is not right or too old, a code works for ten minutes · No free chair: four grown-ups and eight children |
   | `purchasesOff`, `monthlyCap`, `offerUnavailable` | Purchases are switched off, the switch is in Rules · That is more than your limit for this month · Not on sale right now, or you already have it |
   | `receiptRefused`, `receiptUsed`, `receiptPending` | The store does not confirm this payment. If it took money, write to {email} · the same · The store is still checking, it arrives by itself |
   | `guest` | This needs a family account. A grown-up can make one |
2. **`problemText(t: Translator, error: unknown): string`** in `src/ui/text/problem.ts`. Takes a `NetError`, a failed `Result` or a bare code. Order: a small table for shared texts (`replay` to
   `notGenuine`), then `problems.<code>`, then `common.error.<code>`, then `common.network.problem` for `http5..`, `internal`, `badReply`, `tooLarge` and `privacy`, else `common.error.unknown`.
   `busy` with status 503 is the server; with any other status it is the `busy` of the rules (too many open questions), so `common.error.busy`. `notFound` of the server is `problems.notFound`.
   Fill in `{time}` with `t.duration(retryAfter * 1000)` and `{email}` with `supportEmail` of `brand.json`. Export it from `src/ui/index.ts`.
3. **`src/state/people.ts`**:
   `peopleOf(family, me, friends): Person[]` (pure) with `Person = { playerId; nickname; avatar: AvatarLook; family: boolean }`: first the members of the family without me, then rows of `friends`
   with `family === false && status === 'friend'`, nobody twice. So it does not matter whether the server also lists the family in `GET /v1/friends`.
   `useFriends(): { friends: readonly FriendInfo[]; state: 'loading' | 'ready' | 'problem'; error: unknown; again(): void }`: calls `GET /v1/friends` when the screen opens, comes to the front or
   hears topic `friend`. A guest and an answer `notFound` with status 404 (the route is not built yet, T-080) give `ready` and an empty list. While it loads again the old list stays visible.
4. **`PeoplePicker{ people, value, onChange, label, testID }`**: medallions of 96 dp in rows of three, the name below, the chosen one with a ring **and** `sign-check`. One person alone is chosen at
   once. Works with a screen reader (role `radio` in a `radiogroup`). Show it on the gallery page `Pieces` in three states: one person, five, chosen.
   `Person.nickname` stays the English pair that is stored; what people see is `t.nickname(name)` (T-026; until it exists show the pair). `peopleOf` keeps the order of the lists, so nothing has to be sorted by a name.
5. **Test phones in the real time.** `game.open()` sets the clock to a day in May, and the server refuses commands that are older than seven days (`BALANCE.trust.maxAgeMs`,
   `apps/server/src/services/guard.ts`). So everything that a phone does after it has an account is thrown away in silence. Add to `e2e/support/family.ts`
   ```ts
   /** Phones with an account live in the real time. It is always about three in the afternoon where a pretend phone lives. */
   export const inRealTime = (game: Game): Promise<void> =>
     game.do((g) => g.setTime(new Date(Date.now() + g.services.clock.tz() * 60_000).toISOString()));
   ```
   and call it first in `signUp`, `pair` and for the second phone in `joinAsGrownUp`. Give `signUp` the option `{ confirmed = true }`: `false` leaves the letter unopened.
6. Prove it in `e2e/family-phones.spec.ts`: after `signUp` the phone runs `{ type: 'flag', key: 'ui:test', value: 1 }`, `await g.save()`, and `GET /v1/player` answers with that flag.
7. `apps/mobile/src/contracts/nav.ts`: give `account` one more parameter, `code?: string`. A second grown-up registers with the code of an invitation. T-061 sends it, T-072 reads it.
8. Tests: every code of `API_ERROR_CODES` and the codes of the phone get a text in both languages, and none of them contains the code or the English `message`; `peopleOf` as described.

## Easy to get wrong
- "We keep it and send it later" is true for commands of the game (they wait in the queue), but not for calls such as gifts, answers or codes. Never promise it for those.
- Never write about money that it "was not taken" when nobody knows it.
- The word check of `packages/i18n/test/texts.test.ts` refuses words of hurry and guilt.
- The test server is as strict as the real one: without the letter there is no child, no code and no purchase (`EMAIL_VERIFICATION: 'required'` in `e2e/support/stand.mjs`). `confirmed: false` is worth having, because
  the screens have to show the state in between. A server started with `npm run dev` is not strict, but `GET /v1/me` says `emailVerified: false` there as well until the link was opened.

## Done when
- [x] The three `verify` commands are green, and `npm run check` too.
- [x] The gallery page shows the picker, and it looks right in both languages and with big letters.
- [x] No other file contains a sentence about a server error.

## Where it stands
**Finished.** The three `verify` commands were green on 30 December.

What is there: words for everything that a server or the phone can refuse and `problemText`; `useFriends`, `peopleOf` and, for other lists, `createLoaded` with `useLoaded`; `PeoplePicker`; test phones in the real time
(`inRealTime`, `signUp(game, { confirmed: false })`, `confirm`); `account { step, code }`. How to use them: [ADD_A_SCREEN.md](../docs/guides/ADD_A_SCREEN.md), sections 7, 9, 13 and 15.

Tried by a second pair of eyes on 30 December with two families on three phones against the real server: the question of another family appears on a page that nobody touches, the yes on both sides, a friendship that ended while
the live line was closed is gone as soon as it is open again, without a network the old list stays beside the words of the postman, and it loads by itself when the network is back. The faces were looked at in both languages, three
sizes and letters of 1, 1.3 and 1.7.

Decisions, each with its reason:
- **`{time}` is "a moment" below one minute and days above two days.** `t.duration` knows only minutes and hours: *"Wait 1 min"* for two seconds and *"Wait 168 h"* for a week would both be odd.
- **`busy` is the server only with status 503.** Without a status it comes from the rules (too many open questions) and says something else, as the steps ask for it. A failed `Result` therefore always speaks with `common.error`.
- **Friend codes have their own words in T-062.** `problems.code` speaks about codes of a family, which work for ten minutes. A friend code never gets old.
- **"A grown-up can write to {email}"** and not "Write to us": children read these sentences, too.
- **"App store" and not "store".** A child knows a store with shelves, and in Spanish *la tienda* is the one of the game.
- **`state/people.ts` is the one place to import from, the parts without React lie beside it** (`state/loaded.ts`, `state/people-of.ts`). The hook needs `nav/`, and with it React Native, which no unit test can load.
  `state/index.ts` does not export it, because `nav/` imports `state/`.
- **Friends are one list for all screens, and `createLoaded` makes more of them.** Gifts and trades (T-074, T-075) need the same three states. The newest question wins, so a slow old answer never replaces a new one, and a
  list belongs to one player: after a change of the account nobody sees the friends of somebody else.
- **It also loads when the connection or the app comes back**, not only when a screen opens, **and on the topic `state`**: the server says it whenever the live line has opened again, and nobody repeats what happened while it was closed.
- **`PeoplePicker` takes everything that has `playerId`, `nickname` and `avatar`**, so T-070, T-074 and T-075 pass `family.members` as they are.
- **Big letters bring two faces of 116 into a row instead of three of 96.** Three columns cannot hold *Escarabajo* in letters that are one and a half times as large (`ui/game/people-row.ts`).
- **The chosen face gets the ring in the place of its own, and rises.** A ring around the ring looked like two medals.
- **States of controls are `aria-checked` and `aria-selected` now** (`PeoplePicker`, and with one line each `Toggle`, `Segmented`, `TabBar`, `LookPicker`). The phone knows both ways, the browser of the tests only this one: until now
  no test could see whether a switch was on.
- **`confirm(game, email)` is exported**, because the screens of T-060 to T-062 have to show what stands between the letter and the link.

**Looked at by 2026-12-30-a** (30 December, 02:55 UTC), who did not build it. Every line of `problem.ts`, `people.ts`, `people-of.ts`, `loaded.ts`, `use-loaded.ts`, `PeoplePicker.tsx`, the words in both languages and the helpers for the tests was
read with the question what could go wrong: late answers, a second player on the phone, a server that does not know the list yet, a list with one person, a code that nobody has words for. Nothing had to be repaired.
GitHub ran everything at `a2a0556` (run 52661397443): `family-phones` is green, and of `npm run check` only two tests of others were red (`features/rules` because of T-049, repaired since, and `accounts/unconfirmed` of T-078).
For whoever builds on it: `value` of the picker may name somebody who has left the list meanwhile. The server refuses that with `notFound`; the screen should then forget the choice.
