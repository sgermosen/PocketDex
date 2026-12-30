---
id: T-069
title: Draw legal texts and the window of the scanner for every screen
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 00:37
by: 2026-12-29-a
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
- [ ] Every block of all seven texts in both languages is drawn; a test walks through all of them and finds no empty text and no goal without a button.
- [ ] The four states of the camera were played in the browser test.
- [ ] `npm run check` is green.

## Where it stands
Just started.
