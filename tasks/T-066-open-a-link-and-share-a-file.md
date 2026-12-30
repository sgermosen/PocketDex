---
id: T-066
title: Let the phone open a link and share a file, and let one yes of a grown-up count for one thing
phase: 1
tier: haiku
size: S
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/device.ts, apps/mobile/src/services/create.ts, apps/mobile/src/services/harness/diary.ts, apps/mobile/src/nav/once.ts (new), apps/mobile/src/nav/outside.ts (new), apps/mobile/src/nav/nav.ts, apps/mobile/src/nav/index.ts, apps/mobile/src/features/globe/Edges.tsx, packages/i18n/src/en/shell.ts, packages/i18n/src/es/shell.ts, apps/mobile/test/ui/outside.test.ts (new), e2e/outside.spec.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile ui/outside && npm run typecheck && npm run privacy:check && npm run e2e -- outside
parts: []
---

## Goal
The legal texts, the credits and the family store have links that leave the app, and a grown-up may take the data of the family along as a file. The phone service can do neither yet. A child must
never land in the internet by accident, so the question for a grown-up is part of the function and no screen can forget it.
The same question stands in front of single buttons on pages for children: 15 more minutes, typing the code of a friend, keeping a picture. There one yes opens the rooms of the grown-ups for five minutes, and the child has the phone back after five seconds (gap G29 in `docs/COMPLIANCE.md`).

## Read first
- `apps/mobile/src/contracts/services.ts`: `DeviceService`.
- `apps/mobile/src/services/phone/device.ts` (real phone) and `apps/mobile/src/services/create.ts` (`device` of the browser harness): `shareImage` is the pattern for both.
- `apps/mobile/src/nav/nav.ts`: `askGrownUp()`. `apps/mobile/src/nav/stack.ts`: `alive`. `docs/legal/RELEASE_CHECKLIST.md`, line 5.1.

## What is there already
- `Linking` of `react-native` and `isAvailableAsync`, `shareAsync` of `expo-sharing` are imported in `phone/device.ts`. **No new dependency.**
- `write(page, entry)` of `services/harness/diary.ts` notes what a pretend phone did; tests read it with `game.do((g) => g.diary())`.
- `askGrownUp()` resolves with true when a grown-up agreed or the area is still open. After a yes the area stays open for five minutes: `useDevice.getState().closeParentArea()` ends that, and it also closes all open pages of the grown-ups.
- `alive(navStore.getState().stack).some((one) => one.grownUp)` says whether one of these pages is open.

## Steps
1. Add to `DeviceService`, with these comments:
   ```ts
   /** Opens a web page or a new letter outside of the app. Only nav/outside.ts calls it. false = nothing on this phone can do that. */
   openLink(url: string): Promise<boolean>;
   /** The share sheet of the phone: save to files, send by mail. type = 'application/json'. false = this phone has none. */
   shareFile(uri: string, type: string): Promise<boolean>;
   ```
2. Real phone: `openLink` = `Linking.openURL(url)`, true, and false when it throws. Do not ask `canOpenURL` first: Android 11 and iOS answer "no" to it although the page opens. `shareFile` =
   `isAvailableAsync()`, then `shareAsync(uri, Platform.OS === 'android' ? { mimeType: type } : {})`: iPhones look at the ending of the file and add a second one when they are told a type. A cancelled sheet is not an error: true.
3. Harness: a new page `opened: string[]` in the diary. `openLink` writes the address there and opens nothing, `shareFile` writes the `uri` into `shared`. Both resolve with true.
4. **One yes for one thing.** Pure in `nav/once.ts`: `createOnce({ inside(): boolean, ask(): Promise<boolean>, close(): void }): () => Promise<boolean>`. Inside the rooms of the grown-ups: only `ask`. Everywhere else: `close`, `ask`, `close`, whatever the answer was. Connected in `nav.ts` and exported from `nav/index.ts`:
   ```ts
   /** For one button on a page that everybody can open: asks every time, and the door is closed again behind the answer. */
   export const askOnce: () => Promise<boolean>
   ```
5. `apps/mobile/src/nav/outside.ts`, exported from `nav/index.ts`:
   ```ts
   /** Leaves the app, after a grown-up has agreed. */
   export async function openOutside(url: string): Promise<void>
   ```
   Only `https:` and `mailto:` (pure `mayOpen(url): boolean`); anything else does nothing (`console.warn` in development). Then `askOnce()`, then `openLink`. That says false: `tell({ title: t('shell.outside.title'), text: url without 'mailto:', grownUp: true })`, so that the address can be typed somewhere else.
6. Text `shell.outside.title` in both languages: "This page does not open on this phone. The address:".
7. **Use it:** `Sunset` in `features/globe/Edges.tsx` takes `askOnce` instead of `askGrownUp`. In the guide, section 3, the row "ask for the grown-up": one button on a page for everybody = `if (!(await askOnce())) return;`. T-046, T-062, T-068, T-073 and T-097 wait for it; where one of them is done already, change its `askGrownUp()` with a `closeParentArea()` behind it as well (`grep -rn "closeParentArea" apps/mobile/src/features`).

## Easy to get wrong
- A phone in the hands of a guest child asks the multiplication, not the face. `askGrownUp()` knows that already: do not call `confirmGrownUp` yourself.
- `closeParentArea()` while a page of the grown-ups is open throws the grown-up out. That is why `inside` is checked first.
- `inside` is asked once, before the question. The question itself does not change the pile of screens.
- No link is ever put together from something that a person typed or that came from the server.

## Done when
- [x] `javascript:`, `http:`, `file:`, `tel:` and an empty text open nothing.
- [x] In the tests a link from a page that everybody can open asks each time, also twice in a row; from a page of the grown-ups it does not ask. After every `askOnce` outside of their rooms `parentUntil` is 0, also after a no.
- [x] "15 more minutes" still works, and `parents` asks again right after it (try it in `npm run dev`).
- [x] `npm run privacy:check` is green: no new permission and no new library.

## Where it stands
**Works, all steps.** `openLink` and `shareFile` on the real phone and on the pretend one (diary: `opened`, `shared`), `askOnce()` and `openOutside(url)` from `nav/index.ts`, the fifteen minutes of the sunset with `askOnce()`, words, guide.
Checked: `ui/outside` with the real door and the real pile of screens, `e2e/globe.spec.ts` "fifteen minutes" (the rooms are closed right behind the yes), types, `privacy:check`.

**Tried by a second pair of eyes on 30 December** in the real app, with the real question. It found two things, both repaired and both in `e2e/outside.spec.ts` (new):
- The address of a page that does not open was cut on both sides, and the sentence above it with it: a word without a gap made the text wider than the card. One line in `ui/surfaces/Dialog.tsx`, for every question of the app.
- **The question for the grown-up does not hear its first 0.4 seconds** (`ui/surfaces/FirstMoments.tsx`, which every dialog and every new screen has as well since then). The second tap of a quick finger lands on a key that has just appeared: a digit stood there before anybody had
  counted, the right answer was wrong, and after three wrong ones the keys rest. The question that comes by itself after five minutes has the same trouble with somebody who is just typing.

**Missing:** nothing of this task. On real phones somebody has to try it once: a page, a letter on a phone without a mail app, and the share sheet of an iPad (T-005, T-099).
`parents` did not exist yet, so "asks again right after it" is proved with the door itself, not with that page.

**Decided:**
- The pure half and the connected half are apart, as everywhere in `nav/`: `once.ts` and `outside.ts` decide and are tested, `nav.ts` connects them. So `openOutside` lives in `nav.ts`; screens take it from `nav/index.ts` as planned.
- **A second tap while the question is on its way gets a no.** Two quick taps would otherwise turn one yes into two open pages, or into a refusal right after the fifteen minutes were given.
- The words say *"This phone cannot open it. Here is the address:"* instead of "This page does not open": it can also be a letter. Of a letter only the address is shown, without subject and `mailto:`.
- `grownUpsInside()` in `nav.ts` is the one place that knows whether a page of the grown-ups is open; the door (`useGrownUpDoor`) uses it, too.
- `apps/mobile/test/features/rules.test.ts` refuses `Linking` and `openLink` in every feature and names `openOutside`: the question is part of the way out, and now nobody can walk around it by accident.
- Gap G29 in `docs/COMPLIANCE.md` names this half as done. The other half, closing the door when somebody leaves the last page of the grown-ups, belongs to T-070.
