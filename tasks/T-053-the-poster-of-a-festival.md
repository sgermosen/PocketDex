---
id: T-053
title: Build the poster of a festival
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-054]
files: [apps/mobile/src/features/festival/index.ts (new), apps/mobile/src/features/festival/FestivalScreen.tsx (new), apps/mobile/src/features/festival/Poster.tsx (new), apps/mobile/src/features/festival/poster.ts (new), apps/mobile/src/features/festival/* (new), apps/mobile/src/features/festival/prints/* (new), apps/mobile/src/features/festival/type/* (new), tools/letters.mjs (new), apps/mobile/src/features/index.ts, apps/mobile/src/fx/reactions.ts, packages/i18n/src/en/festival.ts (new), packages/i18n/src/es/festival.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, apps/mobile/test/features/festival.test.ts (new), apps/mobile/test/features/festival-print.test.ts (new), apps/mobile/test/ui/reactions.test.ts, apps/mobile/src/ui/surfaces/use-guide.ts (new), apps/mobile/src/features/quests/QuestsScreen.tsx, e2e/festival.spec.ts (new), e2e/quests.spec.ts, apps/mobile/src/debug/parade.ts, apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/features/gallery/pages/Posters.tsx (new), apps/mobile/plugins/repair-engine.ts, apps/mobile/test/repair-engine.test.ts (new), apps/mobile/src/ui/game/goal.ts, apps/mobile/src/ui/shell/Hud.tsx, apps/mobile/src/ui/theme/colour-math.ts, apps/mobile/test/ui/goal.test.ts, apps/mobile/test/ui/colours.test.ts, packages/core/src/engine.ts, packages/core/src/rules/quest-board.ts, packages/core/test/calendar.test.ts, docs/guides/ADD_A_FESTIVAL.md, docs/guides/ADD_A_SCREEN.md, docs/UX_BLUEPRINT.md]
verify: npx vitest run --project mobile features/festival ui/reactions && npx vitest run --project i18n && npm run e2e -- festival
parts: [screens/festival]
---

## Goal
Twelve times a year the neighbourhood has a theme: four Brumigos that come for it, five small tasks, and somebody special at the end of the path. `festival` is the poster on the wall that tells about it. It makes
people look forward and never afraid to miss something: whatever is not done comes back next year, and the poster says so.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` section 10 (`festival`); `docs/ENGAGEMENT.md`: E10 and the line "Timed events"
- `packages/core/src/calendar.ts` (45 lines); `rollFestivals` in `packages/core/src/rules/calendar-roll.ts`; `EventDef`, `QuestDef` in `packages/core/src/content-types.ts`
- `packages/content/src/festivals/color-day.ts` from `export const festival` on: what a festival looks like as data
- `GoalRow`, `Rewards`, `pictureOf` in `apps/mobile/src/ui/game/Goal.tsx` and `goal.ts` (T-054)

## What is there already
- `activeEvents(content, clock): EventDef[]`, `nextEvent(content, clock): { event, days } | null`, `eventRun(event, clock): string` (one run of one year, such as `color-day:2027`). **Which clock:** the rules ask the day of the
  game, so the screen has to do the same: `const day = clockOfDay(player.day.dayKey)`. With the clock of the phone somebody who flies over the date line sees a poster without tasks
- `EventDef`: `id name tagline description window theme { icon, sky, accent, particles } species[] quests[] bonus?`, all words already in the language of the player. `window` is `{ start: '12-15', end: '01-07' }`
  (every year, may go over New Year) or `{ from, to }` with full dates (once)
- `player.quests.events[run]?: QuestState[]`: `{ id, objective, progress, claimed }` in the order of the path. **All of them count at the same time from the first day**, the order is only a drawing. The list comes with the
  first command of the day, at the latest after 30 seconds (`tick`): until then take `event.quests` with progress 0. `objective` is fitted to the age, `content.questById.get(id)` has `title`, `text`, `rewards`
- `run({ type: 'quest.claim', id })` refuses `notFound`, `alreadyClaimed`, `notReady`. Sound and flying rewards come by themselves. What is finished but was not fetched is handed over when the festival ends (`settleBoard`)
- The last task has the reward `{ type: 'meet', speciesId }`. That one then waits for the next walk: `player.personal.some((p) => p.speciesId === id)`. `player.album[id]?.purified` says who has been met
- `t.date('12-15')` → "December 15" in the way of the language. `useMusic('festival')`. `playFx('confetti')`. `realmColours({ accent, sky, ground })` and `<ThemeProvider realm>` colour the buttons
- The globe (T-031) shows a button with `event.theme.icon` while there is a festival. There is no 3D scene for it and none is planned

## Steps
1. `festival: { component: FestivalScreen, presentation: 'full', hud: true }` and one line in `features/index.ts`. `hud: true`, because rewards fly to the jars at the top. Words: a new area `festival.ts` in both languages, with one import
   and one name in `en/index.ts` and `es/index.ts`.
2. **`poster.ts`**, pure and tested:
   - `postersOf(player, content)` → `{ now: Poster[]; next: EventDef | null }`, `Poster = { event, run, tasks: Task[], legend: SpeciesId | null }`, `Task = { quest: QuestDef, state: QuestState, need, have, status: 'open' | 'full' | 'fetched' }`.
     `legend` = the species of the first `meet` reward. A quest that this version does not know is left out
   - `datesOf(event)` → `{ from, to, yearly }`, no more: the screen writes them with `t.date`
   - `stepOf(poster)` → `{ do: 'fetch', id }` for the first full task, otherwise `{ do: 'walk' }`
   - `coloursOf(event, realm)` → accent, sky and ground of the festival; what is missing in `theme` (operators can make festivals without a release) comes from the active globe
3. **Poster** on an own opaque ground (`useCoversStage()`): sky of the festival from top to bottom, a paper sheet with a stitched edge in `accent`, the icon 120 points high at the top (`iconOr(event.theme.icon, 'sun')`), name (`display`), tagline,
   dates, then `description` with a read-aloud button (`say`, `hush` when the screen goes). Words always stand on paper, never on the sky: some skies are night, some are ice.
4. **Dates:** *"From December 15 to January 7"*, below it for `yearly` *"Comes back every year"*. For a festival with full dates only the dates. Never how many days are left, also not in the label for screen readers.
5. **Path** of tasks: felt patches of 72 points that wind from side to side, with the picture of `pictureOf(objective, content)`, a ring for the progress, `sign-check` when fetched; a full one hops once and gets a `gift`. No locks and no numbers on
   it: everything is open. Touch a patch: its card opens below it with title, text, `GoalRow` and `Rewards`; when the screen opens it is the one of `stepOf`, or the first open one. At the end of the path a gate of paper with the legend as a shape.
6. **Its Brumigos:** `event.species` without the legend as `Portrait size={88}`, `look="friend" named` when they were met, otherwise `shape`. Touch → `species`. The legend stands at its gate: *"Somebody waits at the end of the path"*, after the last task
   was fetched *"{name} is waiting for you on the next walk"*, after the meeting its portrait.
7. **Bonus:** when `event.bonus` has something, one small `Tag` with picture: `festival.bonus.buttons | light | thread | hearts | xp`, for example *"Helping brings more buttons these days"*. Without the factor.
8. **The one big step** (`footer`): *Fetch it* while something is full (one touch, one task; the next one moves up), otherwise `common.button.letsGo` → `nav.reset('globe')`. When everything is fetched: *"All done. The festival goes on, and so do the
   Brumigos."* and the same button.
9. **First visit of a run:** the poster unrolls (calm mode: it is simply there), confetti once, then `flag { key: 'seen:festival:<event id>', value: <year of the run> }`. The year is the first four digits after the colon of `run`.
10. **Several at once** (operators can add one): one `IconButton held` per festival above the poster. **None:** the picture and name of `next.event` with *"Begins on {date}"* and nothing to do, big `letsGo`. If `player.bag['memory-lantern']` is there, a quiet
    row: *"With a Memory Lantern somebody from a festival comes at any time of the year"* → `nav.push('bag', { item: 'memory-lantern' })`. Music: `festival` only while one is on, otherwise the one of the globe.
11. **`reactions.ts`, `quest.done`:** the note of a finished festival task opens `quests` today. For a quest with `eventId` let it open `festival`, stay silent there (`unless(s, 'festival', …)`) and wear the icon of the festival. Test in `reactions.test.ts`.
12. Tests: `postersOf` for the first day, New Year inside a window (`home-lights` on January 3 has the run of the year before), a missing board, two at once, none; `coloursOf` without colours; every festival of `content` has a legend and a picture for each task.
    `e2e/festival.spec.ts` with `g.festival('color-day')`: first visit, a full task fetched with the button, the last one fetched and the legend waiting, everything done, `at: '2026-05-25T15:00'` between two festivals, two at once
    (`g.stores.game.setState({ content: { ...content, events } })`), `home-lights` (dark) and `ice-pop-parade` (light) on the small phone, tablet. Progress is written into the store as in section 15 of the guide.

## Easy to get wrong
- The default day of `game.open()` (May 30) has no festival. For one take `g.festival(id)`
- Never count on five tasks and four Brumigos: festivals from the admin console may have fewer. Without a legend there is no gate
- No word like "only", "still", "until", "last days", "hurry", and none that regrets what was not done. A day after the festival nobody hears that something was missed; what was full has arrived by itself
- A walking task has no distance in its text on purpose. `GoalRow` shows the metres of `state.objective`
- `quest.claim` of a finished festival is `notFound`: the day has changed while the poster was open. No message: the screen shows the new day
- A new `run` next year starts with empty tasks, but who was met stays met: the portraits come from the album, not from the run

## Done when
- [x] All twelve festivals were opened in the test, in both languages, without a complaint of the look-over
- [x] A child who cannot read finds what to do next, and fetches a reward alone
- [x] A note of a festival task leads to the poster, all other notes still lead to `quests`
- [x] Every state above has a picture that was looked at; `npm run check` is green (but for one test of the unfinished T-037, see *Missing*)

## Where it stands
**Found by `everybody` (T-104, 30 December):** `festival`: with letters of 2.0 on 320 x 568 the poster, its name and *Let's go!* can be reached (en, es); nothing is cut. Its confetti still falls for three seconds over the next screen when somebody leaves at once.
*Answer:* repaired at 07:05 UTC. The paper is a part of the poster now and leaves together with it.

**Built** between 03:48 and 11:34 UTC on 30 December. **Played and attacked by somebody who did not build it** from 11:46 UTC on, with 33 scratch stories of their own, most of them on a machine of GitHub: every card of all twelve festivals on three sizes in both languages; closed and opened again in the middle of the
unrolling and in the moment of a present; four fingers at once and forty touches in four seconds; a present on the very first visit; without network; at half past nine in the evening; over midnight into and out of a festival; a year later; after a flight to the west; the largest letters with the left hand,
big buttons, calm pictures and a voice; folded, square, wide; festivals as operators may fill them in, up to the limits of their form and with names in other letters; and one that a newer server has made. The poster held. What did not is repaired and has a test each: the points with *12:05 UTC* and the
twelve after it under *Decided*. The last of them is the gravest: it stopped the whole game, and not only the poster.

**Works:** the whole screen: wall, sheet, name, moving picture, ribbon, dates with the stamp, story by ear, path, card with its presents, gate, guests, ticket, footer, the first visit, two festivals at once, the poster between two
festivals. The row of a festival on the board of quests leads here (T-035). `festival.test.ts` (model) and `festival-print.test.ts` (prints, names, movement, path, lines) are green, 138 tests together.
**Played on GitHub** (14:21 UTC, the code of now): all 20 stories of `e2e/festival.spec.ts` and all 16 of `quests`, 36 of 36, among them the twelve posters in both languages and the way from the board to the poster. Every picture was looked at, side by side. At 10:55 UTC all twelve posters laid out as phones do it, with letters 1, 1.3 and 2 in both languages: no difference. At
10:09 UTC everybody's visit (large letters, calm, left hand, ears, grey, a quick finger, a folded phone), 12 of 12; since then the visit has become stricter and is red for the folded phone, and that is the test (T-104, *Seen from outside*, 11:26 UTC). Every poster was also taken twice, as it is and with nothing cut: only the road under
its card differs, and that is meant.
**Seen in the real Android app** (08:42 and 10:21 UTC): the wall of the year with gates, guests and both shapes of the ticket, the board of quests with a present, the poster of an evening, the poster with a present waiting. All as they were drawn. Whoever played it looked four times more (12:52, 13:10, 13:26 and 14:09 UTC), found two things there that no browser shows, the bright line above the button and the dark clock on the dark sky, and saw both gone.
**Seen in the real iPhone app** (08:49 and 11:03 UTC): the wall (`posters-1`, `posters-3`, `posters-4`), `screen-festival` and `screen-festival-present`, the same pictures as in the browser, and once more at 13:40 UTC with everything that was repaired. With the app of before the last one had stopped in the 3D engine behind the poster; the cure is in the app since run 52723400509 (T-099, *Seen from
outside*). Only the words in Baloo sit three points too high there, on this screen as on all others: T-104 has the reason and the repair.

**Missing:** nothing of this task. The complete check with this code (run 52768310981, 14:26 UTC) is green in types, lint, recipes, content, backlog, privacy and licences, and in 7,212 of 7,213 tests. The red one, `ui/gestures.test.ts`, waits for the flat globe of T-037, which is still being built: its *Seen from outside* says what is missing.

**Next step:** T-284 builds on it: the festival outside its poster. When T-274 has moved the soft edge itself (`SoftEdges.tsx`, *Seen from outside* there), the frame `edges` in `PosterOnWall.tsx` can go.

**How it is made:** `FestivalScreen.tsx` (which festival, its music) > `PosterOnWall.tsx` (way back, the list, leading the eye; `NextStep.tsx` is the footer, `use-welcome.ts` the first visit, `use-collecting.ts` one touch and one present) >
`Wall.tsx` + `Unrolled.tsx` > `Poster.tsx` on `PosterPaper.tsx`: `Headline`, `PrintPicture`, `Announcement` (ribbon, dates, stamp), `TaskPath`, `TaskCard` with `Presents`, `Gate`, `Guests`, `Ticket`. The pictures are data in `prints/` (one
file per festival), `life.ts` says how their parts move. A new festival: `docs/guides/ADD_A_FESTIVAL.md`, section "The poster".

**Decided, and why**
- *Every festival has its own print* instead of one large icon: few flat inks a hair beside dark lines, rays, screen dots and gouge marks. A child has to say from across the room what the festival is about, and the owner asked for posters
  that look printed for exactly this one. A festival made by the operators gets a general print out of its icon and its colours.
- *The name is made of outlines of our own typeface*, bent and stretched so that each line fills the measure. That needs no new font, looks the same on each phone, and cannot be cut. A letter that is missing falls back to `Words`.
- *A frame of its own instead of `Page`:* a `Page` is 560 points wide at most, and on a tablet the poster would be a phone lost in a field. It is up to 700 wide; what is read stays 600 wide. From 480 points on everything is larger (letters,
  stamp, stops, guests), and the presents lie beside the words of their task: around a tablet stands a whole family.
- *The way back stays where it is and does not scroll away,* because the eye is led to a present as soon as the screen is open: the same as on the board of quests.
- *The card lies in one place below the path,* not at the patch that was touched: nothing moves, and the path leads on from it to the gate. Whoever wants another one touches another patch. On a narrow phone it is pinned over the printed
  edges: its words need fewer lines, and the presents come into view together with the button.
- *"Collect", not "Fetch it"* (`quests.collect`), because the board says so for the same act, and the code says `collect` and `collected` like the button. The button takes the present of the open card first, then the first full one: one
  touch, one present, and a second touch within 0.4 s belongs to the first.
- *A collected card keeps the room of its presents for a second,* so that nothing jumps under the finger; then the next one opens. After the last one the gate stays closed until the eye has arrived there: the doors open while everybody
  looks, and whoever waits steps out and gets larger.
- *Something to wear is shown as itself* in a round window, not as the sign of its drawer (`Rewards` of the kit does that): every festival has one that nobody finds anywhere else, and a child wants to see the green backpack.
- *Whoever was not met is a shadow* in the ink of the poster, at the gate and among the guests, not the silver-blue sticker of the album: it is printed like everything else, and a child recognises the shape later. In colours = met. Whoever
  has no picture yet is the cloud with the question mark; the shadow comes by itself with the pack of the festival, which the poster asks for when it opens.
- *The legend stays a shadow until it was met.* Its name is told when the path is done, not before: the surprise belongs to the walk.
- *The stamp "Comes back every year" is as large as the dates.* It is the sentence that takes the hurry out of a festival (E10). It is missing only for a festival of a single year.
- *One line for each date,* and the translation says where it breaks (`\n`): before, "September" lost its number to the next line. The longest ones get a little smaller instead.
- *The poster unrolls once in every year,* then a flag with the year is set: one flag for each festival, and not one more every year. In calm mode it simply hangs there, without confetti.
- *Several festivals at once:* the screen opens with the first one that has a present waiting. `festival` has no parameters on purpose, a note cannot name one.
- *What lies on the paper wears the colour of the festival, but the moon has that of paper itself:* `colourOf` takes the second ink then, or its path and its card would be cream on cream.
- *`use-guide.ts` has moved from the board of quests into the kit* (`useGuide`): both screens lead the eye in the same way. For some hours it looked a second time, because a list that was folded before pulled the next present back under the button. T-104 has repaired that in `same-place.ts`, and the second look is gone.
- *The words in the middle of the paper are set as a printer does it* (`Printed`): lines of about the same length, and none ends with a word of one letter or with the short first word of a sentence ("Eso | sí", "igual. Y | donde").
- *Ties are short, twelve characters at the most, and never stand before the first word of a text* (`tied.ts`): a longer piece does not fit into a line for whoever needs large letters, and then all letters of the text shrink for it. "Los Guardafaroles"
  did that on the smallest phone in Spanish. Found by the tool that lays a screen out as a phone does (T-099). Twelve was measured with the real typefaces: the widest piece of all 288 texts fills 93 % of its line there. As many of the last words as fit into twelve
  stay together, too, also on the card: no "hat." or "snail." alone in a line.
- *With large letters the ticket has its picture above the words* and tears across: "Guardafaroles" needs the whole line then.
- *The road keeps 16 points from the side where it turns:* before, up to four points of its outline were cut off, everywhere. Found by taking every poster twice, once with nothing cut (`svg { overflow: visible }`), and comparing.
- *What comes in from outside of a picture ends at the ragged edge of the print, never a little before or behind it.* Two arms and a stick did. A test looks at every line of all twelve.
- *A dashed line is drawn in a box twice as wide as the line:* an iPhone draws it forth and back otherwise, and the way back can close the gaps (read in `RCTBorderDrawing.m`).
- *The paper that flies on the first visit is a part of the poster,* not one of the effects over all screens: it leaves together with it.
- *Every other poster says how many presents wait on it* (12:05 UTC, by the one who played it). The button on the globe counts the presents of all festivals; whoever had collected the one of the first poster was sent for a walk, and nothing told of the second.
- *"Collect" after the last midnight lets the game look at the clock at once.* It does so by itself only every half a minute: until then the button said a soft "no" (26 seconds when it was played), and the present was neither on the poster nor in the jar.
  Now what was full arrives with that one touch, and the next poster hangs there.
- *Without any festival the screen goes back.* The operators can take every festival down within a minute (`docs/legal/SAFETY_CONCEPT.md`), and before, somebody who looked at one stood in front of an empty wall without a way back.
- *Steam rises in single wisps* (`rise`), one after the other. As a drop does it (`pass`, two copies half a way apart), two waves crossed each other and looked like a twisted rope above the pie and the soup.
- *A shadow is printed four times on top of itself* (`Figure.tsx`): Brumigos of jelly and glass have half transparent pictures, and their shadow was pale and showed the face.
- *What operators fill in is taken as it comes:* a festival of one day says "On May 30" and not "From May 30 to May 30"; four presents on one task lie in two lines, on a tablet in half of the card; white as the accent gives grey pins (`readableUnder` of the kit gave back a colour that does not exist).
- *A number stays with what it counts* (`tied.ts`): "Encuentra la debilidad 3 | veces" stood on the poster of the masks.
- *On a narrow poster the ticket moves closer together:* "Los Guardafaroles" needed two lines there, and the ticket four.
- *The soft edge goes one point further than the wall's window* (`edges` in `PosterOnWall.tsx`, 12:57 UTC): in the real Android app a bright line of paper lay above the button. Phones round where a box begins and how high it is apart from each other, so on one phone in eight the edge ended one row of pixels too early.
  The shadow of the sheet runs out there, too: it was cut off beside the paper.
- *Clock and battery of the phone are white on a dark sky and dark on a light one* (`signsOn`, 13:14 UTC). For the app a screen that hides the 3D picture is paper, so on five of the twelve walls they were dark on dark, and nobody could read them. The wall brings a `StatusBar` of its own, and the one of the app is back when it leaves.
- *The board of quests asks the day of the game which festival is on,* as the poster does: after a flight to the west its row led to the poster of the next one. The button on the globe has the same fault and belongs to T-098 today: written into T-284.
- *For the left hand the thread that arrives lies beside the way back* (`ui/shell/Hud.tsx`): it covered it for three seconds after every present with thread.
- *A festival that a newer server has made never stops an older app* (14:11 UTC). Operators make festivals for the newest version, and the console cannot know who has which. A kind of task or of present that this app does not know brought the poster down: both have a general picture now (`ui/game/goal.ts`), as unknown
  names had already. And the rules refused an unknown thing or Brumigo as a present. As the board of a festival that is over is settled before every command, that refused **every** command from then on: no walk, no festival, nothing, until an update. What was earned is kept under its name now, as a look always was
  (`earned` in `Engine.grant`), and an update brings it to light, also for whoever plays without an account. The shop, the support and the gifts still refuse what they do not know.
- *The gallery has the wall of a whole year* (`gallery`, page `posters`): whether twelve posters differ enough can only be seen when they hang side by side, and it is the way to look at every print in the real apps (scenes `posters-1` to `posters-4`).

**Seen from outside** (2026-12-30-a, 05:56 UTC): `check-privacy` is red because of a name: `useFetching()` gives back a function called `fetch`, and `fetch(id)` in `FestivalScreen.tsx:109` and `use-fetching.ts:38` looks like a call of the network past `services.net`. Another name, for example `bring`, and
`npx vitest run --project mobile check-privacy` is green. It is one of two red tests of the whole app (the other one is ours), and five finished tasks wait for a green check.
*Answer:* repaired at 06:14 UTC, it is called `collect` now, and `check-privacy` and `privacy-gate` are green.

**Seen from outside** (2026-12-29-a, T-099, 07:30 UTC): on phones the two bites of a ticket sit 8 points too high, and at the upper edge as long as its height is not given. React Native takes `top: '50%'` of another height than a browser does. Without `top` and `marginTop` in `styles.notch` (`Ticket.tsx`) they are right in
both: a row with `alignItems: 'center'` centres what floats in it, too. Tried with Yoga, by its habits and by the rules (39 of 96 points), and in Chromium (39). In the browser nothing changes.
*Answer:* repaired at 07:36 UTC as you say, thank you.

**Seen from outside** (2026-12-30-a, 08:05 UTC, builder of T-183), because `apps/mobile/src/fx/reactions.ts` is in your hands: when dusk and sunset are told in the same moment, for example after the phone was away, the note *"The sun is getting low"* lies about four seconds on Wick's words that say the same. `outing.sunset` can send away the note
with the key `sun` before Wick speaks. Read in the code and seen in older pictures of the sunset, where the test lets both follow quickly; not tried on purpose yet.
*Answer:* nothing left to do in `reactions.ts`. Since 08:15 UTC `useReactions.ts` takes the note back as soon as the sun has set (`eveningIsOver`, `stillNews` in `still-news.ts`), tested in `notes.test.ts`.

**Seen from outside** (2026-12-30-a, 10:19 UTC): the festival outside its poster is a task of its own now, T-284 (garland, air and music on the globe). It waits for this one and changes nothing of the poster.

**Seen from outside** (10:05 UTC, by the finger that plays the first day in the real Android app, T-265): on the festival page there is an area of 300 x 253 points that can be touched and has no name for a screen reader; its report calls it `Poster`. In the folder every `Pressable` has a label, so look for what else takes a touch there
(a gesture, a scroll area, a sheet). If the picture is only another way to touch a button that is there anyway: `accessible={false} focusable={false} aria-hidden`, as in `Dialog` and `Sheet`.
*Answer:* repaired at 11:12 UTC, thank you. It was the picture itself: a finger makes it glad (`Heard` in `PrintPicture.tsx`), and there are only drawings in it. It is hidden from a screen reader now: the name stands above it, its sentence below, and the story tells what it shows.
`e2e/festival.spec.ts` looks at five states of the poster with your eyes (`bodyOf` and `nameless`), and was red with *something of 300 × 253* before. The same gap is wherever `Heard` lies around drawings alone: `accessible={false}` is not enough on Android, a `Pressable` stays clickable until it says `focusable={false}` (`setFocusable` in
`ReactViewManager.kt`). A line in ADD_A_SCREEN says so.
