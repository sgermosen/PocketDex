---
id: T-069
title: Draw legal texts and the window of the scanner for every screen
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/ui/text/LegalText.tsx (new), apps/mobile/src/ui/text/legal.ts (new), apps/mobile/src/ui/index.ts, apps/mobile/src/services/scanner/ScanWindow.tsx (new), apps/mobile/src/services/scanner/index.ts, apps/mobile/src/features/gallery/pages/Type.tsx, apps/mobile/src/features/gallery/pages/Pieces.tsx, packages/i18n/src/en/shell.ts, packages/i18n/src/es/shell.ts, apps/mobile/test/ui/legal.test.ts (new), e2e/scanner.spec.ts (new)]
verify: npx vitest run --project mobile ui/legal && npm run e2e -- scanner
parts: []
---

## Goal
Two pieces are needed by several features that must not import each other. The texts of `docs/legal` appear in the consent (T-061), before the first friend (T-062) and in settings (T-073). A camera that
looks for a code is needed to join a family (T-061), to find a friend (T-062) and to copy the globe (T-071). Both are built once, here.

## Read first
- `apps/mobile/src/contracts/legal.ts`: `LegalBlock`, `LegalWord`. `apps/mobile/src/generated/legal.ts`: `LEGAL` (made by `npm run legal`, not in git, already there after `npm ci`).
- `apps/mobile/src/services/scanner/index.ts` and `types.ts`: `CodeScanner`. `apps/mobile/src/services/grown-up/GrownUpQuestion.tsx`: a part of the services that uses the UI kit, as `ScanWindow` will.

## What is there already
- A block is `heading` (level 1 to 3), `text`, `list` (`points`, `numbers`, `boxes`) or `table` (`head` can be empty, 2 to 4 columns, cells up to 201 letters). A word is
  `{ text, bold?, italic?, link?, document? }`: `document` is another text of ours, `link` starts with `https:` or `mailto:`. The consent contains `{nickname}`. The privacy notice has 43 blocks.
- `Words` can stand inside of `Words` for bold and italic pieces. `Row{title, icon, onPress}` is a button over the whole width.
- `services.camera.status()` and `.request()` resolve with `'granted' | 'denied' | 'unasked' | 'unavailable'`. `services.device.openSettings()`.
- `CodeScanner{ onCode(text), onProblem?(), paused?, style? }` reports a code once as long as it stays in the picture. It is only the picture. The camera belongs to one of them at a time: AR or scanner.
- In tests: `g.permit('camera', 'denied')`, `await g.scan('text')`, testID `code-scanner`.

## Steps
1. **`legal.ts`**, pure and tested:
   - `filled(blocks, values: Record<string, string>): LegalBlock[]` replaces `{nickname}` in every word. A name that is not given stays visible: a missing value must be noticed.
   - `leadsTo(block): LegalWord[]`: every word of the block with a `link` or a `document`, each goal once.
   - `shapeOf(table, width): 'columns' | 'cards'`: two columns always stay beside each other ("We store | We never store" is only understood like that), three and four become cards below 600 points.
2. **`LegalText`**:
   ```tsx
   export interface LegalTextProps {
     blocks: readonly LegalBlock[];
     values?: Readonly<Record<string, string>>;
     /** The state of the boxes, all of them at once. Left out: they are only drawn, for a list to print or to talk about. */
     ticked?: readonly boolean[];
     onTick?(index: number, on: boolean): void;
     onDocument(id: LegalId): void;
     onLink(url: string): void;
   }
   ```
   - Headings are `title`, `heading`, `strong` with the role of a header. Text is `body` on paper, at most `READING_WIDTH`. Numbers and points hang in front of the text.
   - **A word that leads somewhere is underlined in the text and comes again below the block as a button of its own** (`sign-next` for a document, `sign-link` for a page, `sign-mail` for a letter): a link inside of a
     line is too small for a thumb and cannot be found with a switch. The label is the text of the link, for a letter the address.
   - Cards of a table: the first cell is the title, every other cell is a line with the head of its column in `soft` above it. No head: only the cells.
   - `boxes` with `onTick`: the whole line is one switch (role `checkbox`), at least 56 points high, empty square or `sign-check`. The line of the text can contain links as well: they come below as buttons.
3. **`ScanWindow`** (`services/scanner/ScanWindow.tsx`, exported from `services/scanner/index.ts`): `{ hint: string; onCode(text: string): void; paused?: boolean }`. A square window with soft corners (at most 320 points, never higher
   than 45 % of the screen), four stitches as corner marks, `hint` below. It handles everything that can happen with a camera:
   | State | What people see |
   |---|---|
   | `unasked` | Picture `sign-camera`, *"To read the code this phone looks through its camera. No picture is kept, and none leaves the phone."*, button *Open the camera* → `request()` |
   | `granted` | The scanner. After 20 seconds without a code a quiet second line: *"Hold it a hand's width away. Bright light helps."* |
   | `denied` | *"The camera is locked for this app."*, button *Open the settings* → `openSettings()`. Asks `status()` again when the app comes back (`AppState` of `react-native`) |
   | `unavailable`, `onProblem` | *"The camera does not open right now."*, button `common.button.tryAgain` |
   The window never asks for the camera before a finger touched the button. Whoever uses it offers a second way that needs no camera, outside of this component.
4. Words in group `scan` of `shell.ts`, both languages.
5. Gallery: the consent text in both languages on the page `Type`, `ScanWindow` on `Pieces`. `e2e/scanner.spec.ts` plays the four states there and looks at the pictures of the consent and of the longest table at 320, 390 and 820
   points in both languages.

## Easy to get wrong
- Do not write "it takes no picture": on Android `CodeScanner.native.tsx` takes small ones and deletes each at once.
- `ui/` must not import `nav/`, `services/` or the generated texts: `LegalText` gets blocks and two functions. `ScanWindow` lives in `services/scanner` because it needs both.
- A shown code can be anything, also a web address of a stranger. `ScanWindow` hands over the text and never opens or shows it.
- The privacy notice is long: draw the blocks in a `FlatList` or keep them `memo`, so that the page opens within 100 ms on an old phone.
- Large letters: a table with two columns grows in height, it never scrolls sideways.
- Ticks belong to the screen, not to this component. They start empty, always. Nobody may set them from outside as a "help".

## Done when
- [x] Every block of all seven texts in both languages is drawn; a test walks through all of them and finds no empty text and no goal without a button.
- [x] The four states of the camera were played in the browser test.
- [x] `npm run check` is green, except for what others had in work (see below)

## Where it stands
**Finished, and tried by a second pair of eyes on 30 December.** Both `verify` commands are green; the pictures were looked at in both languages at 320, 390 and 820 points and with letters of 1.7: all seven texts, and every state of the
window. The camera also opened and closed as it should when a page above it came and went six times in a row, when the permission was taken away meanwhile, and codes of every kind only counted.

`npm run check` did not run in one piece. On GitHub, commit `83af5e87` (run 52667083190): types, recipes, content, backlog and privacy are green. Lint is red because of the format of `features/album/SpeciesScreen.tsx`, and 4,429 of
4,431 tests are green; the red ones are `packages/core/test/match.test.ts` and `apps/server/test/family-jar.test.ts`. Nothing of that belongs to this task. The newest lines of `test/ui/legal.test.ts` came later and are green here.

What is there: `ui/text/legal.ts` with its test (all seven texts in both languages), `LegalText` with `LegalLine`, `LegalTable` and `LegalBoxes`, `ScanWindow`, the words, both in the gallery (`pieces/scanner` shows only the
window, `type/refunds` only that text), `e2e/scanner.spec.ts`, the guide (sections 9, 11, 13 and 15).

Decisions, each with its reason:
- **Eight blocks are drawn at once, the others in steps of eight, one step for each picture** (`useSteps`). A `FlatList` cannot stand in a scrolling `Page`, and the notice has 42 blocks with some 250 pieces of text. The consent
  has seven blocks, so it is never seen without its boxes. Blocks are `memo` and `filled` gives back the same object for a block without a gap, so a tick draws nothing but its own line.
- **Columns are not equally wide**: every column first gets room for its longest word, the rest goes where most is written (`sharesOf`). Equal ones broke *consentimiento* in the middle at 320 points, and the table "If ... then ..."
  was a quarter longer.
- **`shapeOf` counts in letters**: with letters twice as large, a tablet is only half as wide. The width of a word is an estimate with three widths of letters, compared with the real font: *Somebody* needs a
  quarter more for each letter than *Representative*, and one point decides whether a word breaks.
- **Two columns stay together as long as no word breaks.** With normal letters that is true for every table at 320 points, a test holds it. With letters of 1.7 on the smallest phone, *Guardamo-s* and *languag-e* stood there: then
  the pair stands below each other, and **both** cells carry the name of their column. The steps wanted "always beside each other", because "We never store" is not understood without its name. Now it always has it.
- **A button says whose page it opens when its word does not**: *List*, below it *edpb.europa.eu*. "list" alone tells nobody anything.
- **A block that is nothing but a way ("Read the whole privacy notice") is only its button.** Underlined and again below it, it looked like a mistake.
- **An underlined word can be touched as well**, for those who try it. The button remains the way for thumbs and switches.
- **For screen readers a line of a table names its columns**: "We store: ... We never store: ...". "If ..." and "then ..." become one sentence.
- **The camera closes as soon as another screen or a sheet lies above the window.** A hidden screen only sleeps: the camera would go on behind it.
- **The place of the tip is kept free from the beginning**, so that nothing jumps under a finger after twenty seconds.
- **A table becomes cards on a tablet as well when a cell would need more than ten lines in its column.** The list of what we store had columns with one or two words in a line. A wide card has the names of the columns beside the
  text, so they still stand below each other.
- **The bold line at the beginning of the consent is drawn as a title.** It is the only text of the seven without a heading of its own.
- **`boxesIn(blocks)` counts the boxes**, so that the button *I agree* does not carry a number that is wrong after the next change of the text.
- **An address on a button has no "https://".** It says nothing to anybody and broke the line on a small phone.
- **The frame of the window is paper and lies on the picture of the camera.** On Android that picture is a surface of its own, which does not have to follow the round corners of what is around it.
- **A lock on the camera, an open lock on the button.** The brown gear of the settings could hardly be seen on red.
- **`aria-checked` instead of `accessibilityState`**: the browser version of React Native ignores the second one, so no test could see a tick.
- **A new language does not start the twenty seconds again**, and the tip is spoken in the language of the moment.

What the second pair of eyes changed on 30 December, after it had played every state with its own tests:
- **A first "no" does not lock the camera.** After "Only this time" or one "Don't allow" an Android phone would show its question again, but the window said *"The camera is locked for this app"* and led to settings in which nothing was
  locked. `services/phone/permission.ts` (`permissionOnTouch`, with `apps/mobile/test/permission.test.ts`) says `'unasked'` as long as the phone would ask again. Steps and position have the same trouble: T-172.
- **Two taps on *Open the camera* are one question.** Android keeps the second one for later, and two times "no" locks the camera for good. Both are played in `e2e/scanner.spec.ts`, "locks nothing".
- **The columns are calculated with the lines and the air that are really drawn** (`insideOf`), and with capital and bold letters. So an address stays in one piece where there is room for it: *support@example.c-om* stood on every
  usual phone. In all seven texts, both languages, eight widths and letters of 1, 1.3 and 1.7 no word is torn apart; an address is, where its column cannot hold it (its button names it again).

Changed outside of the files above, each with a line or two:
- `services/phone/camera.ts` with the new `permission.ts`, and the comment of `CameraService` in `contracts/services.ts`.
- `e2e/support/friendly.ts`: the look-over took *ico.org.uk* for the key of a text without its text.
- `ui/surfaces/Row.tsx`: a row with only one line stood at the top of its button instead of in the middle.

Not seen yet, because it needs a real phone (T-005): the corners of the camera picture on Android, how fast a real code is read, and whether the notice really opens within 100 ms. In a browser that was slowed down four times,
on a crowded machine, its first words came about 200 ms later than an almost empty page of the gallery (990 and 790 ms, middle of five tries that differed by a factor of two). That shows the proportion and proves nothing about a phone.

**Seen from outside** (2026-12-30-a, 02:55 UTC): the code was read line by line, and all links and gaps of the seven texts were counted in both languages (no two buttons of one block with the same name, no gap but `{nickname}`). Nothing found.
On GitHub `scanner` is green at `a2a0556`, and so is `ui/legal` here with your changes of 02:29. You are still at work on `legal.ts`, so `done` is yours. T-061, T-062, T-071, T-073 and T-172 wait for it.
