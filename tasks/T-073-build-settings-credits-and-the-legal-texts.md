---
id: T-073
title: Build the settings, the credits and the pages with the legal texts
phase: 1
tier: sonnet
size: L
area: app
status: taken
since: 2026-12-30 08:32
by: 2026-12-29-a
needs: [T-021, T-066, T-069, T-077]
files: [apps/mobile/src/features/settings/index.ts (new), apps/mobile/src/features/settings/SettingsScreen.tsx (new), apps/mobile/src/features/settings/MeCard.tsx (new), apps/mobile/src/features/settings/CreditsScreen.tsx (new), apps/mobile/src/features/settings/LegalScreen.tsx (new), apps/mobile/src/features/settings/ChildrensPrivacy.tsx (new), apps/mobile/src/features/settings/settings.ts (new), apps/mobile/src/features/settings/mishaps.ts (new), apps/mobile/src/features/settings/BrokenCard.tsx (new), apps/mobile/src/features/settings/HelpTray.tsx (new), apps/mobile/src/features/settings/LanguageGroup.tsx (new), apps/mobile/src/features/settings/Licences.tsx (new), apps/mobile/src/features/settings/Line.tsx (new), apps/mobile/src/features/settings/Picture.tsx (new), apps/mobile/src/features/settings/voice.ts (new), apps/mobile/src/ui/game/Heard.tsx (new), apps/mobile/src/ui/surfaces/RibbonTitle.tsx, apps/mobile/src/ui/surfaces/Tag.tsx, apps/mobile/src/ui/surfaces/Swiper.tsx, apps/mobile/src/stage/use-quality.ts, apps/mobile/src/stage/files/bytes.ts, apps/mobile/src/services/harness/browser.ts, apps/mobile/src/features/quests/QuestCard.tsx, apps/mobile/src/features/quests/ButtonCard.tsx, apps/mobile/src/features/index.ts, packages/i18n/src/en/settings.ts, packages/i18n/src/es/settings.ts, apps/mobile/test/features/settings.test.ts (new), e2e/settings.spec.ts (new)]
verify: npx vitest run --project mobile features/settings && npm run e2e -- settings
parts: [screens/settings, screens/credits, screens/legal, texts/settings]
---

## Goal
`settings` is one touch away from everywhere (the medallion of the keeper), so it belongs to the child as much as to the grown-up: louder, calmer, bigger, read to me. It is the most important page for everybody who sees, hears or moves differently. `legal` shows the seven texts
of `docs/legal`, one of them made for children, and `credits` says thank you and names everybody whose work is inside.

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/legal/README.md` section 1 (which text belongs where). `docs/legal/STORE_FORMS.md` section 6 (the sentence about ARCore). `docs/COMPLIANCE.md` gaps G6 and G13, `docs/legal/RELEASE_CHECKLIST.md` 5.1 and 5.3.
- `DeviceSettings` in `apps/mobile/src/contracts/state.ts` (each with a comment). `apps/mobile/src/contracts/legal.ts`. `apps/mobile/src/nav/stumbles.ts`.
- `docs/legal/en/privacy-for-children.md`: eight pictures and eight sentences.

## What is there already
- `useDevice((d) => d.settings)`, `useDevice.getState().change(patch)`: works at once and is kept. `locale: 'auto' | 'en' | 'es'`, `LANGUAGES` from `@game/i18n` (`{ id, name }`, the name in its own language). `useDevice((d) => d.locale)` is the language in use. `calm` in `useTheme()` is also true when the phone itself asks for less motion.
- `services.device.arSupport()` → `'full' | 'none'`, `.version`, `.platform`. `t.percent`, `t.date(version)`.
- `run({ type: 'profile.update', patch })`: `nickname` only from `nickname(seed)`, `helper: 'little' | 'classic' | 'explorer'` (children may change both). The helper mode follows the age at first and **no screen can change it yet**. What each one does stands in `BALANCE.purify.helper`: `little` = less Mist, more tolerance, slower games; `explorer` = five charms instead of three, a little more Mist, less tolerance (the comment in `state.ts` is older). It counts from the next meeting on.
- `LEGAL[language][id]` → `{ version, draft, blocks }` in `apps/mobile/src/generated/legal.ts`. `blocks` begins with the title and a line with the version: do not write them a second time. `LegalText { blocks, onDocument, onLink }` (T-069). `openOutside(url)` from `nav/index.ts` (T-066) asks for a grown-up by itself.
- `privacy-for-children`: three `text` blocks and one table with eight rows `[picture, sentence]`. The first column tells an artist what to draw.
- `readLicences()` in `apps/mobile/src/services/licences.ts` (T-077) → `{ texts, parts: [{ name, licence, owners, text }] }`, read only when asked.
- `services.local.get(STUMBLES)` → the last ten `Stumble { code, where, at }`; `STUMBLES` from `nav/index.ts`. `brand.json`: `supportEmail`, `repository`, `website`.

## Steps
1. `settings` as `sheet` (the globe stays visible, the sound can be heard while it changes), `credits` and `legal` as `full`. All three for everybody, none is `grownUp`.
2. **SettingsScreen**, one group per card, in this order, every line a `Row` with one honest sentence:
   - **Me**: medallion 72, name, dice for a new name (rolls as often as somebody likes; the old name comes back with *No, the old one*), figure → `wardrobe`, *How much help?* → three cards `little`, `classic`, `explorer` with a sentence each. Do not call them easy and hard.
   - **Sound**: music, sounds (`Slider`, a short `services.audio.play` on `onDone`), *Trembling* (haptics), *Read to me*.
   - **Comfortable**: *Calm pictures* · *Big buttons instead of gestures* · *Left hand* · *Save battery* · *Friends in the real room* (only when `arSupport()` says `full`). When the phone itself asks for less motion: the switch is on and says *"Your phone asks for this."*
   - **Language**: `Segmented` *Like the phone*, then `LANGUAGES`.
   - **Good to know**: *What we remember* → `legal { text: 'privacy-for-children' }` · *Our rules for each other* → `community-rules` · *Before the first walk* → `before-the-first-walk` · *Privacy notice* · *Terms of use* · *Thank you* → `credits`.
   - Below, with the teacup: *For grown-ups* → `parents`. Last a small line: name and version of the game.
3. **Something is broken?** (a quiet row at the end): the codes of the last mishaps with date (*"KFD7X, yesterday"*), *"Nothing of this is sent. If you write to us, tell us the code."*, and *Write to us* → `openOutside('mailto:' + supportEmail)`. No codes: only the button.
4. **`settings.ts`**, pure and tested: `titleOf(id)` (key of the title for all seven texts), `picturesOf(blocks)` → eight `{ label, sentence }`, `rowsOf({ ar, reducedMotion, isKid })`, `sign(index)` → icons for the eight pictures.
5. **LegalScreen**: the text itself (it brings its title and its version), above it `Tag` *Draft* while `draft` is true (gap in the texts, the store build refuses them anyway). `LegalText` with `onDocument={(text) => nav.push('legal', { text })}` and `onLink={openOutside}`. The language of the game counts; one small button shows the same page in the other language, because grandparents may read another one.
   `parental-consent` opens only as a text without boxes that can be ticked. An unknown `text`: *back*.
6. **ChildrensPrivacy** instead of the table: one card per row (`Swiper`), a picture of about 160 points put together from icons that exist (medallion of the own keeper · `map` with `sign-lock` · `brumigo` with `sign-eye-off` · `tab-album` with `steps` · `report` · `friends` · `purse` · `talk`), below it Wick with the sentence. `say({ text, who: 'wick' })` when a card comes to the
   front and *Read to me* is on, and always with the loudspeaker. The words of the first column are the `label` for the screen reader. After the last card: `GrownUpLine` with the way to the privacy notice.
7. **CreditsScreen**: *Mirabrilla* and that its code is open (`repository`) · the map: *"© OpenStreetMap contributors"* / *"© Colaboradores de OpenStreetMap"* → `https://www.openstreetmap.org/copyright` · the sentence about ARCore from `STORE_FORMS.md`, word by word, on both phones (the engine for the iPhone contains ARCore too, see L23 in `docs/COMPLIANCE.md`), → `https://policies.google.com/privacy` · towns: *"Towns: a selection of GeoNames, some in other spellings, CC BY 4.0"* / *"Ciudades: una selección de GeoNames, algunas con otra grafía, CC BY 4.0"* → `https://www.geonames.org`, and the licence → `https://creativecommons.org/licenses/by/4.0/` ·
   letters: Baloo 2 and Nunito · *Other free software*: loads when it is opened, then a `FlatList` with name and licence; a touch shows owners and text. No names of people who work on the project.
8. e2e: every switch changes something that can be seen or heard (`g.state()`, diary) and survives a restart; both languages; big letters; all seven texts; a link from a child's phone asks first; eight cards with *Read to me*; credits offline; session of a child.

## Easy to get wrong
- **No word about money for a child:** no store, no prices, no `refunds` here. The seven texts are reachable by `document` links, so `LegalScreen` shows *Purchases and refunds* only after `askOnce()`. The terms link to it.
- No switch for reminders here: the only one belongs to a grown-up and lives in `parents` (T-027). One in a child's profile would break checklist 5.3.
- `change({ locale })` tells the profile of the player by itself (`state/device.ts`). Do not run a second command.
- `readAloud` must not read this page aloud by itself. It is a page of labels.
- Changing the size of the buttons moves the row under the finger: keep the place of the list.
- A legal text is long: open it within 100 ms (T-069 draws it piece by piece), and never keep its place when another text opens.
- The sheet closes with the finger. A slider inside must win against that gesture.

## Done when
- [x] Release checklist 5.1 and 5.3 can be ticked for these screens, gaps G6 and G13 (credits) are closed: update both lines in `docs/COMPLIANCE.md` if nobody else is working on it.
- [x] Every text of `docs/legal` that the app needs can be reached in at most three touches from the globe.
- [x] A child of five can make the game louder, calmer and read aloud without reading.
- [ ] All pages were looked at in both languages, at 320 and 390 points, on a tablet and with letters of 200 %. `npm run check` is green.

## Where it stands
**The second pair of eyes (30 December, since 08:32 UTC, page 2026-12-29-a).** It has read every line, played with tests of its own (`e2e/zz-settings-eyes-*.spec.ts`, scratch, deleted at the end) and looked at 110 pictures. Repaired, each with a test in `e2e/settings.spec.ts`:
- **A card of *What we know about you* speaks again when somebody goes back to it.** With *Read to me* it said its sentence only once (`Speaker`), and a child that goes back with the arrow heard nothing. A page that lay under another one still says nothing twice.
- **Whoever has chosen another language for a text reads the next one in it, too** (`legal { text, language? }` in `contracts/nav.ts`). A grandmother who follows a link does not have to look for *Español* on every page.
- **After *No, the old one* nobody touches anything for 400 ms** (`FirstMoments` in `MeCard`): its button goes, the wardrobe comes up to where it was, and a finger that touches twice was in the wardrobe. The button has a picture now, as every action in the kit.
- **The list holds its place when a phone is folded** (`useSamePlace`, as every other list of the game). The browser does that by itself, so no test had noticed it: the new one switches that off.
- **The settings have the last word.** With *Read to me*, *Like the phone* was said in the old language with the voice of the new one, and *Español* was cut off by the globe below, whose flame has new words then as well. The answer comes one picture later now, in the new language. The reason lies in `Speaker` and stands in T-104.
- **On 320 points:** the patch is 124 points instead of 108 and the face on it 78 instead of 60 (the badge had hidden half of it), and the flames of *How much help?* are smaller, so that the third answer can be seen without looking for it. The shadow of the highest bubble ended in a straight line, in every size.
- **"grown-up" stays in one line in the bubbles of the eight cards** (*"tell your grown-/up."* on 320 points). The sign that keeps it together is for the eyes only: `say()` gives every voice an ordinary hyphen.
- **Two sentences in Spanish** are shorter or say the same as the English one: *¿Mucha, un poco o cuando la pidas? Me gustan las tres.* and *Un poco menos fluido, para un paseo más largo.*

**Seen from outside (2026-12-30-a, 07:05 UTC), settled at 07:48:** the privacy page for children had a new text and an old date. The test takes the date from the text now, both languages say *2026-12-30*, and the longer sixth sentence was looked at in every size, in both languages and with the largest letters: all eight cards are as high
as the longest sentence, and the arrows still stand on the first screenful of a phone of 320 x 568.

**Found by `everybody` (T-104, 30 December):** `settings`, `credits`, `legal`: nothing is cut any more with letters of 2.0 on 320 x 568 in both languages: `Row` gives its words the whole width, and `Words` lets a long word shrink before it is torn (*OpenStreetMap*, *Colaboradores*).

**Built and repaired, 30 December (page 2026-12-29-a, lane "settings"). A second pair of eyes may look now.** All three screens, their words, `settings.ts` and `mishaps.ts` with their tests, `e2e/settings.spec.ts` and the documents are written, and every state was looked at in pictures.
**Seen working:** all 14 tests of `e2e/settings.spec.ts` in one run on GitHub in their last version, with the legal texts of today (`web-settings-my9uvyiv`, 08:20 UTC, 6.3 minutes). The neighbours that lead here: welcome, globe (two), account, quests.
All twelve tests of `e2e/everybody.spec.ts` for `settings`, `legal` and `credits` alone (07:42 to 07:45): letters of 200 % in both languages, calm, left hand with big buttons, ears, without colours, a quick finger, a phone that is folded.
**In the real apps** the pages look as they do in the browser. Android: all three (`phone-my9uuzo3`, 08:17, with the buttons as they are since 07:12; the date on `legal` was old there, T-261 has the reason and the repair). iPhone: `legal` and `credits` (07:10 to 07:13, before 07:12's repair of the buttons). Only the letters in Baloo sit too high there, see below.
**Laid out by the engine of the phones** (`unlikeOnAPhone`, every state of these pages, small, phone and tablet, both languages): no difference with ordinary letters. With letters of 200 % there is one: the switches stay beside the words on a phone instead of moving below them. The repair is one word in `Row.tsx` and stands in T-104.
**Missing:** `npm run check` as a whole (this lane may only run its parts, those are green; the last box waits for it alone). A long name on its badge with the largest letters of a real phone: no run of the apps has large letters yet (wish in T-261).
**The very next step:** `npm run check`, then somebody else plays it: louder, calmer and read aloud as a child that does not read, and every text of `docs/legal` from the globe.
**In the iPhone app** (05:43) every word in Baloo sits 3 to 5 points too high, everywhere and not only here: measured, explained and handed to T-104, because `Words.tsx` belongs to it.

Decisions, each with its reason (they count from the moment they stand here, also where the code does not exist yet):
- **`settings` is a `tall` sheet.** Another language or larger letters would change the height of a normal sheet, and the switch under the finger would move away.
- **The titles come out of the texts themselves** (`titleIn(blocks)`), for the ribbon of the page and for the rows that lead there. The steps wanted `titleOf(id)` with seven words of its own: they would be a second copy, and one day the row would promise another page than the
  one that opens.
- **"How much help?" is one row that opens a tray with three cards**, instead of three cards in the page: each of them needs its sentence, three sentences do not fit side by side on a phone, and whoever chooses wants to compare them.
- **The three answers are really answers:** *A lot · A little · When I ask*. No order, no praise, and a grown-up knows at once what a child gets. (Not "only when I ask": in the Cheer-Off a hint comes by itself after a while with this answer, too.)
- **Language is a group of plates instead of `Segmented`:** "Como el teléfono" does not fit into a third of 320 points, and with letters of 170 % nothing does. Plates get a second line and a second row, also when there are five languages.
- **Money never appears for a child:** `LegalScreen` itself asks before it shows *Purchases and refunds*, no matter which way led there. Until the answer is there the page only says that it is for grown-ups.
- **On "What we know about you" the top belongs to the child**, and everything for grown-ups (draft, the other language, the exact words) stands below the cards. On a phone lower than 640 points even the line above the cards moves down, otherwise the arrows would be out of sight.
- **The voice waits for the loudspeaker** unless *Read to me* is on, on all three pages. A page of labels that talks by itself is noise. The names of changed switches are said only with *Read to me*, too; a touch on the words of a line always says them (`Heard`, new in the kit: any text that is not a button gets a voice).
- **What the phone asks for is on, disabled and explained, and it is not written down:** when the phone stops asking, the game is as it was before.
- **On the phone of a child the line *What we know about you* says who can see its walks**, in the very words of the notice. A sentence that is only on page two is not a promise that was read.
- **The list of free software is read when somebody opens it** (more than 100 KB). When that fails there is a sad Wick and *Try again*, and the rest of the page stays.
- **Only the flame that is chosen moves** in *How much help?*, and none in the settings: whoever comes here to find rest gets it, and a page with five living flames cost a slow computer half of its pictures.
- **With large letters on a small phone every name stands below the medallion.** The longest words ("Champiñón", "Panqueque") just fit beside it in normal letters. It depends on the width and the letters only and not on the name: otherwise the dice would jump away under the finger with every throw.
- **The ribbon leaves out its picture there, too** (`RibbonTitle`): between two buttons on 320 points "Settings" would have ended in three dots, and the word helps more than the wheel.
- **A long name breaks on its badge instead of getting wider than the patch** ("Wandering Mushroom" needs 183 points, between the flame and the loudspeaker of a small phone are 121). `Tag` in the kit has `lines` for that. A smaller name in one line would have been the other way, but a child looks for its name.
  In large letters the longest word sets the size, and a name of three words makes the patch longer: under the loudspeaker or behind the bubble nobody could read it. The browser test measures the badge with the widest words of both languages (measured in the font: *Wandering* and *Champiñón*) and with a name of three words (*Luciérnaga con Suerte*).
- **More than six dots stand closer to their arrows on a small phone** (`Swiper`): with eight of them both arrows had touched the edge of the screen.
- **Whoever has chosen the other language of a text touches nothing for 400 ms** (`FirstMoments`): where "Español" was there is "English" then, and a finger that touches twice was back at once and thought that the button is broken. The settings have no such place, there every language keeps its own plate.
- **The eight cards are as wide as the screen,** because the cards cut off everything outside of them, and the shadow of a bubble ended in a straight line.
- **Where the name stands below the medallion, the rows below it have narrow pictures:** nothing is beside the medallion any more that they would have to stand below, and the words need the room.
- **Tried and taken back:** letting "OpenStreetMap" break inside. On an ordinary phone it made "© Colaboradores de Open / StreetMap" out of a line that fits. The kit makes large letters smaller until the longest word fits, and that is enough. "CC BY 4.0" on the other hand never breaks (no-break spaces in the text).
- **Repaired on the way:** `useCalm()` of the 3D world did not hear when the phone itself asks for less motion (only the switch of the game). `readBytes()` could not read a file of the app in the browser version: the list of free software and the list of towns did not open there. The pretend phone wrote every trembling into its diary, also when *Vibration*
  was off, so no test could have found out that the switch does nothing. `Heard` was there twice (quests, and here): now it is one piece of the kit.

## Seen from outside
(Repaired at 04:29: what needs `@game/core` lives in `mishaps.ts` now.) **Seen from outside** (2026-12-30-a, 04:27 UTC): `e2e/settings.spec.ts` takes `picturesOf`, `titleIn` and `unbroken` from `features/settings/settings.ts`, and that file leads to `@game/core`. Node 24 refuses the way from a test through the app back into a package, so since commit `2f536f0` **not one browser test starts on GitHub**, in none of the eight
parts (run 52677705545). `npx vitest run --project tools browser-tests` says it in a second. The three belong into a file of the app that stays among itself (only `import type` from packages), as `meet/edge.ts` does.
