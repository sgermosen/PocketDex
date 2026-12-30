---
id: T-067
title: Tell the app what only the server knows about an account
phase: 1
tier: sonnet
size: M
area: server
status: done
needs: []
files: [packages/core/src/api.ts, packages/core/src/routes.ts, apps/server/src/routes/family.ts, apps/server/src/routes/shop.ts, apps/server/src/services/families.ts, apps/server/src/services/orders.ts, apps/mobile/src/contracts/state.ts, apps/mobile/src/state/session/store.ts, apps/mobile/src/state/payments.ts, apps/mobile/src/state/device.ts, apps/mobile/test/session.test.ts, apps/mobile/test/payments.test.ts, apps/mobile/test/device.test.ts, apps/server/test/accounts/family.test.ts, apps/server/test/shop/orders.test.ts, docs/legal/DATA_MAP.md]
verify: npx vitest run --project server accounts/family shop/orders && npx vitest run --project mobile session payments device
parts: []
---

## Goal
Five times the server knows something that a grown-up should see, and the app cannot know it: the family is paused, a higher limit waits until tomorrow, to which address the letter went, whether the address counts as
confirmed, and that a payment was cancelled. Without this the screens of T-061, T-070, T-072, T-074 and T-075 would have to guess or stay silent. None of those tasks waits for this one; each says what it leaves out until then.

## Read first
- `packages/core/src/api.ts`: `MeResponse`. `apps/server/src/routes/family.ts`: `GET /v1/me`.
- `apps/server/src/services/families.ts`: `isVerified`, `lock`, `changeSafety` (field `raise`). `apps/server/src/services/orders.ts`: `create`, `ORDER_OPEN_MS`.
- `apps/mobile/src/state/session/store.ts`: `refresh`. `apps/mobile/src/state/payments.ts`: `buy`. `apps/mobile/src/state/device.ts`: `placeGlobe`.

## What is there already
- `GET /v1/me` answers also while an account is paused (`whileSuspended: true`), but says nothing about it. The app sets `problem: 'suspended'` only when this very route is refused with `suspended`, so **never**.
  `PlayerRow.suspended` is loaded by `players.read`.
- `emailVerified` there looks only at `accounts.verified_at`. The rest of the server uses `families.isVerified(db, playerId)`, which also accepts every address when `config.emailVerification` is `optional`. So in development the app asks for a
  confirmation that the server does not need.
- `changeSafety`: a lower monthly limit counts at once, a higher one after 24 hours (`family.raise = { cents, at }`, columns `next_cap_cents`, `next_cap_at`). No reply shows the waiting one. `lock(t, familyId)` reads the row.
- `accounts.account(db, playerId)` → `{ email, locale, verified, deleteAfter, createdAt }`, with the address in clear text. Its comment names the owner as allowed reader.
- `orders.create` marks an older unpaid order for the same thing as `expired`; a receipt that comes late for an expired order is still honoured. An order that nobody paid counts for the limit of the month for one hour. When a grown-up closes
  the payment sheet, `store().buy()` says `cancelled` and the order stays open: with a limit of 10 and two offers of 5.99 the second one is refused for an hour, although nothing was bought.
- `placeGlobe` in `device.ts` runs `run({ type: 'globe.place', flavour })` and does not look at the result. The rules allow three moves a day into another cell of 5 km (`globePlace` in `packages/core/src/rules/walking.ts`, `BALANCE.limits.globeMovesPerDay`, `dailyCap`): the fourth time the map moves and the creatures do not.

## Steps
1. `MeResponse` in `api.ts` gets three fields, with these comments:
   ```ts
   /** Own address, only for grown-ups. The phone shows it and never stores it. */
   email?: string;
   /** A higher limit of the month that waits for its 24 hours. */
   nextCap?: { cents: number; at: number };
   /** Paused by the support team. Account, export and deletion still work, everything else is refused. */
   suspended?: true;
   ```
   `MemberInfo` gets `suspended?: true` as well, filled only when a grown-up asks: when the account of a child is paused, nobody in the family sees a reason today, only the letter (T-088) tells it. `family` (T-072) shows it beside the name.
2. `GET /v1/me`: `emailVerified` from `families.isVerified` for grown-ups, still `true` for children. `email` and `nextCap` only when `session.role` is `adult` (the limit belongs to the family, so every grown-up sees it). `suspended: true` from the row of the player.
   Read `next_cap_*` with a small method in `families.ts` without locking the row.
3. New route `DELETE /v1/shop/orders/:id` → `Ok`, access `adult`, limit 60 an hour per family. It sets an own-family order with status `created` to `expired`, in one statement; any other status stays as it is and the answer is still `{ ok: true }`. An unknown id: `notFound`.
4. `payments.ts`: after `outcome.status === 'cancelled'` call it and ignore every error. Not after `pending` or `failed`.
5. `session/store.ts`: `email: string | null`, `nextCap: { cents: number; at: number } | null` (both also in `SessionStore` in `contracts/state.ts`, null for guests, children and after `logout`). `problem: 'suspended'` from the new field, null again when the pause is over.
   **Do not write `email` into the local storage**: `Known` stays as it is.
6. `device.ts`: `placeGlobe` runs the command first. Refused with `dailyCap`: it rejects with that result, before anything is written or shown. Every other refusal is no reason to stop (`notReady` = nobody plays on this phone yet). Another size, or
   the next street, has the same `flavourOf`, so the rules always allow it.
7. `docs/legal/DATA_MAP.md`: the address goes back to its owner, not kept on the phone.
8. Tests: a paused family sees `suspended` and can still export; a raised limit shows up in `/me` and disappears after 24 hours (`world.clock.advance`); a cancelled order frees the month at once, a late receipt for it is still delivered; a child gets neither
   `email` nor `nextCap`; the fourth new place is refused and globe and map are unchanged (places far apart, each with another `flavourOf`).

## Easy to get wrong
- The paused person must be able to read why nothing works. So every other route goes on answering `suspended`, only `/v1/me` explains it.
- `importRefused` must survive a refresh, as today.
- `DELETE` on an order while the store is still deciding (`pending`, for example a bank or "ask to buy"): never. It would free money that is about to be spent.
- The address must not appear in any log. `apps/server/test/http/privacy.test.ts` checks requests, not replies: look at the log line of the route yourself.

## Done when
- [x] The new tests are green, and the old ones were not changed to get there.
- [x] In the app a paused family is told so within one refresh. (The store knows it; T-060, T-070 and T-072 show it.)
- [x] `npm run check` is green, apart from the unfinished `cheer-offs.test.ts` of T-083 (30 December, 02:02 UTC: 4,219 of 4,227 tests, types, lint, looks, content and tasks green; that file is green when it runs alone).

## Where it stands
**Works:** server and app, all steps but one part of step 2, each with tests on the embedded and on a real PostgreSQL; 47 broken variants were tried, all are noticed. `DATA_MAP.md`, the guide for screens, the server README and `SECURITY.md` 3
know it.

**Played on 30 December** in the real app against the real server, on three phones: a pause is in `problem` after one refresh, and by itself when the app comes to the front; it is gone after the next refresh; only the grown-ups see the mark on a paused
child; the export works during a pause, and a login on a new phone says why nothing else does. With a limit of 10 the second offer is refused with `monthlyCap` while the store decides, and delivered after a closed sheet. The fourth place of a day is
refused, the globe stays where it was. The address is nowhere in what the browser has written down.

**Decided by the page 2026-12-29-a (30 December, 01:50 UTC):**
- `emailVerified` stays what it says: the link in the letter was opened. The part of step 2 that wanted `families.isVerified` is dropped. On a public server both answers are the same; on the server of `npm run dev` whoever builds the pages sees the
  state "not confirmed" without a second server, the old test and the sentence in T-064 stay right.
- The second box is about the app knowing it. Which page says it is written in T-060, T-070 and T-072, each of them names `useSession().problem`.

**Added afterwards:** a pause that begins while the app is open. The game store tells the session when the server answers `suspended` (`GameDeps.paused`), so `problem` is there at once and not only after the next start; the live line stays closed while the
session has expired or the account is paused (`start.ts`). `GET /v1/family/players/:id/safety` shows a raised limit from its first second, as `/v1/me` does. `duringChange` in the tests no longer waits for ever when its own statement is wrong.

**Decisions** (each with its reason):
- `families.info(db, familyId, reader = 'kid')`: who asks decides whether `MemberInfo.suspended` is filled. The default is the careful one, so that a forgotten argument never tells a child about somebody else.
- `families.read(db, id)` is `lock` without the lock: both share the one place that knows when a raise is due. `safety` in `GET /v1/me` takes the money from there as well: otherwise the same reply would say "nothing waits any more" and
  still show the old limit, until the job of the next five minutes has run.
- `DELETE /v1/shop/orders/:id` needs no proof of the genuine app: the worst that a forged call can do is to give back an order that nobody has paid, and a late receipt is honoured all the same.
- Whoever signs in while the account is paused still gets the refusal `suspended` from `login` and `pair`, as before, but `refresh` now runs all the same: so `problem`, the family and the address are there at once, and the page can offer export and
  deletion. Without that the store would say "signed in, no problem, address not confirmed" until the app comes to the front the next time.
- `buy` does not wait for `DELETE`: whoever has closed the sheet shall not look at a turning wheel for up to 15 seconds. But the next `buy` waits for it before it orders, otherwise the second offer would be refused with `monthlyCap` after all.
- `show()` clears `email` and `nextCap`: on a phone whose session has expired somebody else may sign in, a child for example, while the network is bad.
- `logout` now also sends what waits when `problem` is `importRefused`. It skipped that for every problem, so somebody who had seen that note lost the last minutes. Small, in the same file, with a test.
- No questions of children are fetched during a pause: the server refuses them, and the refresh would fail as a whole.
