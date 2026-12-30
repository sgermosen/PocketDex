---
id: T-205
title: Keep the code of the globe out of the list of open apps and out of screenshots
phase: 2
tier: sonnet
size: S
area: app
status: done
needs: [T-071]
files: [apps/mobile/modules/hidden-window/ (new), apps/mobile/plugins/unwanted-permissions.json, apps/mobile/scripts/check-privacy.mjs, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/device.ts, apps/mobile/src/services/create.ts, apps/mobile/src/services/harness/diary.ts, apps/mobile/src/nav/hidden.ts (new), apps/mobile/src/nav/hide.ts (new), apps/mobile/src/nav/hooks.ts, apps/mobile/src/nav/index.ts, apps/mobile/src/features/place-globe/CopyGlobe.tsx, apps/mobile/src/features/gallery/pages/Code.tsx (new), apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/debug/parade.ts, tools/parade.mjs, tools/test/parade.test.ts, apps/mobile/test/ui/hidden.test.ts (new), e2e/place-globe.spec.ts, docs/legal/SAFETY_CONCEPT.md, docs/ARCHITECTURE.md, docs/guides/ADD_A_SCREEN.md]
verify: npm run typecheck -- mobile && npx vitest run --project mobile ui/hidden && npx vitest run --project tools parade && node apps/mobile/scripts/check-privacy.mjs && npm run e2e -- place-globe
parts: []
---

## Goal
The code on the page *For another phone* contains the place of the globe: it says where a family lives. It covers itself as soon as the app is not in front any more (`ShowCode` in `apps/mobile/src/features/place-globe/CopyGlobe.tsx`). **On Android that comes too late for the picture in the list
of open apps:** the phone takes it in the moment in which somebody leaves the app, before a line of ours has run. There the code stays, large enough to be scanned, until the app is opened again. And nothing stops a screenshot, which then lies in the photos of the phone and in their backup.

## What is there already
- `ShowCode` knows when the code can be seen (`shown`) and gives it to `useAwake(shown)` (`apps/mobile/src/nav/hooks.ts`). On an iPhone it covers the code already when the app is *inactive*: that is before the picture is taken. Nobody has looked at that on a real iPhone yet (T-261).
- Android has a switch for the window: `FLAG_SECURE`. As long as it is on, the list of open apps shows an empty page and a screenshot is refused.
- `expo-screen-capture` (58.0.6 on 30 December 2026, by Expo, no dependencies, nothing in it uses the network) sets it: `preventScreenCaptureAsync(key)`, `allowScreenCaptureAsync(key)`. On an iPhone the same call hides the window from screenshots.
  **It brings three permissions along** that we do not want: `READ_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES` and `DETECT_SCREEN_CAPTURE`. The first two are in `plugins/unwanted-permissions.json` already, the third one is not. Its Android part also registers a listener for screenshots when the app starts.
  Is that too much for a flag? A module of our own is about 20 lines of Kotlin.

## Steps
1. `DeviceService.hidden(on: boolean)` beside `keepAwake`: the phone, and the pretend phone in `create.ts` that writes it into its diary (`write('hidden', on)`), so that a test can see it.
2. `useHidden(on)` in `nav/hooks.ts`, like `useAwake`. Only this page uses it: nobody shall wonder why no picture can be taken of the rest of the game, and `npm run look -- phone` lives from pictures.
3. `useHidden(shown)` in `ShowCode`. The flag goes off with the cover, and also when the page is closed.
4. `DETECT_SCREEN_CAPTURE` into the unwanted permissions, with the reason. `docs/legal/SAFETY_CONCEPT.md`, the line *Learn where home is*: one sentence more.
5. The browser test of the code asks the diary: on with the code, off with the cover. Then `npm run look -- finger` or a real phone: open the code, press the button for the open apps, look.

## Easy to get wrong
- The flag has to be on **before** the code is drawn, and may only go off after it has gone.
- On Android 14 and newer the phone tells the family that this app hides its page. That is right here, and wrong everywhere else.

## Done when
- [x] A screenshot and the list of open apps of an Android phone show no code.
- [x] The finished app asks for no permission more than before (`tools/native-privacy.mjs`).
- [x] Every other page can be photographed as before.
- [x] `npm run check` is green.

## Where it stands
**Finished and seen in the real Android app on 30 December.**

**What is there**
- `apps/mobile/modules/hidden-window`: our own Expo module, 40 lines of Kotlin, no package from npm, no permission. Expo links everything in `modules/` by itself (`expo-modules-autolinking resolve --platform android` names it, `--platform apple` does not). `hide(on)` sets or clears `FLAG_SECURE` on the main thread and answers with what the window
  says about itself afterwards. When Android has made the activity anew in between, the new window is told before it is drawn.
- **Why not `expo-screen-capture`:** three permissions and a listener for screenshots, for one flag.
- **iPhone: no module, and nothing changes in its build.** No iPhone app can refuse a screenshot, and the code covers itself as soon as the app is *inactive*, which is before the picture for the list of open apps. `device.hidden()` answers false there and the code is drawn all the same.
- `nav/hidden.ts` decides when. On: the code is drawn only when the phone has answered. **Off: only when the app is in front again and has drawn two pictures without the code.** React Native draws nothing while an app goes away, so in that moment the code is still in the window although the page has covered itself, and just then Android takes its picture.
- `useHidden(on)` in `nav/`, used by `ShowCode` alone.
- `check-privacy.mjs` reads the manifests of our own modules too. `DETECT_SCREEN_CAPTURE` is among the unwanted permissions.

**How it was tried:** the unit tests, the browser test of the code (a phone that answers late, another app in front, back again, the page closed), all 15 tests of `place-globe` green on GitHub at 10:05 UTC and the three with the code once more here after the last change (the height of the empty place), and the Kotlin was compiled against the sources of the installed `expo-modules-core` with Kotlin 2.2.0 and Android 15: no complaint about our file. Gradle has built it since (native build of 09:41 UTC, commit `692b2707`).

**Looked at by 2026-12-30-a:** the Kotlin and the order of on and off against the sources of `expo-modules-core` and React Native. Found and repaired:
- When the JavaScript of the app starts anew, the activity and the app context may be gone already in `OnDestroy`: the flag could have stayed for the rest of the game. The module now remembers the window itself.
- A page that asked again before the flag was off got the old answer, perhaps about a window that Android had made anew since. Now everybody asks the phone (`nav/hidden.ts`).
- The flag goes off 0.3 seconds after the page was drawn without the code, not two frames after: a slow phone shows a picture some frames later (`nav/hide.ts`).
- Whoever opens the page and leaves in the same moment finds it covered: until now nobody was listening yet, which matters on an iPhone.
- The warning jumped when the code was covered; now both states are equally high. A screen reader hears what has come after *Show it again*. The covered page is checked with the largest letters too.

**Seen in the real app** (Android 15 on an emulator, 10:46 UTC, `npm run look -- phone -g "code-"`; it needs a native build from after 09:41 UTC):
| Scene | What it shows |
|---|---|
| `code-hidden` | a black picture: Android refuses it |
| `code-list` | the list of open apps with a black card (`tools/parade.mjs` opens the list from outside and calls the app back) |
| `code-after` | the bag, as in every other picture: the flag is off one second after the app is in front again |

The log beside them (`.shots/phone/log.txt`) says `The window shall be hidden: true. It is: true` before the first two and `… false. It is: false` before the third. The first try showed two faults of the parade, not of the app: it photographed the list a second time because of the white clock, when the app was back already, and
it did not wait for a busy app to go. Both are repaired, with a test. `tools/native-privacy.mjs` was green in the same native build: the app asks only for what was decided.

**What the next native build has to show again:** the module was changed after that build (it remembers the window and clears it when the JavaScript starts anew). It was compiled here against Android 15 with stand-ins for the classes of Expo; Gradle has not built this version yet. On a real iPhone nobody has looked at the list of open apps yet (line V10 of the sheet in `apps/mobile/README.md`, T-005).

**The check:** *Types, lint, tests, content* on GitHub for commit `a13de9d3`, which has the last change of this task: everything green but two tests that belong to the unfinished T-280 (`packages/globe/test/look.test.ts`, *snowdrift-lane*, and `apps/mobile/test/stage/upper-edge.test.ts`). All 15 tests of `place-globe` green there at 10:36 UTC.
