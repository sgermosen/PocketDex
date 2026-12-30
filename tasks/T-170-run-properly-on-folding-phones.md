---
id: T-170
title: Run properly on folding phones, tablets and Android 17
phase: 5
tier: sonnet
size: L
area: app
status: open
needs: [T-099, T-113, T-322]
files: [apps/mobile/app.config.ts, apps/mobile/plugins/family-game.ts, apps/mobile/src/ui/*, apps/mobile/src/stage/*, .github/workflows/native.yml, apps/mobile/privacy-rules.json, docs/store/PICTURES.md, docs/ROADMAP.md, docs/DEPLOYMENT.md]
verify: npm run typecheck -- mobile && npx vitest run --project mobile && npm run e2e -- fold
parts: []
---

## Goal
From **August 2027** Google takes new versions of a game only if they run properly on folding phones and large screens, and only with Android 17 as target. From **April 2027** the store page wants three pictures from a folding phone. Whoever misses the date cannot send a repair any more, not even an urgent one.

## Read first
- The row "Folding phones and large screens" in `docs/ROADMAP.md` 5 and its sources R1 and R2. **Read both again first**: dates of Google move
- "Rules with a date" in `docs/DEPLOYMENT.md`; step 9 of T-113 (which pictures exist)

## What is there already
- The app is upright only, and that may stay: on a wide screen the system then shows borders, or we show our own
- In a browser every size can be tried: `viewport` in `e2e/playwright.config.ts`
- `native.yml` builds for the current target. `privacy-rules.json` names it after T-099

## Steps
0. Steps 1 and 2 are being done earlier, in [T-322](T-322-look-right-on-a-tablet-and-on-a-phone.md): read what it says under *Where it stands*, and look only at what has come since then.
1. **Sizes in the browser**: `e2e/fold.spec.ts` plays sign-up, globe, encounter, album and settings in 673 × 841 (unfolded), 800 × 1280 (tablet) and 344 × 882 (folded). Look at every picture. A picture that is too wide gets a frame of paper in the middle, never stretched letters.
2. **Folding in the middle of something**: the size changes while the test draws a ribbon, plays a Cheer-Off and has a half-filled form open. Nothing starts again, nothing typed is lost. On Android this must not restart the activity: `configChanges` in the finished manifest.
3. **Android 17**: raise the target, read the list "behavior changes: apps targeting" of that version, write down for each point whether it concerns us. New questions of the system or new permissions: `docs/legal/STORE_FORMS.md` and the list of permissions.
4. **The AR library and React Native** have to allow it: look at their versions first. If they do not, that is the first problem and belongs into the journal in the same hour.
5. **The three store pictures** with the command of T-113, one more size.
6. `docs/ROADMAP.md`: take the row out. `docs/DEPLOYMENT.md`: the date is met.
7. **A person** with one real folding phone: walk, fold, unfold, camera, the real room.

## Easy to get wrong
- Start in May at the latest: an update of React Native comes with it, and that is never a small thing
- Touch areas grow with the screen, distances for a child's thumb do not: buttons stay at the lower edge, within reach
- An inner screen has a second camera. The real room uses the one on the back

## Done when
- [ ] The pictures of all sizes were looked at in both languages
- [ ] A build with the new target passes `native.yml` and is on Google's internal track without a warning
- [ ] Step 7 has a filled column in the sheet, or the task says that it waits for a phone

**Seen from outside** (2026-12-29-a, 10:53 UTC, from the builder of T-061): `ui/surfaces/Row.tsx` looks the same on a tablet as on a phone, only wider. And three pages draw the same sheet of paper themselves, each with an own `Leaf` (account, pairing, place of the globe): whoever gives them their width on a folded phone can make one piece of the kit of them.
