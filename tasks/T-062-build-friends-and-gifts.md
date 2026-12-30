---
id: T-062
title: Build friends and gifts
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-054, T-064, T-069, T-080]
files: [apps/mobile/src/features/friends/index.ts (new), apps/mobile/src/features/friends/FriendsScreen.tsx (new), apps/mobile/src/features/friends/FindFriend.tsx (new), apps/mobile/src/features/friends/GiftsScreen.tsx (new), apps/mobile/src/features/friends/Parcel.tsx (new), apps/mobile/src/features/friends/GiveGift.tsx (new), apps/mobile/src/features/friends/friends.ts (new), apps/mobile/src/features/friends/gifts.ts (new), apps/mobile/src/features/friends/hands.ts (new), apps/mobile/src/features/friends/parcel-art.ts (new), apps/mobile/src/features/friends/GuestLetter.tsx (new), apps/mobile/src/ui/game/MarkedFace.tsx (new), apps/mobile/src/ui/text/useSaid.ts (new), apps/mobile/src/ui/surfaces/Trouble.tsx (new), apps/mobile/src/ui/surfaces/Note.tsx (new), apps/mobile/src/ui/index.ts, apps/mobile/src/features/friends/Way.tsx (new), apps/mobile/src/features/friends/OpenParcel.tsx (new), apps/mobile/src/features/friends/OpenBox.tsx (new), apps/mobile/src/features/friends/FriendTray.tsx (new), apps/mobile/src/features/friends/ChildFriends.tsx (new), apps/mobile/src/features/friends/use-steady.ts (new), apps/mobile/src/features/friends/use-leave.ts (new), apps/mobile/src/features/friends/OwnCard.tsx (new), apps/mobile/src/features/friends/NobodyYet.tsx (new), apps/mobile/src/features/friends/Asking.tsx (new), apps/mobile/src/features/friends/LetterTray.tsx (new), apps/mobile/src/features/friends/Rules.tsx (new), apps/mobile/src/features/friends/TypeCode.tsx (new), apps/mobile/src/services/scanner/Example.tsx (new), apps/mobile/src/services/scanner/phone-with-code.ts (new), apps/mobile/src/features/friends/Inside.tsx (new), apps/mobile/src/features/friends/Packing.tsx (new), apps/mobile/src/features/index.ts, packages/i18n/src/en/friends.ts, packages/i18n/src/es/friends.ts, packages/i18n/src/en/gifts.ts, packages/i18n/src/es/gifts.ts, apps/mobile/test/features/friends.test.ts (new), e2e/friends.spec.ts (new), e2e/gifts.spec.ts (new), apps/mobile/src/contracts/nav.ts, apps/mobile/src/ui/surfaces/room.ts, apps/mobile/src/ui/surfaces/Page.tsx, apps/mobile/src/ui/surfaces/LongList.tsx, apps/mobile/src/ui/surfaces/Quiet.tsx, apps/mobile/src/services/scanner/ScanWindow.tsx, e2e/support/family.ts, docs/legal/en/community-rules.md, docs/legal/es/community-rules.md, docs/legal/STORE_FORMS.md, docs/legal/SAFETY_CONCEPT.md, docs/store/README.md, docs/UX_BLUEPRINT.md, apps/mobile/src/debug/parade-rooms.ts, apps/mobile/src/debug/parade-together.ts (new), apps/mobile/src/nav/create.ts, apps/mobile/src/nav/hooks.ts, apps/mobile/src/nav/index.ts, apps/mobile/src/services/shared/keys.ts, apps/mobile/src/state/session/store.ts, apps/mobile/src/ui/game/PeoplePicker.tsx, apps/mobile/src/debug/controls.ts, apps/mobile/src/debug/registry.ts, apps/mobile/src/features/globe/NotHere.tsx, apps/mobile/test/ui/nav.test.ts, e2e/support/voice.ts, e2e/scanner.spec.ts, docs/guides/ADD_A_SCREEN.md, docs/legal/DATA_MAP.md]
verify: npx vitest run --project mobile features/friends && npm run e2e -- friends gifts
parts: [screens/friends, screens/gifts, texts/friends, texts/gifts]
---

## Goal
`friends`: two families who know each other connect two players, and a grown-up on each side says yes. `gifts`: a child sends a picture message and a treat, and opens parcels. There is no chat, no search and no list of
strangers, and nobody ever has to answer. Every sentence here is written for somebody who may be a bit sad: a "no", an ended friendship and an empty shelf are normal.

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/UX_BLUEPRINT.md` section 10, `docs/ENGAGEMENT.md` E11 and E12, `docs/SECURITY.md` section 6, `docs/legal/RELEASE_CHECKLIST.md` 6.1 to 6.4.
- `tasks/T-080-*.md` and its code in `apps/server/src/routes/`: who may do what, and with which code something is refused. That code decides, not this page.
- `packages/core/src/api.ts`: `FriendInfo`, `GiftInfo`, `EMOTES`. `apps/mobile/src/state/people.ts` (T-064).

## What is there already
- `useFriends()` → `{ friends, state, error, again }`, `peopleOf(family, me, friends)`, `<PeoplePicker>`, `problemText(t, error)` (T-064). `<ScanWindow hint onCode>` and `<LegalText>` (T-069). `<Rewards grants content>` and the words
  `common.emote.<id>` (T-054).
- Friends: `GET /v1/friends` → `FriendInfo[]`, `POST /v1/friends { code }`, `POST /v1/friends/:id/accept`, `DELETE /v1/friends/:id` (`:id` = `playerId`). `status`: `incoming` (somebody asks me, and their grown-up has agreed already), `waitingParent` (my own grown-up
  still has to say yes in `approvals`), `outgoing` (my side is complete, the other one is not), `friend`. `family: true` = belongs to my own family. A grown-up may add `query: { player: <child> }` to `GET` and `DELETE`.
- `POST /v1/friends` refuses with `invalid` (my own code), `code` (nobody has it), `slowDown`, `lifetimeCap` (60 friends), `busy` (five questions are open), `emailUnverified` (a grown-up without a confirmed address).
- The own code is `useSession((s) => s.friendCode)`: eight signs, always the same. `familyCode(text)` from `nav/index.ts` cleans and checks such a code. **For friends the QR picture holds only the eight signs, never `inviteLink`**: that link
  opens *Join a family* on the other phone.
- Gifts: `GET /v1/gifts` → parcels that wait `{ id, from: { playerId, nickname }, emote, grants, createdAt }`. `POST /v1/gifts { to, emote, item? }` takes the treat from the own bag. `POST /v1/gifts/:id/open` gives the content. Both through
  `useGame.getState().onServer(...)`, which sends what waits first and brings the new player. **No game events come with it: this screen shows and plays everything itself.**
- Treats: `content.items` with `kind === 'treat'`, counted in `player.bag[id]`. Sounds `gift`, `emote-<id>`, icons `emote-<id>`, `gift`, `friends`, `treats`. `flyRewards([{ icon, amount, to: 'bag' }], from)`.
- Notices: `{ t: 'notify', topic: 'friend' }` and `'gift'`.

## Steps
1. `friends` as `full`, `gifts` as `sheet`, both for everybody (no gate).
2. **`friends.ts`**, pure: `sorted(friends)` → `{ asking, waiting, asked, close }` without `family: true`; inside a group by name. `readCode(text)` → `{ code } | { family: true } | null` (`familyCode`, then `codeFromLink` for "this is a key for a family").
3. **FriendsScreen**: on top the own card: QR picture 200 points, the signs in two groups of four, *"Show this to somebody you know."* Below: who is asking (medallion of 96, name, *Yes please* and *No thanks*, both the same size), who waits for a
   grown-up (*"Your grown-up still says yes or no."*), whom I asked (*"The parcel with your question is on its way."*, *Take it back*), and friends in rows. A touch on a friend: *Send a gift* (`nav.push('gifts')`), *End the friendship*.
4. **FindFriend** (big button *Find somebody you know*): the first time ever `LEGAL[language]['community-rules']` as `LegalText` with *We have read it together* → flag `seen:rules`. Then `ScanWindow`. Below it a quiet line with the teacup,
   *"A grown-up can type the code"*: `askOnce()` (T-066: one yes for one thing; until then `askGrownUp()` with `closeParentArea()` behind it), then a `TextField` appears. After a code: the medallion of the other one and *"Now a grown-up says yes on both sides."* Other refusals through `problemText`, but these four in your own words, because the shared ones mean something else:
   `code` *"Nobody has this code. Look at the picture again."* · `invalid` *"That is your own picture."* · `busy` *"Five questions are on their way already. Let one arrive first, or take one back."* · `lifetimeCap` *"Your table is full: sixty friends."*
5. **Ending**: `ask()` with *"End the friendship with {name}?"*, *"You can start again whenever both want to."* Works at once and always, also without a grown-up. Nobody gets a message about it.
   On the phone of a grown-up one more row for each child, *Friends of {name}*: after `askOnce()` the same list with `query: { player }` and one action, *End*. Saying no later must be as easy as the yes was.
6. **`gifts.ts`**, pure: `treatsOf(content, bag)` (what is there, most first); `shake(state, x)` counts turns of direction of at least 30 points, two are enough; `opening(state, action)` for `closed → first → second → open`, `wait` when the answer
   of the server is not there yet, `closed` again after a mistake.
7. **GiftsScreen** with parcels: the oldest one in the middle, tied with a string, with the name of the sender. *Shake it!* and a `CoachMark` the first time. The request starts with the **first** shake, so that nobody waits after the second one. Opening: sound
   `gift`, the paper falls away, the picture message grows and makes its sound, its word is spoken with `readAloud`, `<Rewards>` below, the treat flies into the bag. One button: *Lovely!*, then the next parcel. With `bigButtons` or a screen reader
   *Shake* is a button that is touched twice.
8. **GiveGift**, three little pages: for whom (`PeoplePicker` with `peopleOf(...)`) → one of twelve pictures (grid of four, each at least 64 points) → a treat from the bag or *Only the picture* → the parcel is tied and flies away, *"On its way to {name}."* Reached
   by *Give something* below the parcels, at once when there are none. Nobody to give to: `EmptyState`, *"First somebody sits down at your table."*, action to `friends`.
9. `dailyCap` means one of two things, and nobody says which: *"One parcel a day for each person, and five in all. Tomorrow the postman comes again."* `notEnoughItems`: the treat was eaten meanwhile, choose again. Offline: `problemText`, everything that was chosen stays.
10. **Guest**: both screens show one envelope for the grown-up → `account { step: 'register' }`.
11. e2e with two families (`signUp` on two phones): code by picture, two approvals (`POST /v1/approvals/:id` by hand until T-063 is there), a gift goes over and is opened, a second one is refused, a friendship ends and the other phone shows it. Also: a child asks,
    nobody at the table, guest, offline, wrong picture. Pictures of every state.

## Easy to get wrong
- **No word that pulls:** no "{name} is waiting", no "send one back", no number of unopened parcels in big letters, no reminder that somebody has not answered. A question that is not answered simply stays in its place.
- A child may say *Yes please*, but that is only half of it: say who decides. The own grown-up finds the question in `approvals`.
- A name is always one of the word lists. Never show a pet name of a Brumigo from another family.
- Never sort or mark friends by level, activity or number of gifts. Do not show `level`.
- One shake, one request: keep the ids that are on their way. After an unclear answer (`timeout`) the same request again is harmless: the server gives the content only once. `notFound` = the friendship has ended meanwhile, put the parcel away without a word.
- Family members can give each other gifts without any friendship. `peopleOf` handles that.
- `family: true` rows in `GET /v1/friends` never appear on this screen.
- **Three documents wait for this task** (found by the builder of T-080): the rules that are shown before the first friend say "one small gift a day", but it is one a day **for each friend**, five in all: `docs/legal/{en,es}/community-rules.md`, with the version of that day
  (`docs/legal/README.md` says how). And `docs/legal/STORE_FORMS.md` and `docs/store/README.md` still say that friends and gifts are not built.
- `FriendInfo.level` is 0 until both families have said yes; the privacy notice promises the level only to friends. When a player is deleted, friends see it with the next `GET /v1/friends`, nobody gets a message about it.

## Done when
- [x] A child who cannot read opens a parcel and sends one without help. *Every page from the family table to the parcel on its way was looked at with all its words taken away (15:04 UTC): each step has its picture. Whether a real child finds the way is watched in T-004, step 2*
- [x] Release checklist 6.1 to 6.4 can be played with two phones.
- [x] Ending a friendship takes three touches at most and never needs the network of the other side.
- [x] All states were looked at in both languages.
- [ ] `npm run check` is green. (For the lead. GitHub ran all of it with the state of 15:48, which has everything of this task, run 52784536428: types, lint, recipes, content, backlog, privacy, licences and 7614 unit tests are green. Three were red, all of them in tasks that somebody else has in work: two about the letters to parents (T-106, green again at 16:00) and the guide of the creature factory, `vocabulary.test.ts` (T-233).)

## Seen from outside
- `.shots/zz-friends-look/c02-guest-gifts.es.png`: a tiny postman hangs above the X of the tray, where nothing is on its way (a guest has no gifts). The empty pages c01 to c04 are clear, but their picture is small for so much paper: about 160 points instead of 110 (the one who coordinates, 03:49 UTC)
  - **Answer:** the tiny one is the cloud ride that everybody gets once a week, on its flight into the bag (`flyRewards`): the scratch test had opened the sheet in the first second of the game. The pictures are larger now: `<EmptyState large>`, 176 points on a phone and 232 on a tablet, for every page
    that is high and has nothing else on it.

## Where it stands
2026-12-30, 15:58 UTC (page 2026-12-29-a, lane "friends"). Both screens are complete, and every remark from outside is repaired.

**Looked at by 2026-12-29-a** (the second pair of eyes: somebody who had built nothing of it, since 14:03 UTC). The code was read from the first line to the last, and both screens were played in the real app: with the tests, and with scratch tests for everything that a real server rarely says (every refusal, lost answers, a newer server, twelve
friends, four parcels, the longest names), in Spanish, with a trembling finger, big buttons, the left hand, calm motion, letters of 1.3 and 2, both voices, a closed app and without camera or network, over midnight and in the quiet hours (*One parcel a day* goes by itself at midnight; the globe sleeps, and the post does not). **Repaired, each with a test:**
- **A parcel that was shaken is not lost with the app.** The server hands over what is inside at the first shake and does not tell of it again, and the parcel lay only in memory: whoever closed the app between the two shakes never saw the picture. Now it lies in a drawer of the phone (`HELD_PARCEL`, `find`, `seen` in `hands.ts`) until its picture was on the
  screen, and comes back with its bow tied, because asking the server once more is harmless. The name of a friend stands on it, so whoever signs out empties the drawer as well (`forgetNames` in `state/session/store.ts`, a line in `docs/legal/DATA_MAP.md`).
- **Nobody hears a no to something that has worked.** When only the answer to *Send it* was lost, the second try was told *One parcel a day for each person*. A `dailyCap` after a lost answer to the same person counts as sent now (`unclear` in `GiveGift.tsx`).
- **The way back of an Android phone turns one page back**, as the round button does. Before, it closed the whole sheet from *Which treat?*, and the picture and the treat were gone; it was the same from a typed code and on every page of a trade. `useWayBack` in `nav/` is new and for every screen that has several pages (`docs/guides/ADD_A_SCREEN.md`, section 3).
  It is not `useLeaveGuard`: a guard also stops the hand that pulls the whole sheet down, and that one wants to be done with all of it. `globe/NotHere.tsx` had the same fault and uses it as well; the pages of `account`, `pairing` and the table of two families have guards of their own.
- **Whoever asks later moves the answers, too:** the page rests for 0.4 seconds whenever the list of those who ask has changed, not only when its first one has. A second touch on *No, thanks* answered the next question before.
- **Read to me** was silent on many pages: what somebody has to shake and once more, a refusal or a lost connection, nobody at the table, the own card, *One parcel a day*, the name of the face that was touched. Now each page says one thing, and the newest wins (`useSaid`, `<Heard>`).
- **VoiceOver and TalkBack:** the double tap opens a parcel (`doubleTap`), and what comes by itself is told: *Once more!*, who asks, why the camera is shut. `useSteady` knows from the start of the app whether somebody listens. At 15:31 all of it was played by ear alone, with the pretended VoiceOver
  of T-278 (`g.ears()`): a parcel, two questions, a table from *With whom?* to the end. One thing was missing: the last page of a parcel was called *Gifts*, a reader begins at the title, and it sounded as if nothing had happened. It is called *Off it goes!* now.
- **The picture in the parcel is seen as a whole.** The face on the tag lay over half of it, and a child who cannot read has only the picture: the tag swings aside when the parcel is open.
- **The phone stays awake beside the own code** (`useAwake`): the other phone needs a while to look at it, and nobody touches this one in the meantime.
- Words: *Now your grown-up says yes or no* (nobody says "still says"), *Muéstrale esto a alguien que conoces*.

**Works and was looked at** in both languages, on a small phone, a phone and a tablet, on the common Android phones of 360 points, and with letters of 1.3, 1.4 and 2.0: the page of the friends with nobody, few and many; letters and their trays; a friend, and the end of it; guest and unconfirmed
address; the rules; the scanner and its refusals; the code by hand; a parcel that arrives, is shaken, opened and read; the big box; giving in three pages with every refusal; the longest invented names.
**Played with two families** in the browser, against the real server, once more with everything that the second look has changed: all eight tests of `e2e/friends.spec.ts` and all eight of `e2e/gifts.spec.ts` (15:35 to 15:54, in parts), and of `e2e/scanner.spec.ts` the three about the camera (14:57; the two about texts 08:03). `ScanWindow.tsx` has changed: the tests of T-061 and T-071 that lock a camera or read a code pass with it (13:29 to 13:33). `features/friends` is green.
**Laid out between the bars of a real phone** (12:19 to 12:49, `belowTheEdge` in `e2e/support/bars.ts` and pictures of every state on 360 x 640, 360 x 740, 375 x 667 and 390 x 844 with their bars, also with letters of 1.3): the window of the camera, the envelope of a guest and the box of a parcel were too large there and are not any more. What has to be touched or read at once is seen on all of
them. Below the edge go on only the rules, the own card while somebody asks, and the last sentence of *nobody yet*.
**Tried as other people** (`everybody` with these two screens, all of it from 13:39 to 13:48; large letters, a step larger, ears only, big buttons and the quick finger once more after the second look, 15:08 to 15:12): large letters in both languages, letters a step larger on the most common phone, ears only, calm by the switch and by the wish of the phone, one hand with big buttons, without colours, a quick finger, a phone that is folded while they play, and one that folds like a book.
**Laid out a second time as a real phone does it** (`unlikeOnAPhone`, 10:12 to 10:31): every state of both screens, on 320 points with letters of 2 and on 360 with usual ones, and the longest names. Nothing is wrong there; the one place that differs is explained in T-271.
**Release checklist:** 6.1 and 6.4 are played there with two and three phones, 6.3 is what the page offers (twelve pictures and a treat, nothing to type), 6.2 is proved by the server tests of T-080 (`test/friends/gifts.test.ts`, "Zebra123" and "Quagga456").
**The documents** say that friends and gifts exist: `STORE_FORMS.md`, `SAFETY_CONCEPT.md` section 3, `docs/store/README.md`, `docs/UX_BLUEPRINT.md` section 10; the new shared parts stand in `docs/guides/ADD_A_SCREEN.md`.

**Missing:** no real child has played it yet: that is step 2 of T-004. In `npm run check` one test of somebody else is red at 16:00, the guide of the creature factory (T-233, in work); see the last box above. In the real Android app the six scenes `together-…` were taken and looked at by 2026-12-30-a at 13:24 (see the end): everything stands as in the browser. In the iPhone app nobody has seen them, and taking them pushes to GitHub, which this lane must not. The window of the camera is in none of the scenes, so the phone that rises in it was only seen in the browser. **The whole game was played there** with the state of 12:02 (run 52745828544, until 13:18, about 675 tests): all seven of `friends`, all six of `gifts`, all four of `scanner` and every part of `everybody` are green; the nine red ones belong to other screens.

**Next step:** none that this task waits for. When a Mac of GitHub is free: `npm run look -- iphone -g together`, six pictures of friends, parcels, tables and questions from the real iPhone app.

**Decisions** (each with its reason):
- Who is asking stands **above** the own card, not below it: it is the only thing on the page that needs an answer, and on a small phone it would lie below the edge.
- *Find somebody you know* and the page of one friend are trays (`nav.tray`) of `friends`: a sheet of our own would lie below the tab bar, and nobody else opens them.
- *Send a gift* chooses the friend at once: `Screens.gifts` takes `{ to?: playerId }`.
- A tap on the parcel counts as one shake. Whoever cannot drag opens it with two taps, without any setting.
- A question is a **letter**, a gift is a **parcel** (*"Your letter is on its way."* instead of "The parcel with your question…"): two words for two things, otherwise a child looks for a gift.
- A letter is a low row on the page and opens a page of its own, with the picture of its way: who has said yes, and who decides now. *Take it back* is there. With a button in each row one letter was 150 points high and pushed the friends out of sight.
- Friends sit as faces in a grid, not in rows: pictures first, twelve people on a page instead of four, and one touch opens the page of a friend.
- A no takes the letter away on both phones, without a word (T-080 decided it: *no*, *take it back* and *end it* are one and the same for the server). The page of a letter therefore closes by itself as soon as somebody has answered: after a yes, a late touch on *Take it back* would have ended the new friendship.
- *Yes, please* and *No, thanks* have the same kind and the same size: a no is as fine as a yes, and nothing pulls to one side. The question says what a yes means: *"Would like to be friends. Do you know each other?"* On every phone they stand below each other, on a tablet side by side:
  one line each needs 440 points beside each other (`SIDE_BY_SIDE` in `Asking.tsx`), and no phone has them. Both are seen without scrolling on seven sizes with letters of 1 to 2 (measured 11:43 to 11:54). Before, they lay behind *Find somebody you know* on 320 x 568 with letters of 1.15 to 1.3.
- **A yes on the phone of a grown-up** needs the question for grown-ups: before *Yes, please*, and before the letter to somebody whose picture was scanned. That yes counts at once, and a child often has this phone in its hands. The phone of a child asks nothing, because its grown-up is asked anyway;
  a no, *Take it back* and an end are free everywhere. The same letter is not asked about twice when the postman was asleep. Whoever closes the question reads *This one is for your grown-up. Call them over!*, and the button is the teacup with *Ask your grown-up*, not *Try again*: nothing went wrong.
- **A parcel with a picture that this version does not know** (from a newer one) is not shown (`lyingThere` in `gifts.ts`). It stays with the server until the phone has the next version: opened now, nobody would ever see what it says. Before 11:17 it made the page stumble.
- Nobody at the table yet: three pictures (camera, teacup, two friends) tell the way instead of a sentence about emptiness.
- The rules begin with the first rule. The line with the day of the text stands at the end: it is for grown-ups who look for it.
- **In the window of the scanner another phone rises**, with a page and a QR picture on it, stays for three seconds, goes again and comes back after six (`services/scanner/Example.tsx`, since 13:21): a child who cannot read sees what has to be held where, right where it looks. Before, the phone stood below the
  sentence and took the room that was left, and since the page counts with the bars of a phone there was none on any phone, only on tablets (measured 13:15 on eight sizes). The pages of T-061 and T-071 look for the same thing, so they show it as well. With the tip after twenty seconds it comes at once; in calm mode it only comes at the
  beginning and with the tip, and does not move. It is cut out of paper with a white edge, so that it is seen in front of a dark room and of a bright table. *Try again* and *A grown-up can type the code* stay at the bottom, also on a small phone.
- The parcel in the hands (`hands.ts`) outlives the sheet: the server hands over the content with the first shake, so whoever closes the sheet then finds the loose paper again later. Nothing that somebody has sent stays unseen.
- The treat hops into a small satchel on the sheet itself instead of `<Rewards>` and `flyRewards`: the bag of the frame lies behind the veil of a sheet, and a treat would fly into nothing.
- Parcels wear the favourite colour of whoever has sent them, and the face hangs on a tag: a child who cannot read sees from whom it is.
- Sending takes at least 750 ms: a fast answer would take away the moment in which the bow is tied.
- A refusal while scanning takes the place of the hint below the window: always visible, and nothing jumps.
- **Whoever was chosen may leave the table while the parcel is packed.** The first page comes back then, and it stays: `<PeoplePicker>` chooses the only one who is left by itself, and before 07:45 the parcel for dad went on to the aunt without a word. Now everybody sees whose face hangs on it before
  the next step (`choose` in `GiveGift.tsx`, played in `e2e/gifts.spec.ts`, "friends of other families"). What was chosen stays in the box.
- **A second touch never does something that nobody has seen:** each screen here has pages that take each other's place, and *Only the picture* (which sends the parcel) lies where *Next* was. `<FirstMoments key={page}>` at the end of `GiveGift`, `OpenParcel`, `FindFriend`, `FriendsScreen` and `ChildFriends` catches
  what a quick or trembling finger does in the first 0.4 seconds. `tremble()` in `e2e/support/tremble.ts` plays such a hand.
  **For everybody:** the page below a question that has just been answered rests as well (`BetweenScreens` in `nav/Screens.tsx`). On phones of 320 x 568 and 360 x 640 *Send a gift* lies below *Stay friends*, and the second touch opened the parcels (measured; played in `e2e/friends.spec.ts`).
- **With larger letters on a small phone** *Find somebody you know* moves to the end of the page while somebody asks (`ROOM_FOR_BOTH` in `FriendsScreen.tsx`, 500 points counted in the letters of the owner): at the bottom it lay over the two answers.
- **A name is said once.** Where it stands beside the face, the face has none for the ear (`<KeeperMedallion label="">`).
- **Questions stay in the order in which they came** (`sorted` in `friends.ts`; the server tells them in this order), everybody else sits by name: a new question that pushes the first one down would get a *Yes, please* that was meant for somebody else.
- **Whoever asks comes first:** while a question waits on the page, *Find somebody you know* is paper-coloured. A page has only one next step.
- **Phones of 360 points** are the most common ones with Android. The own card is computed from the width (picture 53 % of it, the name keeps its room beside it), and below 700 points of height the picture is 148 points, so that the friends below it are seen.
- **What is free between the two bars of a phone decides, not the whole height** (`useFreeWindow` in `ui/surfaces/free-window.ts`): a phone of 640 points has only 568 of them, and a page that was computed with 640 hid its last sentence behind the buttons. A browser has no bars, so no picture showed it.
- **The window of the camera and the empty pages also look at the letters:** large ones take the room from the picture, never from a sentence or the only button (`FOR_LETTERS` in `ScanWindow.tsx`, `tight` in `ui/surfaces/Quiet.tsx`). On a low phone with larger letters the window leaves out the small camera above its reason (`drawn`): it cost the 56 points that *Open the camera*
  needs, and that button wears the same picture. With letters of 1.3 the button is seen on 320 x 568 and 360 x 640 now (measured 13:49); with 2.0 the page of a phone of 640 points scrolls.
- **In a ribbon the picture gives way to long lines** (`isTooLong` in `ui/surfaces/title-look.ts`, for every screen): *que conoces* stays together and touched both edges of the ribbon on 320 points with letters of 1.3. Before, only a single long word had this right.
- While something is packed, all twelve pictures are seen at once: on a low phone their places get smaller (never below `TOUCH`, 56 points) and so does the box, because nobody chooses what lies below the edge. With big buttons they stay large and the page scrolls.
- A note grows by a quarter at most on a phone lower than 640 points: with the largest letters one sentence would fill the page, and nothing would be left of what it speaks about (`ui/surfaces/Note.tsx`).
- The last two or three words of every sentence hold together (`\u00a0`): a lonely last word looks like a mistake in a large title.
- `dailyCap` is remembered on the phone for this player and this day, so that the first page says it before somebody packs for nothing. The server still decides.
- **For everybody:** a `<LongList>` above a footer now runs out softly at its lower edge, as a page does (`ui/surfaces/room.ts`, `Page.tsx`, `LongList.tsx`). Before, faces and cards were cut hard there; this also concerns `garden/Everybody.tsx` and `match/TeamTable.tsx`. The window of the scanner takes half of
  the screen on a tablet, before it was a stamp of 320 points there.
- The tag of a parcel hangs **in front of** the picture of the inside, and a refusal takes the place of the line below the parcel, so nothing jumps.
- On a phone lower than 640 points (`isLow`) the parcel, the satchel and long words are smaller, and the name below them grows by a quarter at most: the treat must never be cut, because it is what a child looks for. Measured 11:16 to 11:22 with letters of 1, 1.3 and 2: nothing of it is cut on 320 x 568 and 360 x 640.
- On the scanner page *Try again* takes the place of *A grown-up can type the code* while there is something to try again: the code was read already, and typing it finds no answer either.
- Four parts moved into the interface kit because trades need them as well: `<MarkedFace>` (a face with a small sign), `useSaid` (a question that is read aloud), `<Trouble>` (a list that did not come, with *Try again*), `<Note>` (why something was not possible).

**Seen from outside** (T-099, 07:53 UTC): on a real phone the button *Try again* never moved below the words of `ui/surfaces/Trouble.tsx`, because a row wraps there only when more than one thing in it may shrink. **Repaired** 08:35.

**Seen from outside** (2026-12-30-a, 09:20 UTC): the number on a treat in `features/friends/Packing.tsx` may become a dot of four points on some phones, also with normal letters. Its line is 20 points high, its box (24 with a border of 2) as well, and Android rounds the line up to whole pixels but not the box; then a line shrinks without
an end (T-104, last remarks). `style={{ lineHeight: 17 }}` on that `<Words>` is enough, as in `features/bag/Pockets.tsx`. **Repaired** 09:29.

**Seen from outside** (2026-12-30-a, 10:18 UTC, the complete run 52718295866 on GitHub): `gifts.spec.ts:43` *a parcel is packed on one phone and shaken open on the other* needed more than its 450 seconds there (150 with the patience of a slow machine, two phones and many pictures at once), and the browser was closed in the middle of a picture.
Two tests of half the length are better than a larger number: the packing with its pictures, and the opening, which begins with a parcel that the server has already.
**Repaired** 11:12: there are two now, 36 and 31 seconds here. Why it was so slow there: a switch of the browser let SwiftShader draw every page (T-268, "Seen from outside"). It is out of `e2e/playwright.config.ts` since 10:56.

**Seen from outside** (2026-12-29-a, 10:53 UTC, from the builder of T-061): `services/scanner/ScanWindow.tsx`, about line 137: when the camera is `unavailable` or `stuck`, the hint for a working one (*hold it above the picture*) still stands below the shut window.
**Repaired** 11:29, also for a camera that is locked. `ScanWindow` has a new `said`: what came of the last code. It takes the place of the hint and stays, whatever the camera does. The place below the window is always there, so nothing jumps.
Since 12:14 the window itself says aloud what it shows, on all three pages that use it: a page cannot know what the camera does, and a child who cannot read heard *Hold the other phone in front of it* before a locked window.

**Seen from outside** (2026-12-30-a, 11:12 UTC, from the look at everything that protects a child), please before you say `done`: **on the phone of a grown-up, a yes to another family is a matter for the question for grown-ups.** A child often has that phone in its hand, and a yes given there is the yes of the grown-up. So `askOnce()` before
`POST /v1/friends/:id/accept` in `Asking.tsx`, and before the first `POST /v1/friends` in `FindFriend.tsx`, also after a scan, as it is already there for a typed code. On the phone of a child nothing changes, because the grown-up is asked anyway. A no, taking back and ending stay free. One test: without the answer nothing leaves the phone.
Smaller, in `services/scanner/ScanWindow.tsx`: the button to the settings of the phone (camera refused) asks first when the profile is the one of a child.
**Repaired** 11:29, all of it: `answer` in `Asking.tsx`, `mayGo` in `FindFriend.tsx`, `unlock` in `ScanWindow.tsx`. Played in `e2e/friends.spec.ts` (*a yes on the phone of a grown-up needs the grown-up*) and `e2e/scanner.spec.ts`. See *A yes on the phone of a grown-up* under *Decisions*.

**Seen from outside** (2026-12-30-a, 11:25 UTC, `npm run e2e -- everybody -g "most common phone"`, 360 points and letters of 1.3): in `features/friends/Asking.tsx:59` the two answers lie side by side from 360 points on, so *Sí, por favor* needs three lines there. `useCrowded()` does not help (277 points). `width / fontScale < 360` would put them below each other.
**Repaired** 11:41, and further: they stand below each other on every phone now, see *Yes, please* under *Decisions*.

**Seen from outside** (2026-12-29-a, 11:40 UTC, from the look at T-061): in `services/scanner/ScanWindow.tsx` `share` counts the whole height of the phone. A cheap Android phone has 360 x 640 points and a closed one that folds 400 x 640, and the bars at both ends take 48 to 72 of them. With two buttons at the lower edge (a grown-up who joins a
family) the window is 288 points high there, and the sentence below it, *This is the code from before*, lies behind the buttons. `share(height - top - bottom)` with `useSafeAreaInsets()` makes it 243: tried with a window of 639 points, and the sentence stands free in all four states. On an iPhone SE (667, one bar of 20) nothing changes.
→ Seen at 12:30 UTC with `useFreeWindow()`: right on all eight phones, in every state of `ReadCode`. Thank you.
**Repaired** 12:20, and at 12:48 for larger letters as well. The same rule stands everywhere in these two features and in `EmptyState` now, see *What is free between the two bars* under *Decisions*. `belowTheEdge(game, '[data-testid=scan-words]')` in `e2e/friends.spec.ts` holds it.

**Seen from outside** (2026-12-30-a, 12:24 UTC, last words from the look at everything that protects a child), only texts, for `docs/legal/{en,es}/community-rules.md` and `STORE_FORMS.md`, which are in your list:
- Rule 2, en: *Ask them first: is this friend yours?* es: *Pregúntales antes si es de su familia.* The question in the app and the letter say the same.
- en 23-24 *That is all*, es 23-24 *Nada más*: the live Cheer-Off of two families is missing. en: *Families who are friends can also cheer together at one table, live, with the same twelve pictures. The code for the table has to be told outside the game.* es: *Las familias amigas también pueden animar juntas en una mesa, en vivo, con los mismos doce dibujos.
  El código de la mesa hay que decirlo fuera del juego.* Then the file belongs into the second list of `tools/test/promises.test.ts`, which holds this promise in all texts.
- The table (en:43, es:43) promises a pause of trades and friends alone, and there is no such switch: en *We may pause the profile*, es *Podemos pausar el perfil*. The terms say it since 11:47.
- `STORE_FORMS.md`, *When* of the location: *once when an adult places the globe, and during a walk while the app is open on the screen. No background location.*

**Repaired** 13:00, all of it, and `promises.test.ts` holds the sentence about the table. Two things are a little different from the words above. The rules speak as "we", so rule 2 asks *is this name yours?*, because the name is what somebody can ask about. And the form for the location says as well that the place of the globe stays in the safe of the phone and that our
server hears the number of a large square of the map: once the form speaks about the placing, "not stored" alone would not have been true.

**Seen from outside** (2026-12-30-a, 13:24 UTC): **your next step is done for Android.** `phone -g "together-"` took all six pictures in the real Android app (native build of 12:57 UTC, look `phone-mya5ntxd`, every one looked at): the friend who asks and the own code, the parcel with its bow and the hand that shows how to shake it, the twelve pictures for a gift. Everything stands as in the browser, nothing is cut, no complaint of the app.
The same for the iPhone needs a free Mac of GitHub, and they are rare today (one was free from 12:51 to 13:12 UTC). It is not worth waiting for: whoever plays it next can begin.

**Seen from outside** (2026-12-30-a, T-278, 14:15 UTC): `features/friends/Parcel.tsx`, on the `Animated.View` with `testID="parcel"`: `{...doubleTap(push)}` (from `ui/index.ts`) instead of `accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={push}`. Without it the double tap of VoiceOver does nothing on an iPhone, and a child who does not see cannot open a parcel. Then delete the line of `Parcel.tsx` under `WAITS` in `apps/mobile/test/ui/gestures.test.ts`.
**Repaired** 14:16, played by `doubleTap()` in `e2e/gifts.spec.ts`.

**Seen from outside** (2026-12-30-a, second look at T-278, 14:40 UTC): thank you for the parcel. A reader begins at the title of every new `Page` now, also inside of one screen, so *Whom?*, *Which picture?* and *Which treat?* of `GiveGift.tsx` are heard. One thing is still silent, in `services/scanner/ScanWindow.tsx`: somebody says no to the camera, and nobody
says why the window is empty. `accessibilityLiveRegion="polite"` on `<Words align="center">{t(`shell.scan.${shut}`)}</Words>` does it. Smaller: `friends/use-steady.ts` can be `bigButtons || useReader()` (`useReader` from `ui/index.ts`), which knows the answer from the start of the app and not a moment later.
**Repaired** 14:40, both. `news()` in `e2e/support/voice.ts` finds such words in a test.
