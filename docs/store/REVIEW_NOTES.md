# Notes for the testers at Apple and Google

A tester sits at a desk, has a few minutes, and does not know the game. Two things can spoil everything: the tester cannot walk, and the login does not work.

**The names of the buttons are those of the app.** `npm run store:check` looks up every text in quotes and every way that begins at a tab, and
`npm run store:check -- --release` fails when one of them is not there. What it cannot see is whether the way still feels like five minutes: before each submission one person
goes through boxes 2 and 3 with the finished app, word by word.

## 1. Prepare the demo family

Do this on the public server, at least **two days** before you submit.

1. [ ] Create a mailbox only for this. It becomes `{{DEMO_EMAIL}}`. Never use a real family.
2. [ ] Create the family in the app like every other grown-up. Confirm the e-mail. Add one child profile with an invented name.
3. [ ] `safety`: quiet hours off (same time for start and end), minutes 0 (no limit), handshake not compulsory, **gentle on**. Otherwise the game sleeps when the
       tester opens it in the evening, and a stroll from the sofa ends after six Brumigos.
4. [ ] Purchases on, monthly limit **30**. All six products together cost 24.94 (the Rainy-Day Pack is [off at first](../DEPLOYMENT.md#5-products-in-the-stores)). A higher limit takes 24 hours, so do it early.
5. [ ] Admin console, _Players_, demo family: give Light, 12 Brumigos, treats and thread, so that a Glow-Up and a Cheer-Off are ready.
6. [ ] Sign in on another phone, in another network, with only the text of box 2 or 3. No code, no e-mail link, no expiry date.
7. [ ] New submission in the same month? **Use a new demo family.** Test purchases count for the monthly limit too.
8. [ ] Keep the account alive as long as the app is in the stores. Google looks again without telling you.

**Server:** `APPLE_STORE_ENVS=production,sandbox` must stay, because Apple's testers buy in the sandbox. Without a map for their town the testers see the invented
meadow. That works too; still, load the map of Northern California once.

## 2. Box for Apple: "App Review Information", notes

At most 4,000 bytes. Login goes into the two fields next to it. Attach a video of 60 seconds from a real walk: it answers most questions.

```text apple.review
WHAT IT IS
Mirabrilla is a walking game that an adult and a child play together. Small creatures stand on the paths of the player's own neighbourhood. You notice how a creature feels, play a 20-second mini game, draw a ribbon, and it shows its true colours.

TRY IT AT YOUR DESK, WITHOUT AN ACCOUNT (5 minutes)
1. Open the app, light the lantern, choose a figure and a first friend. The first encounter is guided.
2. "Shall we go for a walk?": put two thumbs on the two prints, or choose "I walk alone today".
3. Round button with two footprints, on the right: "From the sofa". Tap the map to move. No walking and no permission needed.
4. Tap a creature close to you, then "Say hello".
Without a placed globe the map is an invented meadow. This is intended.
TESTING IN THE EVENING? From 20:00 to 07:00 (time of the device) the outdoor game sleeps for players who are children. This is a feature for families, not an error. Use the demo family, where it is switched off, or change it: Family tab > teacup > Rules > Quiet hours.

DEMO FAMILY
Use the sign-in information of this page. It is an adult account with one child profile. Family tab > teacup in the corner > confirm that you are an adult (device passcode, or a multiplication if the device has none) > Sign in.
Quiet hours and the daily limit of 60 minutes for children are switched off for the demo family.

PURCHASES
Family tab > teacup > Family store. Only adults can open it. Purchases are on for the demo family, with a monthly limit. Six products, no renewing subscription, nothing random, nothing that makes a player stronger.
Looks are consumables because the same look can be bought again for another member of the family. What a family owns is stored in its account on our server and comes back on every device after signing in.

PERMISSIONS: asked for when needed, all optional
- Motion: counts steps. The normal way to play, above all for children.
- Location, only while using the app: for an adult who places the globe or switches on "Live map". The position is used on the device and never sent to us. No background location.
- Camera: shows creatures in the real room and scans the code of a second family phone. No picture leaves the device.
- Photos, add only: saves a picture when an adult taps Save.
- Notifications: off by default, for adults only.
The whole game works when you refuse all of them.

ACCOUNT DELETION
Family tab > teacup > Account > Delete. Export is on the same page.

WHY IT IS NOT IN THE KIDS CATEGORY
Families are the audience. An adult owns the account and plays too. No ads, no third-party analytics, no chat, no user-generated content. Friends can send one of twelve fixed pictures with a treat of the game, play a Cheer-Off together live (with the same pictures, no voice, no text) and, if a parent allows it, trade creatures, after an adult of each family has agreed.

The source code is public: {{SOURCE_CODE_URL}}
Questions: {{REVIEW_CONTACT}}, {{REVIEW_PHONE}}
```

## 3. Box for Google: "Sign-in details", other instructions

In English. The console has its own fields for user name and password. We stay under 500 characters, because we found no published limit for this box.

```text google.access
No login is needed: the whole game works as a guest. To move without walking, tap the round button with two footprints and choose "From the sofa".
To see purchases, friends and account deletion, sign in with this adult account: Family tab > teacup > confirm you are an adult > Sign in. The password never expires, there is no code, and it works from any country. From 20:00 to 07:00 the outdoor game sleeps for guests, not for this account. Location is optional and for adults only.
```

## 4. Why each permission: text for the forms

| Permission                                 | What the player gets                                                                    | Without it                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------- | -------------------------------------------- |
| Motion / physical activity                 | Steps move the figure on the map                                                        | Stroll from the sofa                         |
| Location, only while in use, adults only   | The figure stands where you stand. Needed to place the globe "here"                     | Walk with steps, choose the town from a list |
| Camera                                     | Creature in your kitchen (AR), scan the code of the second phone                        | 3D scene, type the code                      |
| Add to photos                              | Keep a picture                                                                          | Picture stays in the game                    |
| Notifications, adults only, off by default | A reminder for a family walk, at the hour you chose. Made on the phone, no push service | Nothing changes                              |

Google asks for more forms: health apps (_Activity and fitness_), location, data safety, families. Deadlines and answers: [research 02](../research/02-child-privacy-and-store-policy.md).

## 5. If they ask

| Question                                                 | Answer                                                                                                                                                                                                                     |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Is this app for children?                                | For families. An adult owns the account, has own gameplay (own profile, live map, family quests, Cheer-Offs on several phones) and decides everything                                                                      |
| Why no Kids category?                                    | See the last part of box 2. We follow its spirit anyway: no ads, no tracking, purchases behind an adult gate                                                                                                               |
| Looks should be non-consumable, with "Restore purchases" | "The same look can be bought for a second family member. Ownership is stored in the family account and returns after signing in." If that is not enough: add the button, change the type, submit again. Do not argue twice |
| What is a Cloud Ride?                                    | A visit from a creature on a rainy day. At most two a day, one a week is free, the creature is shown before. Not random, no advantage in strength                                                                          |
| Is anything random for sale?                             | No. Dream seeds are never sold: they are found or given as a reward                                                                                                                                                        |
| Do you collect location?                                 | No. The device loads one large map region without name or account. The server refuses every message that contains a position                                                                                               |
| Is it safe near traffic?                                 | Encounters open only when the phone is held still. Above 13 km/h all creatures hide. Creatures stand on paths and in parks, never on roads                                                                                 |
| Where is account deletion?                               | Family tab > teacup > Account, and on the web page `{{DELETION_URL}}`                                                                                                                                                      |

Answer within one day, politely, with one screenshot, in three sentences. Reply to the message in the console first; an appeal comes last.
