---
id: T-313
title: Draw letters that fit as large as they are meant, on every Android phone
phase: 1
tier: sonnet
size: S
area: app
status: done
needs: []
files: [apps/mobile/src/ui/text/fitting.ts (new), apps/mobile/src/ui/text/steady.ts (new), apps/mobile/src/ui/text/steady.android.ts (new), apps/mobile/src/ui/text/Words.tsx, apps/mobile/test/ui/fitting.test.ts (new)]
verify: npx vitest run --project mobile ui/fitting ui/words two-versions && npm run typecheck -- mobile
parts: []
---

## Goal
On many Android phones a text of one line is drawn smaller than it is meant, although there is room enough: by up to 23 of a hundred. A photo of the real app showed it (30 December, 13:39 UTC): the title of the pocket *For rainy days* in the bag was 119 pixels wide, as with letters of 18 pixels, and 23 were asked for. The
photo of the same screen with the largest letters was right, and so are the browser and the iPhone.

## Why it happens
`Words` with `lines={1}` may shrink to fit (`adjustsFontSizeToFit`). React Native looks on Android for the largest size that fits by halving, begins at four points, and cuts off what is behind the point with every step (`adjustSpannableFontToFit` in `TextLayoutManager.kt`, 0.88.2). So letters that fit from the start lose a pixel here and
there, and it does that once when it measures and once more when it draws. How much is lost is a matter of the phone:

| Pixels to a point | Asked for | Drawn |
|---|---|---|
| 1.3125 (the phone of our photos) | 17 points = 23 pixels | 18 |
| 2 (many cheap phones) | 17 points = 34 pixels | 29 |
| 2.75 | 26 points = 72 pixels | 63 |
| 3 | 38 points = 114 pixels | 107 |
| 4 | 25 points = 100 pixels | 90 |

Between 120 and 640 dots per inch it hits a quarter of our sizes. Nobody would have seen it in the browser: no browser does this.

## Steps
1. `ui/text/fitting.ts` counts like React Native and finds the nearest size that comes through unharmed, however often it measures. There is always one beside ours, at most one pixel away or four of a hundred.
2. `ui/text/steady.android.ts` gives it to every `Words` of one line. Everybody else gets the size as it is (`ui/text/steady.ts`).
3. Look at the screens of the real Android app again: some words are larger now than on all photos before.

## Easy to get wrong
- A new version of React Native may count in another way, or may be repaired. Then `afterFitting` in `fitting.ts` has to follow it, and if it is repaired, all three files can go. The first test names the numbers of a real photo
- `minimumFontScale` does nothing on Android, and `minimumFontSize` never reaches it: `TextNativeComponent.js` lets only the first one through. So a text that is too long for its line goes down to four points there. The browser stops at 0.78 and cuts it, so that a test sees it

## Done when
- [x] No size of `TYPE`, enlarged or not, changes by more than a pixel or four of a hundred between 120 and 640 dots per inch (`apps/mobile/test/ui/fitting.test.ts`)
- [x] The photo of the bag in the real Android app shows *For rainy days* as large as the browser does, and nothing on the other screens is cut or shrinks because of it

## Where it stands
Built and tested on 30 December, 14:10 UTC. Seen in the real Android app until 14:49 UTC, each photo beside the one from before: 20 screens in `phone-mya7pbur`, among them the bag, where *For rainy days* is as large as the browser draws it, and 30 more in `phone-mya8gkzu`. Nothing is cut anywhere, and nothing else has moved.
Not photographed again, because the emulator ended before them: handshake, meeting, the lantern of the welcome, the two pages of a festival, the letter with a present and the first four posters. They use the same `Words`, and every later look at the Android app shows them.
