---
id: T-300
title: Let words stand in the middle of their buttons on an iPhone, too
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 13:43
by: 2026-12-30-a
needs: []
files: [tools/fonts.ts (new), apps/mobile/test/ui/fonts.test.ts (new), apps/mobile/assets/fonts/* (new), apps/mobile/src/ui/theme/fonts.ts (new), apps/mobile/src/ui/theme/fonts.ios.ts (new), apps/mobile/src/ui/theme/type.ts, apps/mobile/src/ui/theme/letters.ts, apps/mobile/src/ui/theme/letters.native.ts, apps/mobile/src/ui/text/LegalLine.tsx, apps/mobile/src/features/place-globe/letters.ts]
verify: npx vitest run --project mobile two-versions ui && npm run typecheck -- mobile
parts: []
---

## Goal
In the real iPhone app every title, button and number stands three to five points too high, and Spanish titles lose what is above their capital letters: of the accent of *Álbum* only its foot is left. Nobody sees it in the browser or on Android. It was found on 30 December (T-104 and T-224,
*Seen from outside*) and lay in two finished tasks, where nobody would have done it.

## Why it happens
Baloo 2 asks for lines of 1.6 times its size, because it writes Hindi as well. All our lines are lower. Browsers and Android put the letters into the middle of a lower line, but React Native on an iPhone does that only when the line is at least as high as the font asks for
(`RCTApplyBaselineOffsetForRange` in `RCTAttributedTextUtils.mm`), and nothing is drawn outside of the box of a text.

| Line of `ui/theme/type.ts` | Feet of the letters on the iPhone, before | Where they belong | Of the *Á* was cut off |
|---|---|---|---|
| `display` 38 / 44 | 24.1 | 32.5 | 8.2 points |
| `title` 26 / 32 | 18.4 | 23.2 | 3.5 |
| `heading` 21 / 27 | 16.0 | 19.3 | 1.6 |
| `button` 20 / 26 | 15.5 | 18.5 | 1.3 |
| `buttonBig` 25 / 31 | 17.9 | 22.4 | 3.1 |

## Steps
1. `tools/fonts.ts` writes the same fonts once more for the iPhone, asking for a line of their own size. As much goes away above as below, so the middle stays where Android and browsers have it. Only 24 bytes of a file change.
2. `ui/theme/fonts.ios.ts` loads them; everybody else keeps `ui/theme/fonts.ts`. A finished Android app that gets only a new bundle has no new files, so its photos would have lost their letters until the next native build.
3. An iPhone slants no letters by itself: the slanted words of the legal texts get `Nunito-SemiBoldItalic` there.

## Easy to get wrong
- Not in `Words.tsx` with `paddingTop` and a negative margin: it works, but every margin and every coloured box of thirty screens would have to know about it
- A new version of `@expo-google-fonts` needs `npx tsx tools/fonts.ts` once more; `apps/mobile/test/ui/fonts.test.ts` says so
- The fonts may be changed and passed on (SIL Open Font License, no reserved name), but their licence has to lie beside them

## Done when
- [x] The copies are those of the packages with lower lines, no line of `TYPE` is lower than what they ask for, and no accent sticks out of its line (`apps/mobile/test/ui/fonts.test.ts`)
- [ ] In photos of the real iPhone app the words of buttons, titles and pills stand where they stand on Android, and *Álbum* has its whole accent
- [x] Slanted words are slanted there

## Where it stands
Built on 30 December, 13:50 UTC. The very next step: photos of the real iPhone app (`npm run look -- iphone -g "without 3D: …"`), measured against those from before.

**(30 December, 14:13 UTC)** Two looks at the same flat screens of the real iPhone app are on their way: `iphone-mya680pm` with the letters from before, `iphone-mya771ja` with the new ones. Put both side by side: titles, buttons, numbers in pills, *Álbum* with its accent, the slanted words in `screen-legal`, welcome and games.
`node tools/look.mjs --answer <name>` brings them.

**(30 December, 14:20 UTC)** `iphone-mya680pm` is back with 28 of 60 screens, all looked at: apart from the words that stand too high in titles, buttons and pills they are right, *grown-ups* stays whole, and U+2060 leaves neither box nor gap on an iPhone. It had no time for the rest, because `parade.ts` waited 75 seconds for a 3D picture that "without 3D" does not have. Repaired.
The other 38 screens are asked for with the new letters (`iphone-mya81cak`). The very first photo of a simulator came so late that it showed the next screen; it takes one for nobody first now.

**(30 December, 14:43 UTC) The repair works on the real iPhone app.** `iphone-mya771ja` is back with the same 27 screens in the new letters, laid side by side with the old ones: titles stand in the middle of their ribbons, words in the middle of their buttons, numbers and prices beside their pictures, as on Android (the sign *Cozy Hollow* is one point lower there than on Android). *For the grown-up who reads along* is slanted in `screen-legal`. Nothing else has moved.
Missing: *Álbum* in Spanish, the welcome, the games and the rest of the screens. They come with `iphone-mya8lydk`, sent again at 14:35 UTC because GitHub had no Mac for the first one.

**(30 December, 15:06 UTC)** `iphone-mya8lydk` is back, looked at: nine more screens are right (trades, parents, rules, report, questions, family store, register, sign in, the map of the globe), titles, buttons and lists stand as on Android. The other photos show something else, and neither is a fault of the app:
- The first four came up to half a minute late and show one of the next pages, although one photo for nobody had been taken before. A scene waits now until its own photo is there (`apps/mobile/src/debug/taken.ts`: `tools/parade-iphone.mjs` writes its name into a file of the app)
- From `question-grown-up` on, a window of the iPhone lies over everything: the simulator has a lock, so it asked for the code of the phone. The scene shows our own question now, the one that this picture is for. For the first time somebody has seen what a real iPhone shows a grown-up: *Enter iPhone Passcode for "Mirabrilla"*, and below it our reason

The rest is asked for again, with four pages in Spanish (`spanish-album` and others) for the accents on capital letters.
