# Store forms

Ready answers for the privacy forms of Apple and Google, and for the small forms around them. Checked on 24 December 2026.

| | |
|---|---|
| **Who** | The owner of the store accounts, with the newest build on a phone |
| **Where the answers come from** | [DATA_MAP.md](DATA_MAP.md). If the form and the app disagree, stop and correct the wrong one |
| **When again** | New data, library, permission, product or country. And once a year |

**A form describes the build that you upload, not our plans.** Friends, gifts, trades and the live Cheer-Off with a family of friends are in it since 30 December 2026. If the build does not have something, leave it out.

## 1. These answers are true only if

| # | Must be true for the build | Why | Test |
|---|---|---|---|
| 1 | The usage ping of the AR library is off | It is on by default. It sends a random number of the phone, the model and the scene | `node tools/native-privacy.mjs` looks for the switch. [Checklist 1.3](RELEASE_CHECKLIST.md#1-the-build) looks at the network |
| 2 | Google's code scanner (ML Kit) is not in the Android app. `expo-camera` brings it along, `app.config.ts` leaves it out | [It sends numbers of the installation and technical data to Google](https://developers.google.com/ml-kit/android-data-disclosure). If it stays, see section 3 | Checklist 1.4 |
| 3 | No microphone, no reading of the gallery, no advertising number, no Firebase file, no crash company | They would need more answers, and nobody needs them | `node tools/native-privacy.mjs` |
| 4 | Neither the server nor the front door writes down a map square or a full internet address | Then "approximate location" is only used for a moment and never kept | Checklist 4.5 |

## 2. Apple: App Privacy

*App Store Connect → the app → App Privacy.* Apple's words are explained [here](https://developer.apple.com/app-store/app-privacy-details/).

| Question | Answer |
|---|---|
| Privacy policy | `{{WEBSITE}}/privacy`, for Spanish `{{WEBSITE}}/es/privacy` |
| User privacy choices (optional) | `{{DELETION_URL}}` |
| Do you or your partners collect data from this app? | **Yes** |
| Is data used to track people? | **No, for every line** |
| Is data linked to the person? | **Yes, for every line.** It belongs to an account |

### Tick these

| Apple's name | What it is in our game | Purposes to tick |
|---|---|---|
| Contact Info → **Email Address** | Address of the grown-up | App Functionality |
| Contact Info → **Name** | Name of the family. It is free text, and many families write their real one | App Functionality |
| Health & Fitness → **Fitness** | **Metres and minutes walked per day** | App Functionality, Analytics |
| User Content → **Gameplay Content** | Saved game, names of creatures, gifts, trades, what we do in a live Cheer-Off, the twelve picture messages | App Functionality |
| User Content → **Customer Support** | Letters to us. Only if the app has a button for it | App Functionality |
| Identifiers → **User ID** | Player number, invented name, friend code | App Functionality |
| Identifiers → **Device ID** | Random number that the app makes up, key of the "genuine app" check, shortened internet address in the log | App Functionality (Apple counts security here) |
| Purchases → **Purchase History** | Orders and receipts | App Functionality, Analytics |
| Usage Data → **Product Interaction** | Days with the game, outings, hints already seen | App Functionality, Analytics |
| Other Data → **Other Data Types** | Age group, language, time zone, rules of the parents, record of the consent | App Functionality, Product Personalization |

"Analytics" means only our own sums per day and per week (players, metres, outings, sales) in the console. No company gets them.

### Do not tick these

| Apple's name | Why not |
|---|---|
| **Precise and Coarse Location** | The position stays on the phone. The map square of 5 to 10 km is answered and forgotten: ["immediately discarded after servicing the request, you do not need to disclose this"](https://developer.apple.com/app-store/app-privacy-details/). **One log line with a square makes this answer wrong** |
| Photos, Audio, Environment Scanning | The picture of the camera and what AR understands of the room stay on the phone |
| Payment Info | Typed in at Apple, never seen by us |
| Health, Sensitive Info, Contacts, Browsing, Search | We do not have them |
| Crash, Performance, Other Diagnostic Data | No crash company. What Apple shows us in Xcode was collected by Apple |
| Advertising Data | No advertising |

### Privacy manifest

| Step | How |
|---|---|
| Our own manifest | `ios.privacyManifests` in `apps/mobile/app.config.ts`: tracking `false`, the same data as above. The list stands once more in `apps/mobile/privacy-rules.json`, each kind with its reason. **Change all three together** |
| Check it | Every build compares the finished app with that list (`tools/native-privacy.mjs`). By hand: Xcode → *Product → Archive* → Control-click → [*Generate Privacy Report*](https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests) |
| **Three lines that we did not write** | The AR library declares *Device ID*, *Product Interaction* and *Other Diagnostic Data* for analytics. They stay in the report even when its ping is off, and every build lets exactly these three pass. The form still says what the app really does. Keep the network recording of checklist 1.3 as proof |

## 3. Google: Data safety

*Play Console → App content → Data safety.* Google's words: [help page](https://support.google.com/googleplay/android-developer/answer/10787469) (seen as a search extract),
[page for developers](https://developer.android.com/privacy-and-security/declare-data-use) (opened).

| Question | Answer |
|---|---|
| Does the app collect or share data? | **Yes** |
| Is everything encrypted on the way? | **Yes** |
| How does somebody create an account? | User name (email) and password |
| Address where people can ask for deletion | `{{DELETION_URL}}` |
| Can people delete some data without deleting the account? | **Yes**: the profile of one child |
| Play Families policy | **Yes**, we follow it |
| Independent security review | **No** |
| Is anything **shared**? | **No, for every line.** Hosting and mail work only on our order, and what goes to a friend is sent by the family itself |
| Can people choose? | **Yes, for every line.** Without an account the whole game works and nothing is stored |

| Google's name | What it is in our game | Only for a moment? | Purposes to tick |
|---|---|---|---|
| Location → **Approximate location** | Square of the map with sides of 5 to 10 km, asked without name or number | **Yes** | App functionality |
| Location → Precise location | **Do not tick.** It stays on the phone | | |
| Personal info → **Name** | Invented name, name of the family. Google counts nicknames | No | App functionality, Account management |
| Personal info → **Email address** | Address of the grown-up | No | Account management, App functionality |
| Personal info → **User IDs** | Player number, friend code | No | App functionality, Account management, Fraud prevention |
| Personal info → **Other info** | Age group, language, time zone, record of the consent | No | App functionality, Personalization, Fraud prevention, security and compliance |
| Financial info → **Purchase history** | Orders and receipts | No | App functionality, Analytics, Fraud prevention |
| Health and fitness → **Fitness info** | **Metres and minutes walked per day** | No | App functionality, Analytics |
| Messages → **Other messages** | The twelve picture messages, in a parcel and in a live Cheer-Off | No | App functionality |
| App activity → **App interactions** | Days with the game, outings, hints already seen | No | App functionality, Analytics |
| App activity → **Other actions** | The saved game | No | App functionality, Analytics, Fraud prevention |
| App activity → **Other user-generated content** | Names of creatures | No | App functionality |
| **Device or other IDs** | Random number that the app makes up, shortened internet address in the log, "genuine app" check ([Play Integrity](https://developer.android.com/google/play/integrity/terms)) | No | Fraud prevention, App functionality |
| *Only if ML Kit stays:* Diagnostics, Device or other IDs | Data of Google's code scanner | No | Analytics |

## 4. Google: the other forms

| Form (*App content*) | Answer | Note |
|---|---|---|
| Privacy policy | `{{WEBSITE}}/privacy` | |
| Ads, advertising ID | No, no | |
| App access | Text and demo family in [REVIEW_NOTES.md](../store/REVIEW_NOTES.md) | |
| **Target audience** | 6-8, 9-12 and all older groups. **Decide about "5 and under":** our own first card says "4 to 6 years", and Google wants [every group that the app is made for](https://support.google.com/googleplay/android-developer/answer/9867159) | Honest ways: tick it too, or let the first card start at 6. Then the [Families policy](https://support.google.com/googleplay/android-developer/answer/9893335) applies in both cases |
| **Health apps** | "Activity and fitness" | [Every app has to answer](https://support.google.com/googleplay/android-developer/answer/14738291) |
| **Precise location**, from 27 January 2027 | Text below. Not needed for a build with `LOCATION=off` | [Dates](https://developer.android.com/distribute/play-policies) |
| Photos and videos | Nothing to declare: we only save, we never read | [Rule](https://support.google.com/googleplay/android-developer/answer/16558241) |
| Financial features, news, government | None of them | |
| Content rating | [AGE_RATING.md](../store/AGE_RATING.md), and section 7 | |

**Text for the location form** (English, as in the console)

```text
Core feature: "Live map". An adult walks through their own neighbourhood and the figure on the map stands where they stand. Creatures wait on paths and in parks and can be greeted from 45 metres, so an approximate position is not enough.

Who: only an adult who opens the parents' area and switches it on. It is off for every child and cannot be switched on in a child's profile.

When: once when an adult places the globe, and during a walk while the app is open on the screen. No background location.

What happens to the data: the place of the globe stays in the secure storage of the phone and in no backup. Every other position is used on the device and thrown away. No position is sent to us or to anybody else, and none is used for advertising. To send the map, our server hears the number of a square that is 5 to 10 km wide, without a name, and forgets it.

Without the permission: the game counts steps instead, and the adult chooses the town from a list. Every feature stays available.
```

> Send the live map to a **closed test early**. Google writes "don't request device location for apps directed at children", and our app is for families. If the form is refused:
> upload the build with `LOCATION=off`. The game stays complete, only the live map is missing.

## 5. Apple: the other forms

| Form | Answer | Note |
|---|---|---|
| Age rating | [AGE_RATING.md](../store/AGE_RATING.md) | |
| **Shared Location**, until 12 January 2027 | **No** | ["Sharing of real-world location with another person or group"](https://developer.apple.com/news/?id=yxkh08us). The code for the globe goes from phone to phone inside one family and passes neither us nor Apple. Yes would mean 16 years in Brazil |
| Kids category | **No** | It [cannot be changed later](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/) |
| **Trader in the EU** | **The lawyer decides** (L9) | [Everybody has to answer](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/). Address, phone and email become public |
| Encryption | Only the encryption of the phone's system (HTTPS, Keychain). Our own code computes check sums and checks signatures, it does not encrypt. Then `ITSAppUsesNonExemptEncryption` is `false` | Our reading of [Apple's page](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/). The lawyer confirms it |
| Content of others | **Yes, and we have the right to use it:** map data © OpenStreetMap contributors | Licence: [COMPLIANCE.md, section 7](../COMPLIANCE.md#7-map-software-and-names) |
| Age signals for Texas, California and others | Not a form, but a duty in the app: G14 | [Apple's page](https://developer.apple.com/support/age-assurance/) |

## 6. Words that a store wants to see inside the app

| Where | Who asks | English | Spanish |
|---|---|---|---|
| Every time AR opens | [Google Families](https://support.google.com/googleplay/android-developer/answer/9893335): a hint about parents and about real dangers | **"Play with your grown-up. Look around you first: steps, tables, streets, other people. Then stand still."** | **"Juega con una persona mayor. Primero mira a tu alrededor: escalones, mesas, calles, otras personas. Después, quédate quieto."** |
| Before the first AR on Android, and in "Credits" on both phones (the engine for the iPhone contains ARCore too: question L23 in [COMPLIANCE](../COMPLIANCE.md#9-questions-for-the-lawyer)) | [Google, ARCore](https://developers.google.com/ar/develop/privacy-requirements) wants this sentence | "This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the Google Privacy Policy." With a [link](https://policies.google.com/privacy) | "Esta aplicación funciona con Servicios de Google Play para RA (ARCore), que ofrece Google y que se rige por la Política de Privacidad de Google." |
| Map and "Credits" | [OpenStreetMap](https://www.openstreetmap.org/copyright) | "© OpenStreetMap contributors", with a link | "© Colaboradores de OpenStreetMap" |
| Grown-ups' area, "Privacy" | [Apple 5.1.1](https://developer.apple.com/app-store/review/guidelines/#5.1.1), Google | Link to the privacy notice, delete, export, take back the consent | Same |

## 7. Expected age ratings

The answers are in [AGE_RATING.md](../store/AGE_RATING.md). Google's form gives the result for Europe, America, Germany and Brazil at once (IARC). Write the real result here.

| Who | We expect | Why | Real |
|---|---|---|---|
| Apple | **4+**. If Apple sees a "wellness topic": 9+ | Nothing frightening, no violence, no contest | |
| Apple in Brazil | **A12** | Picture messages count as messaging | |
| PEGI, Europe | **7**, *In-game purchases*, *Pressure to Play* | [Since June 2026](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories) every reason to come back means 7. Our quests wait for the next walk now, but PEGI also names ["seasonal moments"](https://www.gamereactor.eu/pegi-explains-its-biggest-update-yet-from-interaction-risks-to-why-steam-and-apple-are-missing-1710673/), and we have festivals. 3 is possible, not certain | |
| ESRB, USA | **Everyone**, *In-Game Purchases*, probably *Users Interact* | [ESRB's list](https://www.esrb.org/ratings-guide/). Our estimate | |
| USK, Germany · ClassInd, Brazil | 0 or 6 · L or 10 | Our estimate, no source for our case | |

**What would raise it:** an offer with an end date (PEGI 12) · losing something for staying away (12) · a paid surprise (16) · free chat (18) · showing somebody's place to others
(Apple in Brazil 16). All of this is also forbidden by our own [charter](../ENGAGEMENT.md).

## 8. If we change the app, these answers change

| Change | Change here |
|---|---|
| Friends, gifts, trades or live Cheer-Offs are switched off for a country or for good | *Other messages*, *Gameplay Content*, *User ID* (friend code): take them out of the lines |
| Crash reports, statistics or push from any company | Both forms, privacy notice, `privacy-rules.json`, and ask the lawyer first |
| Reading Apple Health or Health Connect | *Health*, new consent, new review. [Decided against it](../research/01-references-and-ip.md) |
| Sign in with Apple or Google | *User IDs*, how an account is created |
| Any new product | Age rating, [store products](../DEPLOYMENT.md#5-products-in-the-stores) |
| A place, a square or a full address in a log | *Location* in both forms. **Better: take it out again** |
