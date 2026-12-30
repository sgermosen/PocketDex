# The app on a real phone

A browser, an emulator and a simulator show almost everything. The rest needs a phone in a hand, and nobody had one while this game was built. This page says how a phone gets the game,
and what to look at then: [the sheet](#the-sheet).

How the app works inside: [ARCHITECTURE](../../docs/ARCHITECTURE.md#4-the-app). How it reaches the stores: [DEPLOYMENT](../../docs/DEPLOYMENT.md#4-build-and-submit-the-apps).

## How a phone gets the game

`–` = nobody has done it with a real phone yet. Whoever is the first writes the day there, and corrects what was wrong on this page.

| App | You need | Take it for | It cannot | Done |
|---|---|---|---|---|
| **A. From GitHub** | An Android phone and five minutes, no computer: [DEPLOYMENT, 1.3](../../docs/DEPLOYMENT.md#1-everything-on-your-laptop) | The first look, speed, warmth, battery, steps, big letters, sounds, saving a picture | Everything with a server: family, friends, shop, real streets, later globes. No iPhone can install it, nor a phone whose Android has only 32 bit (some of the cheapest): take C there | – |
| **B. Debug build** | A computer and a cable. For an iPhone a Mac with Xcode and an Apple account | The real room, typing, two phones with each other, the pretend shop | Show how fast, warm or hungry the game is: it is several times slower. Start without the computer | – |
| **C. Release build for your server** | As B, and [staging](../../docs/DEPLOYMENT.md#2-staging-in-one-evening) with real maps | Walks through real streets. On an iPhone also everything that A is good for | Real payments, real proofs | – |
| **D. The same with test controls** | As C | Packs of later globes, measuring. The tab ⋮ at the left edge gives friends and changes the hour | Feel a real walk: steps, compass, position and clock are pretended in it | – |
| **E. From the test track** | The store accounts ([T-003](../../tasks/T-003-create-the-store-accounts-and-products.md)) | Buying, proofs, the last look before a release | - | – |

### B. A debug build

Other projects call it "development client". Here it is nothing but the debug build, there is no extra library for it.

```bash
npm ci && npm run assets && node tools/bundle-assets.mjs    # once, in the root of the project
npm run dev -- server                                       # stays open in its own window

cd apps/mobile                                              # in a second window
export APP_VARIANT=development                              # own name and own place, next to the game from the store
npx expo run:android --device                               # on a Mac also: npx expo run:ios --device
```

**How the phone finds the server on the computer:**

- *Android with its cable:* `adb reverse tcp:8787 tcp:8787`, again each time the cable was pulled out.
- *iPhone, or Android without a cable:* phone and computer in the same Wi-Fi, and `export EXPO_PUBLIC_API_URL=http://192.168.0.10:8787` with the address of the computer before the last line.

Only a debug build may talk to an address without `https`, and only this one brings the pretend shop and a pretend proof of being genuine by itself ([`src/config.ts`](src/config.ts)). An iPhone may ask whether the app may look
for devices in this network: yes, because it fetches its program from the computer. No other build asks that.

**The menu for programmers:** shake the phone (Android with a cable: `adb shell input keyevent 82`). *Real room* opens the camera view for one friend or three, before the screens have doors to it
([T-098](../../tasks/T-098-open-the-real-room-and-put-the-globe-on-the-table.md)). *Gallery* shows every part of the game in all its states, one button for each page.

**Never walk with the *Live map* in this app:** its server draws an invented town, and the paths lead across real streets. *Steps* and *From the sofa* are fine.

### C and D. Release builds

The commands of C stand in [DEPLOYMENT, 2.3](../../docs/DEPLOYMENT.md#2-staging-in-one-evening). D is the same with one more line before them: `export EXPO_PUBLIC_HARNESS=1`.

- **Gradle does not notice when one of these variables changes** and packs the program of the last build again. So `rm -rf android/app/build` in between. Xcode notices it.
- An app with test controls or with the pretend shop must never reach a store. Both workflows look into the finished app (`tools/native-privacy.mjs`) and stop when they find them.
  Into an app that was built on your own computer nobody looks but you: [DEPLOYMENT, way B](../../docs/DEPLOYMENT.md#way-b-your-computer).

## The sheet

Fill it in here, one column for each phone. A phone that folds gets a column of its own ([T-170](../../tasks/T-170-run-properly-on-folding-phones.md)).

- `–` nobody has tried it yet · `ok, 14 Jan` · `T-301` it does not work, and this task says what happened. A new task needs the phone, the line of this sheet and what you saw ([how](../../tasks/README.md)).
- When something has changed in the app since, its lines go back to `–`. Before a release the reviewer goes through all lines that say `–`.
- **Everybody can read this page.** No name, no address, no street, no picture of people or of a room. Whoever helps is "a child of five".

| | iPhone | Good Android phone | Cheap Android phone |
|---|---|---|---|
| Model and its year | – | – | – |
| Memory, version of the system | – | – | – |
| App (A to E), number of the run or commit | – | – | – |

### P. Packs, and what was played

*Why a phone:* a browser keeps its packs only until the page is closed.

| | Do this | Right is | iPhone | Good | Cheap |
|---|---|---|---|---|---|
| P1 | A or C. Flight mode on, then the first walk up to the campfire. Close the app, start the phone anew, open the game | Globe, friends, voices and music are there as before | – | – | – |
| P2 | Install a newer app of the same kind over it | Everything that was played is still there | – | – | – |
| P3 | D. ⋮ and *A friend*, until somebody from another globe comes | It is an egg first, and itself within a minute, with its voice | – | – | – |
| P4 | Then flight mode on, close the app, start the phone anew, open the game | Nobody is an egg again | – | – | – |
| P5 | Install a newer D over it | The same | – | – | – |
| P6 | A or C. Look at the storage that the phone shows for the game (its settings, *Apps*). Then half an hour of globe and garden, another app in front, and look again | It has not grown by more than 30 MB | – | – | – |

### R. The real room

*Why a phone:* neither an emulator nor a simulator has this camera view. With B: shake, *Real room*. The worst things come first.

| | Do this | Right is | iPhone | Good | Cheap |
|---|---|---|---|---|---|
| R1 | *Close the camera*. Another page above it. Another app. The screen locked | One second later the green light of the phone is out (Android has one from version 12 on) | – | – | – |
| R2 | Away and back in every moment: press the side button while the curtain closes, while Wick looks for the floor, and with a friend on the carpet. A phone call. The control centre | The app is still there, and the normal picture comes back | – | – | – |
| R3 | Five times in and out | Nobody is white or grey, the Mist still thins, and the memory does not grow (Xcode: *Memory*, Android Studio: *Profiler*) | – | – | – |
| R4 | Google's service for the camera view is missing. It is too old. Say *no* in the Play Store | The notice for grown-ups comes first, and after a *no* it comes again with the next touch. Never the store for a child who is alone | iPhones do not need it | – | – |
| R5 | A phone that cannot do it at all (after T-098) | No button, and no word that something is missing | – | – | – |
| R6 | Write down the seconds until a friend can come: in a bright room / in a dark one / outdoors | In the dark Wick asks for some light, after a while for a carpet or a patterned floor | – | – | – |
| R7 | Walk once around a friend | 35 cm to one metre tall (a tiny one less, a big one up to 1.30 m), feet on the floor, always in the same place | – | – | – |
| R8 | Look at the floor below it and at the air around it. Touch it | A soft shadow and no black square. The box that feels your finger cannot be seen, and the friend answers | – | – | – |
| R9 | Hand on the lens for five seconds, ten times | It stands where it was, at most a hand beside it | – | – | – |
| R10 | From the Mist to the true colours, once with *Save battery* switched on | The Mist is silver, never like soot | – | – | – |
| R11 | *Photo spot*: three friends in the real room, then save the picture (after T-098) | The room **and** the friends are on the picture | – | – | – |
| R12 | Take the camera away in the settings of the phone while the game is open. Then give it back | Wick says who can switch it on. Afterwards it opens | – | – | – |
| R13 | Walk a few steps while the camera is open | It closes: first we stand still | – | – | – |
| R14 | The globe on the table (after T-098) | 40 cm wide, its streets can be made out, and it stays on the table | – | – | – |

### H. Hand, ear and pocket

*Why a phone:* this is what a machine does not feel. With app A, C or E, never with B or D.

| | Do this | Right is | iPhone | Good | Cheap |
|---|---|---|---|---|---|
| H1 | Ten minutes of real room with three friends (after T-098) | At most 5 % of the battery, warm like a hand, no warning of the system | – | – | – |
| H2 | Thirty minutes of walking with *Steps*. Write down percent and warmth | At most 10 % on the cheap phone and 7 % on the others: [the limits](../../docs/ARCHITECTURE.md#fast-enough) | – | – | – |
| H3 | Count 100 steps: phone in the hand, in a trouser pocket, in a bag, each time with the screen off | Between 90 and 110 arrive, at the latest when the game is open again | – | – | – |
| H4 | Turn around once to the right, with the phone upright and lying flat | The Keeper turns once to the right. On the *Live map* north is north | – | – | – |
| H5 | *Vibration* on and off | It can be felt, it frightens nobody, and off is off | – | – | – |
| H6 | A meeting with the right hand, then *Left hand* and the same with the left one. Draw the ribbon slowly, then as quickly as a child, once with a thumb on the edge of the glass | The thumb reaches all that is important. The light stays under the finger, and the resting thumb takes nothing. The silence before the colours come back feels like holding one's breath, not like waiting | – | – | – |
| H7 | The largest letters of the phone, in both languages of the game: welcome, globe, a meeting, album, settings, and the page *Thank you* at the end of them. Then the wardrobe, the page of a friend and the leaf of a festival | No word is cut or broken in the middle: a long one becomes smaller until it fits. No number on a badge or a button is only a dot. Every button can be reached, and where there is no room for words beside it, it moves below them | – | – | – |
| H8 | VoiceOver or TalkBack: welcome, first walk, a meeting, the pots in the garden. Then the album (turn its pages), the page of a friend with its trays, the Glow-Up for two, wardrobe, stall, journey, Cheer-Off, the kitchen table with its jar, stickers on a photo | It can be played without looking, and the order makes sense. Somebody jumpy counts aloud before every hop (*Tippy Tap*): no browser knows that a screen reader is on. Four things are said without a finger on them, each once: Wick on the globe when he says something new, the number of a stepper in the family store (touch *more* five times quickly: the fifth counts), a feeling that was right in a meeting, and a note that passes. The same with *Read to me* switched on: one voice, not two. A question (*To the campfire* on a walk) and the sum for grown-ups are heard as soon as they open, beginning with their title, and so is every new page of the account. At the door of the welcome the three rules are said before *Shall we go for a walk?*, and nothing cuts them off. A double tap on the wooden grip closes a sheet, and on a thumb of the handshake it puts the thumb down and lifts it again | – | – | – |
| H9 | *Read to me*, in both languages of the game. Once more in flight mode. In the middle of a story press the side button, then again with another app in front | Each language has its own voice, and the music goes on below it. Without a network it speaks, too: the phone chooses the voice, and some need one. It is silent at once when the phone goes away, and says nothing in the pocket | – | – | – |
| H10 | Your own music before the game starts. An iPhone switched to silent | Your music goes on. A silent iPhone keeps the game silent | – | – | – |
| H11 | Walk for ten minutes without touching the phone. Lay it down for six minutes in the middle of a walk. Look at the globe without a walk | On while you walk, off after about five minutes in which it lies still, and without a walk as always | – | – | – |
| H12 | A walk of ten minutes with the open game in a trouser pocket, the glass to the leg | At most one page is open afterwards that nobody has opened. If there are more, a task is missing for it | – | – | – |
| H13 | A podcast on headphones with a button. Open the game, touch this and that, press *pause*. Play for two minutes, press *play*. Then both once more with another app in front | The podcast stops and goes on each time. The game keeps its sounds, and never starts or stops them for the headphones | – | – | – |
| H14 | A walk with less than 15 % of battery. Then plug it in | One sentence, once, afterwards only the small sign. Plugged in, both are gone. (An iPhone tells its battery in steps of 5 %) | – | – | – |
| H15 | Switch a tablet off until its battery is really empty. Start it without a network, so that its clock is wrong, take a short walk, make a friend, go home into the Wi-Fi | All new friends are still there | – | – | – |
| H16 | Eight friends that are new in the album, one leaf after the other. Then hatch somebody from a dream pot | The sounds do not run into each other. Friend, sound and card follow each other without an empty moment | – | – | – |
| H17 | *Calm pictures* on, then the garden, a meeting and the campfire, looked at by somebody who gets dizzy easily | It is calm: the camera glides slowly or stands | – | – | – |
| H18 | The walk of H2 with the sounds as they are on a new phone, half of it from the loudspeaker and half with headphones, in a park and beside a street. Go to the edge of the globe once. Afterwards *Sounds* to zero | Somebody who listens for the steps hears them, nobody else does. Birds, wind and, when the lanterns are lit, crickets come softly, go on without a gap or a click, and are forgotten after a minute. Nothing sounds like a car, a bell or a voice, and every real car is heard. At zero only the music is left | – | – | – |

### S. System

*Why a phone:* here the questions and windows of the system itself appear.

| | Do this | Right is | iPhone | Good | Cheap |
|---|---|---|---|---|---|
| S1 | *Photo spot*, *Keep it* | iPhone: one question, only for adding pictures. Android 11 and newer: no question. Android 8 to 10: the phone lets you choose a folder. The picture is there, and after a *no* the game says that it was not kept | – | – | – |
| S2 | The door for grown-ups: with a face or finger, and on a phone without any lock | The question of the phone, well above the page. Without a lock a multiplication, on a card with a title and a reason above it | – | – | – |
| S3 | Type. B: shake, *Gallery*, *Typing*, then *Password* on the page, *In a sheet* and *In a question*. With and without the row of suggestions. After Android's back button has closed the keyboard, the same field again. After another app was in front. On an iPad with the floating keyboard | The field with its note and *Go on* stay above the keyboard, all comes back when it closes, and pulling the page puts it away. **Android once below version 15 and once from 15 on** | – | – | – |
| S4 | A code between two phones: *A code for ...* on one, *A child* on the other. Then once more with the camera app of the phone | Read in a second or two, no wrong corners on the camera picture. From the camera app the game opens and asks for a grown-up | – | – | – |
| S5 | Open a page in the internet, *Write to us* on a phone without a mail app, *Export* (on an iPad too) | The page opens, somebody says what is missing, and the window for sharing stands on the screen | – | – | – |
| S6 | The reminder of a walk for the next day ([T-027](../../tasks/T-027-one-reminder-of-a-walk-for-grown-ups.md)), with a restart of the phone in between | It comes once, at the right hour, and a touch opens the game | – | – | – |
| S7 | Set the phone to Spanish, install anew, let it ask for everything | Each question gives its reason in Spanish (on Android the words are those of the system) | – | – | – |
| S8 | A call and an alarm in the middle of a meeting | It goes on where it was, with sound | – | – | – |
| S9 | The question for the position, each time in a new game: *no* once, *no* for good, *only this time*, and only the approximate place (iPhone, Android from version 12) | Three different sentences. The button to the settings comes only after the last *no*. The map can be pushed to the own street in every case | – | – | – |
| S10 | Android: answer *only this time*, close the game, start a walk with the *Live map* on the next day | The phone asks again, and *Ask once more* brings its question and never a button that does nothing | – | – | – |
| S11 | Two phones at one Cheer-Off of the family. They find each other by the four pictures. In the middle one of them is locked for half a minute, then the other one changes from the Wi-Fi to the mobile network | The same chair at the same match, nobody is thrown out, and both have won once | – | – | – |
| S12 | The child is outside with its own phone. The grown-up at home makes the globe smaller and the evening earlier | It arrives, the sun sets, and nothing is lost | – | – | – |
| S13 | *How shall we walk?*, then *Is a place here not safe?*. Close the game and open it again | Nobody waits at that place any more | – | – | – |

### V. View and touch

*Why a phone:* its graphics chip and a real thumb. All of this was only seen in a browser, on an emulator or on a simulator.

| | Do this | Right is | iPhone | Good | Cheap |
|---|---|---|---|---|---|
| V1 | Welcome, globe (also while you walk), a meeting, garden, album, wardrobe, photo spot: look at every edge | No black or pale holes at the edge of the picture or in the ground of the globe, the way lies whole on the quilt, no grey or white sheets, nobody without colours | – | – | – |
| V2 | A minute in front of the lamps and wells of the globe | They sway without a stop, and one that was far away goes on where it was | – | – | – |
| V3 | Leaves, stars and snow around clothes, the Mist, the glass of the wardrobe | Small and soft, in the same size as in the browser | – | – | – |
| V4 | Album: turn pages with a finger from the edge. Then drum: quick fingers, lazy ones, two hands in turn, and one hand while the thumb of the other rests on the page | The page follows, and the gesture "back" of the system never gets in between. One page for every finger, never two, and none for "back" or for the thumb | – | – | – |
| V5 | Two thumbs of two people: wake the lantern, the glow-up. Bring a treat to a mouth | Both are felt at the same time, no window of the system opens | – | – | – |
| V6 | All eight soothing games | The picture follows the finger, and nobody loses because the phone was slow. The felt heart that gets warm, the Mist of the shy one and all sparks are there: over the 3D picture no emulator could draw them | – | – | – |
| V7 | Cheer-Off: touch when the ring fits | It counts as you have seen it. Otherwise change `lateMs` in `balance.ts` | – | – | – |
| V8 | Count the seconds from the touch on the icon to the first page, and on to the globe | The first button answers after 5 s at most on the cheap phone and after 3 s on the others: [the limits](../../docs/ARCHITECTURE.md#fast-enough) | – | – | – |
| V16 | D. Close everything else. ⋮, *Speed*, *Measure*: six minutes in which nobody touches the picture. Then ten minutes of globe (⋮, *Walk*), and once more. Copy both answers below this table | On the cheap phone the slowest tenth is at most 40 ms, on the others 20. [All limits](../../docs/ARCHITECTURE.md#fast-enough). Between the two answers the level falls by one step at most | – | – | – |
| V17 | A new installation of A, and the first five minutes without a pause | *Is this you?*, *How does it feel?*, the door and the garden never ask about an empty place: somebody painted stands there first, and nobody jumps when the real one comes | – | – | – |
| V9 | Fingers that are quicker than the glass: touch the Light at the top twice as fast as you can, *Back* twice, the ground beside a sheet twice | Each time one thing happens, not two. On Android no friend hops behind it and no slider moves in the first moment | – | – | – |
| V10 | *Where the globe stands*: push the map with one finger, draw two fingers together, touch *Place it here* with a finger still on the map. Then *Show the code*, and press the button for the open apps. Find one address that somebody tells you | The map follows the finger without a jerk, is sharp when it rests, and the globe stands where the pin was. The small picture of the game shows no code (Android: [T-205](../../tasks/T-205-keep-the-code-of-the-globe-out-of-the-list-of-open-apps.md)). The streets have their names, also with ñ, ß and ř, and the address is found in seconds: no emulator could draw this map | – | – | – |
| V11 | A phone with a notch or a hole for the camera: a note at the top over the globe and over a sheet | The way back and the button of the campfire stay free. It can be pushed away upwards, and goes by itself | – | – | – |
| V12 | The globe on the table: walk around it, touch it, let it grow | Streets one millimetre wide do not flicker, the snow is dense and falls smoothly, and growing does not jump | – | – | – |
| V13 | Open the Glow-Up of a friend and count until the friend stands there | No child presses the button in front of an empty stage | – | – | – |
| V14 | *Save battery* on: the garden at night, the campfire, a walk in snow | No dark edge around shadows, glows and flakes | – | – | – |
| V15 | Settings, *Privacy*: count until the whole text can be read | Less than two seconds | – | – | – |

### M. Money and proofs, only with the store accounts

| | Do this | Right is | iPhone | Good | Cheap |
|---|---|---|---|---|---|
| M1 | E, on a server with `INTEGRITY_MODE=enforce`: a trade and a purchase. Then the same with C | E may, C may not. Behind it are App Attest and Play Integrity | – | – | – |
| M2 | Buy with a test account: each kind once, once broken off, once without network in the middle, once for a second child | The right thing arrives once, and after a break nothing was paid or it arrives later | – | – | – |
| M3 | Record who the phone talks to: [release checklist, 1.3](../../docs/legal/RELEASE_CHECKLIST.md#1-the-build) | Only our server, Apple and Google | – | – | – |
| M4 | An update from the store over the version before | As P2 | – | – | – |
| M5 | A version with `LOCATION=off` (release checklist, 1.6) | It never asks for the position, and nothing is missing but the *Live map* | – | – | – |

### When a line is wrong, look here first

| Line | Where |
|---|---|
| P6 | `COPY` in `src/services/phone/leftovers.ts`: the engine has given its copies another name |
| R2 | `keepGoing` in `src/stage/clock.ts`: both engines wait with changing places until the app is in front again, because an iPhone ends an app that draws in the background |
| R3 | `PAUSE_MS` in `src/stage/director.ts`: the quarter of a second between two engines |
| R8 | The materials `shade` and `touch` in `src/stage/look/materials.ts` |
| R10 | `colorWriteMask` in `src/stage/look/materials.ts` and `sprite-materials.ts` |
| R11 | Android draws the camera into a surface that a copy of the view may leave black. The engine has its own way: `sceneNavigator.takeScreenshot(name, false)` in `src/stage/picture.native.ts`, never `true`, which would save it at once. Its file must be gone a moment later: Android `Android/data/<app>/files/Pictures`, iPhones `tmp/viro_media` of the app. What a crash leaves there, `src/services/phone/leftovers.ts` takes away after the next start |
| H1 | The shadow first: `shadowMap` in `src/stage/quality.ts` |
| H7 | `src/ui/text/whole.native.ts`: the phone tells where it has broken a line. The browser has a way of its own (`shrink.ts`), so no test has seen this one. A column of a few letters beside a button: a row that never wraps on a phone ([why](../../docs/guides/ADD_A_SCREEN.md#15-the-flow-in-the-browser)), `test/ui/rows-that-wrap.test.ts` looks for them. A dot in the place of a word: its box is lower than its line, `squeezedBy` in `shrink.ts` |
| H13 | `plugins/repair-sound.gradle`: the build changes one library so that no sound of ours opens a media session. `npm run look -- finger` counts them, `adb shell dumpsys media_session` names them |
| H18 | Too loud or too quiet: `STEPS` and `AROUND` in `src/services/shared/walk-sound.ts`. The sounds themselves: `walking.ts` and `weather.ts` in `packages/sound-factory/src/effects` |
| S2 | A card as tall as the phone, without its words: `Layout` in `src/ui/controls/Toy.tsx`. The same for any button that is much too tall |
| S3 | `src/ui/keyboard-room.ts` and `src/ui/keyboard.ts` |
| V1 | `src/stage/look/sprite-materials.ts` for sheets. Holes: the simulator of iPhones leaves out large triangles that reach far beyond the picture, one piece of the sky or every other one of the ground of the globe ([T-224](../../tasks/T-224-see-every-scene-in-the-real-iphone-app.md)). A real graphics chip cuts them. If it does not: `SKY_RADIUS` in `src/stage/look/Weather.tsx`, the walls of the attic and the ground of the globe need smaller pieces. The way in stripes, with the quilt above it: the depth of the picture is too coarse, see *Real apps* in [T-280](../../tasks/T-280-put-the-world-of-the-globe-beside-the-path.md); `TRAIL` in `packages/globe/src/map/relief.ts` has its height |
| V4 | `src/features/album/use-turning.ts`: `onTouchesDown` and its brothers know every finger, `onDeactivate` hears `canceled` when the phone takes one away |
| V9 | `src/ui/surfaces/FirstMoments.tsx`: a gesture on Android looks for its goal without asking what lies above it |
| V10 | `src/features/place-globe/use-moving.ts` for the fingers, `use-streets.ts` beside it for a map that stays blurred |
