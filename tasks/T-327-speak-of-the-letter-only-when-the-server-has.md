---
id: T-327
title: Speak of the letter only when the server has said who signed in
phase: 2
tier: sonnet
size: S
area: app
status: open
needs: []
files: [apps/mobile/src/state/letter-waits.ts (new), apps/mobile/src/state/session/store.ts, apps/mobile/src/features/store/store.ts, apps/mobile/src/features/store/FamilyStoreScreen.tsx, apps/mobile/src/features/safety/Ways.tsx, apps/mobile/src/features/safety/Money.tsx, apps/mobile/src/features/friends/FindFriend.tsx, apps/mobile/src/features/account/account.ts, apps/mobile/src/features/account/Manage.tsx, apps/mobile/src/features/parents/doors.ts, apps/mobile/src/features/pairing/pairing.ts, apps/mobile/test/letter-waits.test.ts (new), apps/mobile/test/session.test.ts, apps/mobile/test/features/store.test.ts, e2e/account.spec.ts]
verify: npx vitest run --project mobile letter-waits session store account parents pairing && npm run e2e -- account -g "signing in"
parts: []
---

## Goal
A parent signs in while the network is bad: the login still gets through, the answer to `GET /v1/me` right after it takes long or gets lost. Until the phone notices that the network is back, or the game comes to the front again (`news()` in `state/start.ts`), some pages say
*Confirm your email address first. The link is in the letter that we sent you*, although the address was confirmed months ago. That parent looks for a letter that nobody has sent, and thinks that something is wrong with the account.

## What is there already
- `enter()` in `apps/mobile/src/state/session/store.ts` says `signedIn` first (`show()`) and asks who that is afterwards. A lost answer is swallowed on purpose: whoever has signed in is in. Until the answer has come, `emailVerified` is `false`, which also means "not confirmed". `family` is `null` for so long, and that tells the two apart
- Four places know this already and ask for the family as well (T-061, T-316): `page()` in `features/account/account.ts`, `newsOf()` in `features/parents/doors.ts`, `pairStep()` in `features/pairing/pairing.ts`, and the row of the letter in `features/account/Manage.tsx`
- Four do not: `door()` in `features/store/store.ts` (its page asks again every ten seconds, so it heals), `setLiveMap()` in `features/safety/Ways.tsx`, `switchOn()` in `features/safety/Money.tsx`, and `at` in `features/friends/FindFriend.tsx`. Found by reading, not seen in the game yet
- **None of this is a hole:** the server refuses by itself whatever needs a confirmed address (`needVerified()` in `apps/server/src/services/families.ts`, `orders.ts`, `friends.ts`, `approvals.ts`), and all of these pages can already say what it has refused

## Steps
1. `state/letter-waits.ts`: one small function, `letterWaits({ status, role, family, emailVerified })`. True only for a grown-up whose family is known and whose address is not confirmed. All eight places take it, and none of them asks `emailVerified` alone any more.
2. While nobody knows it: the store shows what it shows while it waits for its shelves (`Inside` in `FamilyStoreScreen.tsx`: one moment, or the sleeping postman with *Try again*), but no price before the answer is there. The two switches and *Find a friend* go on, and the server decides.
3. The other half of the same fault: a session is over (`problem: 'expired'`), and **somebody else** signs in on this phone. `show()` forgets the address and the higher limit of the one before, but not `family`, `friendCode`, `emailVerified`, `deleteAfter` and `approvals`, and `ME` stays in the storage. If the answer is
   lost, they see the names of another family, and the function of step 1 answers for the wrong person. Forget all of it when `playerId` is another one. **Only then:** the same parent who comes back with a new password is led to the page of their child again, and for that the family has to stay (T-316).

## Done when
- [ ] A unit test asks `letterWaits` for a guest, a child, a grown-up of whom nothing is known yet, one with and one without a confirmed address
- [ ] `test/session.test.ts`: after `expired()` somebody else signs in and the answer is lost: nothing of the family before is left, in memory or in the storage. When the same person comes back, all of it is still there. Copy `are not shown to the next one who signs in here`
- [ ] In the browser: a grown-up with a confirmed address signs in and the answer is lost. The store, the live map in the rules, the switch for purchases and *Find a friend* do not speak of a letter, and with the network back everything is as usual. `signing in: what happens to the game of a guest...` in `e2e/account.spec.ts` shows how to hold back `/v1/me`
- [ ] You have looked at the store in that moment, in both languages

## Where it stands
Not begun. Found on 30 December 2026 while T-316 was played on a slow network.
