# Release checklist: child safety and privacy

Copy this page into an issue for every release. One person ticks who did **not** build the release.

| | |
|---|---|
| **You need** | An iPhone and an Android phone with the build from the test track, the staging server, two invented families, half a day. Section 9 needs a real street |
| **Sections 1 to 6** | One open line **stops the release** |
| **Sections 7 to 11** | A line may stay open, but only with a name and a date |
| **G1, G2 ...** | Known gap in [COMPLIANCE.md](../COMPLIANCE.md#8-what-is-missing). On 24 December 2026 this line would fail |

Release: ________ Reviewer: ________ Date: ________

## 1. The build

_Checked by every build_ = a machine has read the finished app (`tools/native-privacy.mjs`, called by _Native apps_ and by _Release to test tracks_) and would have stopped. You look at the run: it is green, and it belongs to exactly this commit.

- [ ] **1.1 Only permissions with a reason.** _Checked by every build._ It also refuses trackers, cloud backups, an AR library that reports to its maker, a privacy manifest that says something else than our forms, and a question of the
      iPhone without its Spanish text. Was the app built on a computer of ours and not on GitHub? Then nobody has looked yet: the commands stand in [way B](../DEPLOYMENT.md#way-b-your-computer). (G5)
- [ ] **1.2 No hidden collectors.** No `google-services.json` in the project. `npm ls` shows no library that is not explained in [COMPLIANCE.md, section 5](../COMPLIANCE.md#5-the-stores).
- [ ] **1.3 The app talks to nobody else.** iPhone: switch on *Settings → Privacy & Security → App Privacy Report*, play 15 minutes with AR, look at the network activity: only our
      server and Apple. Android: read the names of the servers in your router or with a recorder: only ours and Google.
- [ ] **1.4 Google's code scanner is out, or declared.** _Checked by every build:_ it searches the finished Android app for `com.google.mlkit`. It found it in the first one, although the settings were right.
- [ ] **1.5 No version for programmers.** _Checked by every build:_ `EXPO_PUBLIC_HARNESS` was empty, so neither app holds a test panel, a pretend store or pretend sensors.
- [ ] **1.6 The build with `LOCATION=off`** asks for no location: _checked by every build_ of _Native apps_, for Android. And the game is complete: that needs a person with a phone (line M5 of [the sheet](../../apps/mobile/README.md#the-sheet)).
- [ ] **1.7 The server has every model.** `node infra/smoke.mjs https://ADDRESS --packs KEY` names all packs and finds our signature under the list. `KEY` is the public key of this build, `ASSET_PUBLIC_KEY`.
      Then a new phone without the game's memory: at the first meeting stands a Brumigo, not the soft stand-in for one that never came.
- [ ] **1.8 The ids of this version are written down.** Before the release somebody has run `npm run content:check -- --freeze` and committed `packages/content/released-ids.json`. _Checked by every release:_ without it nothing is sent. From then on no id may change or go, because the saves of families
      name their creatures and things by it. Names may still change.

## 2. First start as a guest

- [ ] **2.1 No network needed.** Flight mode on, from the first lantern to the first campfire.
- [ ] **2.2 Nothing about the player leaves the phone.** The server log of this phone shows only `live`, `assets`, `atlas` and `healthz`.
- [ ] **2.3 Nothing is asked too early.** No question of the phone before the first walk. Say no to all of them: the game goes on.
- [ ] **2.4 "Who is playing?" is neutral.** Four equal cards, none chosen before, no hint that one is better.
- [ ] **2.5 "Privacy in eight pictures"** can be opened by a child and is read aloud. (G6)
- [ ] **2.6 "Before the first walk"** appears before the first outing, in both languages. (G6)
- [ ] **2.7 Remove the app and install it again (iPhone).** No login, no globe, a new device number.

## 3. Grown-ups and consent

- [ ] **3.1 A child does not get through the door.** Child's phone with the child's own code: the app asks the multiplication, not the face. Try it as a guest, too.
      Then leave the room with "back" and open it again at once: it asks again. The same after *Done, give the phone back*. (G29)
- [ ] **3.2 The year of birth is not filled in.** Under 18: a kind no. After two tries the phone has to wait a day.
- [ ] **3.3 The first email is the notice for parents.** It says what we want to store about a child, why, for how long, how to say no, and who we are. Two tests compare it with the
      legal text: `mail.test.ts` and `unconfirmed.test.ts` in `apps/server/test`. By hand: register with an address of your own in production and read name, address and phone.
- [ ] **3.4 Without a confirmed address** nobody can add a child, a friend or a purchase. The app shows the letter instead of the list of children: `e2e/pairing.spec.ts`.
- [ ] **3.5 Every child has a consent.** Text on the screen = [parental-consent.md](en/parental-consent.md), both boxes are empty at first and again after going back, *Not now* looks like *I agree*, the table `consents` holds the version.
      Before that touch nothing about the child leaves the phone: `e2e/pairing.spec.ts`, "nothing leaves the phone before a real yes".
- [ ] **3.6 Only a real text counts.** An invented `consentVersion` is refused, and the newest one is the text of today: `apps/server/test/accounts/consent.test.ts`.
- [ ] **3.7 The second email** comes a day later, and its link takes the consent back without app and password: `apps/server/test/accounts/letters.test.ts`, `e2e/letters.spec.ts`.
      By hand: add a child in production with an address of your own, wait a day, open the letter on a computer, and answer it once: somebody of us has to get that answer and delete the child as in
      [SAFETY_CONCEPT](SAFETY_CONCEPT.md#a-parent-wants-to-delete). The button of the letter leads straight to our own address. If it leads to the mail provider first, that one counts clicks and sees the secret: switch it off
      (DEPLOYMENT 3.6).
- [ ] **3.8 Never confirmed = gone after 14 days,** and confirmed = stays: `apps/server/test/accounts/unconfirmed.test.ts`. In the console the job `unconfirmed` is green.

## 4. Position

- [ ] **4.1 No position in any message.** `npm test` runs `apps/mobile/test/privacy-gate.test.ts` and `apps/server/test/http/privacy.test.ts`. By hand: record ten minutes with the live map
      in a test build and search for the first four digits of your latitude.
- [ ] **4.2 A child has no live map.** The switch does not exist in a child's profile, and the rules refuse it (`packages/core/test/profile.test.ts`).
- [ ] **4.3 You can see it.** While the live map runs, a sign on the screen says so. It ends with the outing. (G27)
- [ ] **4.4 Only while you play.** Lock the phone for five minutes: the privacy page of the phone shows no use of the location in that time.
- [ ] **4.5 No trace in the logs.** Load a new map, then search the output of the server and of Caddy for `atlas/12/` and for your internet address: nothing.
- [ ] **4.6 No trace in a backup.** iPhone: restore a backup to another phone, the globe is not there. Android: 1.1 checks it.
- [ ] **4.7 The code with the place of the globe** is only in the grown-ups' area, with its warning ([SAFETY_CONCEPT, section 3](SAFETY_CONCEPT.md#3-people-who-could-bother-a-child)).
- [ ] **4.8 No real map, no live map.** Place a globe, delete the map, go offline: the app offers steps instead.

## 5. A child's profile

- [ ] **5.1 No prices, no family store, no way into the internet.** Open every screen of `apps/mobile/src/contracts/nav.ts` with a child's profile.
- [ ] **5.2 It ends.** After 25 minutes, after 60 minutes of the day, and at 20:00. Only a grown-up can add 15 minutes.
- [ ] **5.3 It does not call.** No notification can be switched on in a child's profile.
- [ ] **5.4 The child knows who can see what.** "Your grown-ups can see how far you walked" stands on the child's own page, not only in the notice. (G27)
- [ ] **5.5 The charter holds.** On GitHub *CI* is green for exactly this commit. It compares the table of [ENGAGEMENT.md](../ENGAGEMENT.md) with the tests that it names (`tools/test/charter.test.ts`) and runs all of them, also those in the browser. *Release to test tracks* asks the same once more by itself before it builds something that is sent (`release.yml`, jobs *Store texts and charter* and *Charter in a browser*).
- [ ] **5.6 A child cannot change the rules.** The rules refuse `safety.update` without a grown-up.

## 6. Playing with other families

Leave out while friends, gifts and trades are switched off.

- [ ] **6.1 Two yeses.** A friendship exists only after a grown-up on **both** sides agreed.
- [ ] **6.2 No names get out.** Call a creature "Zebra123" and the family "Quagga456". Trade, send a gift, play a Cheer-Off on two phones: neither word appears in the messages to the other
      family. (G23)
- [ ] **6.3 No free text.** Twelve pictures, nothing to type.
- [ ] **6.4 The end is the end.** After ending a friendship nothing arrives from the other side, also nothing that was on its way.
- [ ] **6.5 A trade needs a grown-up.** Without the yes both creatures stay where they are.

## 7. Money

- [ ] **7.1 Purchases are off** in a new family.
- [ ] **7.2 Real price next to every product,** as the store says it. No countdown, no "only today".
- [ ] **7.3 The limit holds.** 10 US dollars at the start, never above 30, a higher one works after 24 hours.
- [ ] **7.4 Every purchase asks a grown-up.** Face or code of the phone, on a child's phone the multiplication. Two purchases within five minutes: two questions. (G29)
- [ ] **7.5 Money back works.** Buy and refund one product in each store: it disappears, everything earned stays.
- [ ] **7.6 Terms and "Purchases and refunds"** can be opened from the family store. (G6)
- [ ] **7.7 The switch *Sell rainy-day shortcuts*** (Console → Live → Shop, off at the beginning) takes the Rainy-Day Pack out of the store within a minute.

## 8. The real room (AR)

- [ ] **8.1 The two safety sentences** appear every time AR opens. (G10)
- [ ] **8.2 The notice about Google's AR service** appears on Android before the first time, and in "Credits".
- [ ] **8.3 No picture is kept** without a tap on "Save" and the question for the grown-up. The gallery is never read.
- [ ] **8.4 A phone without AR** plays the whole game.

## 9. Outside

- [ ] **9.1 One kilometre in a real town** that has a slope or a quay. Write down every place where something waits: not on a road, not within 5 m of water, also of a fountain, a pool and a pond that is dry today;
      not beside a drop, not on a bridge or on steps, not behind a fence, not at a school.
- [ ] **9.2 Stand still to play.** Tap "Say hello" while walking: the game asks to stand still. Walk on in the middle of an encounter: it waits
      with the same words, and goes on where it was.
- [ ] **9.3 As a passenger in a car:** the live map sleeps within half a minute, and does not wake up at a red light.
- [ ] **9.4 Phone in the pocket for ten minutes:** the metres arrive, on both phones. If not, change rule 1 in the page for families.
- [ ] **9.5 "This place is not safe."** Report one on Monday: on Tuesday nothing waits there any more, also on a phone that had the map already. (G11)
- [ ] **9.6 The sentences** of [SAFETY_CONCEPT, section 6](SAFETY_CONCEPT.md#6-the-sentences-of-the-game) appear at their moment, read aloud, in both languages.
- [ ] **9.7 Battery.** One outing of 25 minutes with a two-year-old phone: write the percentage here: ____ .
- [ ] **9.8 No flashing.** Film the true colours, the Glow-Up, the Cheer-Off and *Night Lights* (with a hand that taps wildly on all lanterns) in slow motion: never
      more than three flashes in one second. Calm mode is calm.
- [ ] **9.9 Eclipse.** Clock of the phone on 2 August 2027, 10:45 in Spain: the globe sleeps, and the camera stays closed. (G12)
      **Once a year, in January:** does the list in `packages/core/src/eclipses.ts` reach at least two years ahead? It ends with 2030, and an old app learns nothing new. Two sources that agree, the table in
      [SAFETY_CONCEPT, section 4](SAFETY_CONCEPT.md#4-the-eclipses), then a new version. Does the page for families name the next one?
  - [ ] **Before the first public test:** open the links of the table and compare the first and the last contact of 6 February 2027, 2 August 2027 and 26 January 2028. Does a time differ by more than a minute?
        Then correct `packages/core/src/eclipses.ts` and the table.
  - [ ] **Before the first family gets the page:** is 6 February 2027 over? Then this day leaves [the page for the fridge](en/before-the-first-walk.md), in both languages.
- [ ] **9.10 For everybody.** One outing each with: large text, screen reader, without colours, one hand, gentle mode.
      A machine opens every screen like this with each push (`e2e/everybody.spec.ts`, pictures and spoken texts in `.shots/everybody/`): text that is cut or torn, controls without a name or too small, what moves or flashes in calm mode, a second touch, a phone that folds. Its test *it says no* makes each mistake once and has to find it.
      A person still does: a real phone with **its own** text size and **its own** screen reader, on both systems, on the sheet in `apps/mobile/README.md`; the 3D picture in calm mode; and whether the spoken words make sense.
- [ ] **9.11 One walk into the evening in winter.** Set out an hour before sunset and stay out: the globe says once that it gets dark soon, about twenty minutes before the sun
      is gone, and the walk goes on. Set out again after sunset: the door says what to take along.

## 10. Rights and time limits

- [ ] **10.1 The export is complete.** Compare the file with [DATA_MAP.md](DATA_MAP.md), line by line.
- [ ] **10.2 Deleting works.** A child: at once. A family: letter, 14 days, then no line left in any table except bills and, for three years, the proof of a yes, which names nobody (`apps/server/test/accounts/leaving.test.ts`, `proofs.test.ts`).
- [ ] **10.3 Deleting works without the app:** `e2e/letters.spec.ts`. By hand: follow the public page "Delete your account" with only an email program.
- [ ] **10.4 Old days are gone.** No line in `player_days` is older than 90 days.
- [ ] **10.5 Old backups are gone.** Nothing in the backup folder is older than 14 days.
- [ ] **10.6 Old logs are gone.** The weekly line is in the `crontab`; the containers of the server are younger than eight days.
- [ ] **10.7 Whoever has left stays away,** also after a restore: somebody has practised `forget` before `switch` (`infra/backup/backup.sh`, `sh infra/test.sh`).

## 11. Texts, stores, people

- [ ] **11.1 Texts approved.** `node infra/pages.mjs` works without `--draft`. Every page opens on a phone in both languages.
- [ ] **11.2 The forms are true.** Compare [STORE_FORMS.md](STORE_FORMS.md) with this build, and Xcode's privacy report with the form.
- [ ] **11.3 Age rating** answered for this build ([AGE_RATING.md](../store/AGE_RATING.md)).
- [ ] **11.4 No "for kids"** in the store texts: `npm run store:check -- --release`. No child, real name or real home in a picture.
- [ ] **11.5 "© OpenStreetMap contributors"** stands at the map and in "Credits", with a link.
- [ ] **11.6 Countries.** The app is offered only where [COMPLIANCE.md, section 3](../COMPLIANCE.md#3-country-by-country) says "ready".
- [ ] **11.7 Contracts signed** with the hosting and the mail company. Risk assessment (DPIA) signed and younger than one year.
- [ ] **11.8 Somebody answers.** Send a letter to `{{SAFETY_EMAIL}}` on a Saturday, without warning anybody. The answer comes on the same day.
- [ ] **11.9 The console** has one account per person, each with a one-time code and the smallest role. Who has left is gone.

**Signed:** ________ (reviewer) ________ (responsible person)
