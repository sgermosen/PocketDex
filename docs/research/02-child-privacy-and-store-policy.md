# 02 · Child privacy and store policy

Researched 2026-12-24. Engineering guidance, not legal advice.

**Evidence tags.** [A] official page fetched directly (Apple only). [B] official text seen as a search extract; the network blocked FTC, Google, ICO and EU sites. [C] law-firm or press report. *Our choice* = proposal, not a rule.

## Verdict

1. **Yes: Step Mode (pedometer + compass, no location permission) is the right default for every child profile.**
2. **Live GPS runs only in a verified grown-up's profile**, foreground only, computed on device, never transmitted.
3. **Publish one family app:** mixed audience on Google Play; Games, not Kids Category, on the App Store.
4. **Drop the purchasable currency.** Soft currency is earned by playing. Real-money items sit in a parent-only store with real prices.
5. **Treat every profile as a child until an adult is verified.** An age screen alone unlocks nothing.

## Dates that matter

| Date | What | Do |
|---|---|---|
| 22 Apr 2026 (passed) | Amended COPPA Rule compliance date; effective 23 Jun 2025 [B]. On 22 Dec 2026 the FTC warned four operators over retention policies and persistent identifiers [C] | Publish notice and retention policy at launch |
| 1 Jan 2027 | California: apps request an age signal when downloaded and launched. Receiving it counts as actual knowledge; up to $7,500 per child [C]. Texas is already live [A] | One `AgeSignal` plugin over Apple Declared Age Range and Play Age Signals, called only where law requires it |
| 12 Jan 2027 | Apple "Shared Location" declaration due; it means A16 in Brazil [A] | Never share location between players; answer No |
| 27 Jan 2027 | Google Play enforces its precise-location declaration [B] | File it, or ship without fine location |
| Proposals, not law | EU KIDS Act (17 Sep 2026), Digital Fairness Act (11 Nov 2026) [B] | Design to them now |

## What the rules say

**US COPPA**
- Personal information includes "geolocation information sufficient to identify street name and name of a city or town" [B].
- FTC FAQ: "You are not collecting personal information simply because your app interacts with personal information that is stored on the device and is never transmitted" [B]. FTC-approved kidSAFE guidelines (2014) say the same of geolocation [B]. **Do:** keep positions on the device.
- Child-directed services must "treat all visitors as children". Age screens help only when children are not the primary audience [B].
- Email-plus consent is allowed only if we do not disclose the child's data. The 2025 rule added text-plus, knowledge questions and face-match-to-ID, plus separate consent for non-integral third-party disclosure [B]. **Do:** disclose nothing.
- Retention cannot be indefinite. The notice states purpose, need and deletion timeframe [B].
- Gait patterns are now biometric identifiers [C]. **Do:** never upload raw motion.
- Apitor (2025) drew a $500,000 penalty, suspended, because an embedded SDK took children's location [B]. **Do:** ship no third-party SDKs.

**EU and UK**
- GDPR Article 8: parental consent under 16, or a national age no lower than 13 [B]. Country lists conflict: use a config table defaulting to 16.
- UK Children's Code, standard 10: "Switch geolocation options off by default"; "Provide an obvious sign for children when location tracking is active" [B]. Also tell children when a parent is monitoring, and never nudge them to weaken privacy [B].
- EU minors guidelines (14 Jul 2025): geolocation, microphone and camera off by default, and off again after each session [B]. Non-binding.
- KIDS Act proposal: under-13s play only through guardian tools; no streaks that punish absence [B].

**Google Play**
- "Apps that solely target children may not request location permission, or collect, use, and transmit precise location" [B].
- Permissions page: "Don't request device location for apps directed at children" [B]. **This is our biggest review risk.**
- "Precise" means an area under 3 km². Sending to our own server counts as transmitting [B].
- Mixed audience needs a neutral age screen: free date entry, nothing preset [B].
- AR needs a safety warning when it opens: parental supervision and physical hazards [B].
- An adult action must precede children exchanging personal information [B].
- Sign-in may not depend on an SDK that is not approved for child-directed services [B]. **Do:** run our own login; show no ads.

**Apple** [A]
- 5.1.2(i): apps "may not require users to enable system functionalities (such as push notifications, location services, tracking) in order to access functionality". So a no-GPS path is required.
- 1.3: no links out or purchases outside a parental gate. The rules persist "even if you decide to deselect the category".
- 5.1.4: no third-party analytics or ads in apps "intended primarily for kids". A parental gate "is generally not the same as securing parental consent".
- 2.3.8: "For Kids" wording is reserved for the Kids Category.
- 3.1.1: bought currency may not expire; loot-box odds must be disclosed.

**Money**
- EU consumer authorities (21 Mar 2025): show real-money prices; avoid mixed currencies and mismatched bundles. On 30 Sep 2026 they opened actions against nine companies [B].
- Digital Fairness Act proposal: paid currency "disabled by default for minors"; no paid random rewards; no "pay-to-progress and pay-to-win mechanisms" [B].
- FTC: Epic paid $245M over unwanted charges and $275M under COPPA. HoYoverse agreed to $20M and to block under-16 purchases without parental consent [B].
- UK: directly urging children to buy is banned [B].
- PEGI since June 2026: paid random items 16, time-limited offers 12, penalties for missed days 12, daily-quest rewards 7 [B].
- **Do:** sell cosmetics and story packs only. Never sell creatures, boosts, energy or event access. No timers. No shop in child profiles. If a paid currency must stay: one only, real price beside every item, any amount, no expiry, off for children.

## Architecture

### Location tiers (build flag `LOCATION_TIER`)

| Tier | Who | Permission | Behaviour |
|---|---|---|---|
| `none` | Every child, default | Motion, optional | Steps and compass move the avatar across an illustrated dome, not a street map |
| `anchor` | Verified adult | System one-tap location button | Sets the dome centre once |
| `live` | Verified adult, opt-in | Precise, while in use | Avatar follows the walk; visible badge; off at session end |

- **Compass:** iOS Core Motion `xMagneticNorthZVertical` needs only a magnetometer. The true-north frame needs Location Services [A].
- **Purpose string:** `live` needs `NSLocationWhenInUseUsageDescription` [A], e.g. "A grown-up can place your magic dome. Your location stays on this phone." Never request background location.
- **Steps:** iOS needs `NSMotionUsageDescription` [A]. Android's step counter needs `ACTIVITY_RECOGNITION` [B], which may trigger Play's health declaration. Fallbacks: foreground accelerometer, then a grown-up confirms.
- **Maps:** self-host. The parent downloads a whole region pack, about 36 km² or larger (H3 level 6). Never fetch tiles by live position; that transmits it.
- **Spawns:** computed on the device from server seeds. The server learns only "creature X, world Y, day Z".
- **Co-op:** pass the dome between phones by QR code, not through the server.

### Data boundary

| May leave, after parental consent | Never leaves the device |
|---|---|
| Parent email, consent record | GPS fixes, routes, dome centre |
| Generated nickname, avatar, age band | Birth date, real name, contacts |
| Collection, progress, approved trades | Raw motion, step history, seal strokes |
| Parent's receipts, region-pack ID | Camera, photos, microphone, mood answers |

**Enforce it:** one `PrivacyGate` module is the only network exit, with allowlisted schemas. The server rejects payloads containing coordinates. CI fails on new SDKs. Location and step data stay out of cloud backups.

### Consent flow

1. Neutral birth month and year; store only the age band. If the OS signal differs, the younger age wins.
2. The child plays Step Mode offline immediately. Nothing is sent.
3. "Hand the phone to your grown-up": parental gate, direct notice, email-plus. This offers cloud save, family and trading, each with its own switch, all off.
4. Card-grade or ID-grade verification before `live` (*our choice*; a child can fake a parent's email).
5. Dashboard: view, export, delete, withdraw. Deletion must work in the app and on the web [B]. One refusal ends the prompting.

### Retention (*our choice*)

GPS: memory only. Steps: 90 days, on device. Trade logs: 90 days. IP logs: 7 days. Inactive families: 12 months. Deletion requests: 30 days.

### Store set-up

- **Google Play:** select 6–8, 9–12 and the older bands. Give adults real gameplay so "mixed audience" is true. Ask for location only inside the adult profile.
- **App Store:** Games; say "for families". Even infrequent fantasy violence raises 4+ to 9+ [A], so purify, don't fight.
- **Precedent:** Pokémon GO requires GPS even for under-13s, after a parent verifies [B]. Its Play audience setting is unconfirmed.
- Submit `live` to closed testing early. If refused, ship `anchor` or `none`.

## Open risks

- Counsel should confirm the on-device reading: the FTC sentence is general, not about GPS.
- Each self-hoster is the legal operator. Name, address, phone and email are required in the notice [B], so load them from config.

## Sources

- COPPA: [final rule](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule), [16 CFR 312](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312), [FTC FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions), [kidSAFE](https://www.ftc.gov/system/files/attachments/press-releases/ftc-approves-kidsafe-safe-harbor-program/kidsafe_seal_program_certification_rules_ftc-approved_kidsafe_coppa_guidelines_feb_2014.pdf), [December 2026 warnings](https://www.ftc.gov/news-events/news/press-releases/2026/12/ftc-warns-four-companies-about-compliance-childrens-privacy-law), [Apitor](https://www.justice.gov/opa/pr/stipulated-court-order-resolves-allegations-chinese-toy-maker-apitor-technology-co-violated), [biometrics](https://www.hunton.com/privacy-and-cybersecurity-law-blog/ftc-publishes-final-coppa-rule-amendments)
- California: [AB 1043](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB1043), [AB 1856](https://legiscan.com/CA/text/AB1856/id/3458545/California-2025-AB1856-Chaptered.html)
- UK: [geolocation standard](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/10-geolocation/), [ICO on mobile games](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/children-s-code-strategy-progress-update-august-2026/our-work-with-mobile-gaming-services/), [CMA207](https://assets.publishing.service.gov.uk/media/691b9bd821ef5aaa6543ee6f/Unfair_commercial_practices_CMA207_18_Nov_2025__2_.pdf)
- EU: [minors guidelines](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=OJ:C_202505519), [KIDS Act](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=COM%3A2026%3A681%3AFIN), [KIDS Act FAQ](https://digital-strategy.ec.europa.eu/en/faqs/kids-act-explained), [Digital Fairness Act](https://commission.europa.eu/document/download/0575d59f-554f-4a9e-b54b-e6b717175809_en?filename=Proposal+for+a+Digital+Fairness+Act_0.pdf), [currency principles](https://commission.europa.eu/document/download/8af13e88-6540-436c-b137-9853e7fe866a_en?filename=Key+principles+on+in-game+virtual+currencies.pdf), [2026 actions](https://ec.europa.eu/commission/presscorner/detail/en/ip_26_2018), [PEGI](https://pegi.info/what-do-the-labels-mean)
- Google: [Families](https://support.google.com/googleplay/android-developer/answer/9893335), [sensitive permissions](https://support.google.com/googleplay/android-developer/answer/16558241), [Families data practices](https://support.google.com/googleplay/android-developer/answer/11043825), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), [minimum location scope](https://support.google.com/googleplay/android-developer/answer/17033915), [target audience](https://support.google.com/googleplay/android-developer/answer/9867159), [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111), [motion sensors](https://developer.android.com/develop/sensors-and-location/sensors/sensors_motion)
- Apple: [guidelines](https://developer.apple.com/app-store/review/guidelines/), [age assurance](https://developer.apple.com/support/age-assurance/), [new descriptors](https://developer.apple.com/news/?id=yxkh08us), [age ratings](https://developer.apple.com/help/app-store-connect/reference/age-ratings-values-and-definitions/), [compass frame](https://developer.apple.com/documentation/coremotion/cmattitudereferenceframe/xmagneticnorthzvertical), [location button](https://developer.apple.com/documentation/corelocationui/locationbutton)
- FTC: [Epic](https://www.ftc.gov/news-events/news/press-releases/2022/12/fortnite-video-game-maker-epic-games-pay-more-half-billion-dollars-over-ftc-allegations), [HoYoverse](https://www.ftc.gov/news-events/news/press-releases/2025/01/genshin-impact-game-developer-will-be-banned-selling-lootboxes-teens-under-16-without-parental)
- Precedent: [Pokémon GO child accounts](https://scopelyexplore.helpshift.com/hc/en/5-pokemon-go/faq/1300-kids-at-scopely-explore-child-account-parental-control-guide/)
