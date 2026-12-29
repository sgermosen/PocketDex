---
id: T-161
title: Ask the phone for the age signal, only where a law wants it
phase: 5
tier: opus
size: L
area: app
status: open
needs: [T-003, T-079]
files: [apps/mobile/modules/age-signal/* (new), apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/age-signal.ts (new), apps/mobile/src/services/harness/age-signal.ts (new), apps/mobile/src/services/assemble.ts, apps/mobile/src/state/session/store.ts, apps/mobile/privacy-rules.json, apps/server/src/routes/shop.ts, apps/server/src/services/farewell.ts, docs/COMPLIANCE.md, docs/legal/en/*, docs/legal/es/*]
verify: npx vitest run --project mobile age-signal && npx vitest run --project server shop/ && npm run privacy:check
parts: []
---

## Goal
Texas (since June 2026), California (from 1 January 2027), Utah, Louisiana and Brazil want an app to ask the phone how old its user is, and to stop when a parent takes a permission back in the store (gap G14 of [COMPLIANCE](../docs/COMPLIANCE.md#43-united-states)). **The game is not offered in these places until this task
is done and a lawyer has answered L2 and L6.** Do not begin before the owner says that the USA or Brazil shall open.

## Read first
- `docs/research/02-child-privacy-and-store-policy.md`: the dates and what each store offers. It was written in December 2026: **read the pages of Apple and Google again on the day you begin**, names and rules change every few months.
- `docs/COMPLIANCE.md` 4.3, 4.4 and questions L2, L6 in section 9. `docs/adr/003-position-stays-on-the-phone.md` for the spirit: what we do not know, nobody can take from us.
- `apps/mobile/src/services/phone/integrity.ts` and its harness version: the pattern of a service of the phone.
- `apps/server/src/routes/shop.ts`: `POST /v1/store/apple/notifications` with its check of the signature.

## Steps
1. **A small module of our own** in `apps/mobile/modules/age-signal` (Swift and Kotlin), no library of somebody else. Apple: the framework for the declared age range. Google: the age signals of Play. House rule 5: write into `privacy-rules.json` what each of them sends and why.
2. **No list of regions.** Ask the system first whether a law wants the question here; where it does not, the question is never asked and nothing is noted.
3. `services.ageSignal.ask(): Promise<'child' | 'teen' | 'adult' | 'unknown' | 'notNeeded'>`, once after the installation and once a year, never in the middle of a game. A refusal is `unknown`, and the game goes on.
4. **What follows from the answer.** We treat every player as a child already, so almost nothing: with `child` or `teen` this phone cannot make an account of a grown-up (the page says what `notAdult` says today) and the door to the grown-ups' room asks for the account of the family, not for the face that unlocks the phone.
5. The answer stays in the secure storage of the phone. It is not sent, not in the diary, not in the export. A test of the privacy gate proves it.
6. **A parent takes the permission back in the store.** The store tells the server. Find the family by the purchase that belongs to the notice; if there is none, there is nothing to do. Otherwise treat it like a consent that was taken back (T-079): the letter, the time to think, the deletion.
7. Notice, data map and store forms in both languages, with a new version of the privacy notice. Close G14.

## Easy to get wrong
- Receiving the signal counts as *knowing* the age. So never ask where no law wants it.
- Never write the answer next to a player on the server, not even as "adult: yes".
- The signals of Google exist only in an app that came from Google Play: a build on a test phone always answers `unknown`.

## Done when
- [ ] A lawyer has answered L2 and L6 in writing, and the answer stands in COMPLIANCE section 9
- [ ] On a phone of a place without such a law the question is never asked (test with the harness version)
- [ ] The answer never leaves the phone (test of the privacy gate)
- [ ] A notice from the store ends in the same letter as a consent that was taken back
- [ ] COMPLIANCE, DATA_MAP, STORE_FORMS and AGE_RATING say what is built
