# Compliance and trust

What laws and stores ask, where our game does it, and what is still open. For the owner, the team and the lawyer. Written on 24 December 2026.

> **This is not legal advice.** Engineers wrote it from public sources. [Section 9](#9-questions-for-the-lawyer) is the list for the lawyer.
> **Only five minutes?** Read section 1 and the first table of [section 8](#8-what-is-missing).

| You look for | Go to |
|---|---|
| Every piece of data: why, where, how long | [legal/DATA_MAP.md](legal/DATA_MAP.md) |
| Ready answers for the privacy forms of Apple and Google | [legal/STORE_FORMS.md](legal/STORE_FORMS.md) |
| Dangers outside, and what we do after an accident | [legal/SAFETY_CONCEPT.md](legal/SAFETY_CONCEPT.md) |
| The list to tick before each release | [legal/RELEASE_CHECKLIST.md](legal/RELEASE_CHECKLIST.md) |
| Privacy notice, consent, terms and the other texts for families | [legal/README.md](legal/README.md) |

## 1. Ten principles

| # | We | So that |
|---|---|---|
| 1 | **Never learn where somebody is.** The position stays on the phone, for everybody | Nobody can lose, sell, steal or demand it |
| 2 | **Treat everybody as a child** until an adult has proved the opposite | We need no perfect age check |
| 3 | **Let children play without telling us anything.** The guest has the whole game | No family has to open an account |
| 4 | **Ask a grown-up before we store anything about a child**, in every country | The strictest law says 16 years. With us it is 18 |
| 5 | **Store little, and say for how long** | A leak hurts little, and the notice is short |
| 6 | **Switch everything off at first:** live map, friends, purchases, notifications | A child is safe, also when nobody reads the settings |
| 7 | **Let no other company into the app.** No advertising, statistics, crash reports or push | "We share nothing" stays true |
| 8 | **Sell honestly.** Real prices, no surprises, no countdown, no strength, only to grown-ups, with a limit | The laws of tomorrow do not frighten us |
| 9 | **Make it easy to leave.** Export, deletion, money back, taking back a yes | Trust |
| 10 | **Bring children home safely.** The game ends by itself and says what it cannot see | [Safety concept](legal/SAFETY_CONCEPT.md) |

**One rule for the whole world.** We take the strictest rule that we know and use it for everybody. The code needs no list of countries, and no child gets less protection because of
where it lives. **When a feature breaks a principle, the feature goes.**

## 2. How to read the tables

| Word | Meaning |
|---|---|
| **Built** | In the game, with a test |
| **Designed** | Decided and written down, not in the code yet |
| **G1 ... G29** | Something is missing: [section 8](#8-what-is-missing) |
| **L1 ... L25** | Question for the lawyer: [section 9](#9-questions-for-the-lawyer) |
| **-** | Nothing open that we know of |

**All screens of the walk are there now.** What the tables say about the walk was compared with the running game on 30 December 2026. A file name in the tables means: this is code.
How the game behaves in each place stands in the [UX blueprint](UX_BLUEPRINT.md).

**About the sources.** We opened the pages of developer.apple.com and developer.android.com. The network blocked all other sites: what stands here about them comes from search
extracts. The lawyer reads the original.

## 3. Country by country

The order comes from the [marketing plan](MARKETING.md#6-launch-in-four-waves). A country is ticked in the stores only when its line says "ready".

| When | Where | Needed first | Today |
|---|---|---|---|
| **Wave 1**, from 18 January 2027: eight families, then 25 to 60 testers | Where the testers live | All gaps "A" of section 8. Consent of the parents on paper (L16). Contracts with hosting and mail. Risk assessment. Insurance (L20) | Not ready |
| **Wave 2**, from 22 March 2027: two towns | Spain and Ireland are proposed | All gaps "B". Texts approved. Store forms accepted. Trader question (L9) | Not ready |
| **Launch**, 15 May 2027 | EU. Norway, Iceland and Liechtenstein have the same data law and can join | Wave 2 without an open safety incident | Not ready |
| Then, one by one | United Kingdom | [Section 4.2](#42-united-kingdom), representative (L5), Online Safety Act (L21) | Not ready |
| Then, one by one | Mexico, Chile, others in Latin America | One look by a lawyer of the country (L18) | Not ready |
| Later | Brazil | [Section 4.4](#44-brazil-latin-america-australia), Portuguese texts, age signal | Not ready |
| **Not yet** | **USA** | [Section 4.3](#43-united-states): age signals, written security programme, a US lawyer | **Closed on purpose** |

### Dates

| Day | What | For us |
|---|---|---|
| 1 January 2027 | California: apps ask the phone for an age signal. Vermont: design code for children | Not offered there. Check the countries in both stores |
| **12 January 2027** | Apple: every app answers the question [Shared Location](https://developer.apple.com/news/?id=yxkh08us) | Owner: answer **No** |
| **27 January 2027** | Google: [declaration for precise location](https://developer.android.com/distribute/play-policies) | Owner: fill it in, or ship `LOCATION=off` |
| 6 May and 1 July 2027 | [Utah and Louisiana](https://fpf.org/blog/comparing-enacted-app-store-accountability-acts/): age signals | Not offered there |
| **2 August 2027** | Eclipse in Europe and Africa | [Safety concept, section 4](legal/SAFETY_CONCEPT.md#4-the-eclipses) |
| 15 October 2027 | Chile: the new data law starts, [moved from December 2026](https://www.cuatrecasas.com/es/latam/propiedad-intelectual/art/ley-posterga-proteccion-datos-personales) | L18 |
| 10 December 2027 | Australia: [Children's Online Privacy Code](https://www.oaic.gov.au/privacy/privacy-registers/privacy-codes/childrens-online-privacy-code) | L18 |
| 11 December 2027 | EU: all duties of the Cyber Resilience Act | L13 |
| 2028 or later | EU: KIDS Act and Digital Fairness Act, if they become law | [Section 4.5](#45-proposals-in-the-eu) |

## 4. The laws

### 4.1 European Union

| Rule | What it asks | Where we do it | Open |
|---|---|---|---|
| [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) Art. 5, 25 | Little data, one purpose, protected from the first day | One line per field: [DATA_MAP](legal/DATA_MAP.md). No position leaves the phone: `services/net/privacy-gate.ts` in the app, `http/privacy.ts` on the server. Strict start values: `defaultSafety` in `packages/core/src/player.ts`. Of what is older than 90 days only the day is left, not the hour | G5 |
| Art. 6 | A legal reason for each use | Grown-up: contract. Child: consent of the parent. Security: legitimate interest | L3 |
| Art. 7, 8 | A parent says yes for a child. We can prove it. Taking it back is as easy | Only adults open an account. "Add a child" stores the version of the text and the time (`consents`), and takes only a text that exists. Taking it back is one button, in the app or behind the link in our second email, there without app and password. Both delete the child at once. What stays of a yes for three years, without the child: `consent_proofs`, read with `game consent-proof`. Has the grown-up who said yes left the family? Then whoever stayed is asked for a new yes | L2, L17 |
| Art. 9 | No data about health without a clear yes | We ask nothing about health. *Gentle mode*, or a figure with a hearing aid or wheelchair, could be read as a hint; the skin colour or the headscarf of a figure as one about origin or religion | L3 |
| Art. 12-14 | Information that people understand, children too | [Notice for grown-ups](legal/en/privacy-notice.md), [eight sentences for children](legal/en/privacy-for-children.md), English and Spanish, in the app at most three touches away | - |
| Art. 15-20 | See, correct, take along, delete | Built: export, delete a family, delete one child, a letter when everything is gone. Deleting also works without the app. Questions by letter: answer within one month | - |
| Art. 22 | No machine decides alone | The risk score blocks nobody. A person decides in the console | - |
| Art. 27, 37 | Representative in the EU, data protection officer | Placeholders in the notice | L5 |
| Art. 28, 44 | Contracts with helpers. Data leaves the EU only under conditions | Two helpers: hosting and mail. Choose both in the EU | Owner |
| Art. 30 | A list of all processing | DATA_MAP is this list | - |
| Art. 32 | Security | [SECURITY.md](SECURITY.md) | - |
| Art. 33, 34 | Data in the wrong hands: authority within 72 hours, families without delay | [Safety concept, section 7](legal/SAFETY_CONCEPT.md#7-when-something-happens) | - |
| Art. 35 | Written risk assessment (DPIA) before the start | We think it is needed: children and new technology. Material: DATA_MAP, SAFETY_CONCEPT, this page | **Owner and lawyer, before wave 1** · L3 |
| [ePrivacy](https://eur-lex.europa.eu/eli/dir/2002/58/oj) Art. 5(3) | Store or read on a phone only what the service needs, or ask | No cookies, no advertising number. Our own random number travels only with an account | G5 |
| [Digital Services Act](https://eur-lex.europa.eu/eli/reg/2022/2065/oj) | Contact address, a way to report bad content. More for platforms; very small companies are free of most of that part (Art. 19) | Nothing in the game is public. Contacts in the notice and the [rules](legal/en/community-rules.md) | L9 |
| [Guidelines on minors](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=OJ:C_202505519) of 2025, for platforms | Location, microphone and camera off by default. No pull to come back | No location for children. No microphone. Camera only after a tap. No streaks ([charter](ENGAGEMENT.md)) | - |
| [Irish guide for children's data](https://www.dataprotection.ie/en/dpc-guidance/fundamentals-child-oriented-approach-data-processing) | What the Irish authority expects, in 14 points | Same principles as section 1. Not compared point by point | Lawyer in Ireland, before wave 2 |

**From which age can a child say yes alone?** (Art. 8 GDPR)

| Age | Countries |
|---|---|
| 13 | Belgium, Estonia, Finland, Latvia, Malta, Portugal, Sweden · Norway · United Kingdom |
| 14 | Austria, Bulgaria, Cyprus, Italy, Lithuania, **Spain** (a [bill for 16](https://www.mobileworldlive.com/spanish/las-elecciones-espanolas-del-29-n-dejan-en-el-cajon-las-leyes-de-ia-menores-y-deepfakes/) lapsed in October 2026) |
| 15 | Czechia, [Denmark](https://danskelove.dk/databeskyttelsesloven/6), France, Greece, Slovenia |
| 16 | Croatia, Germany, Hungary, **Ireland**, Luxembourg, Netherlands, Poland, Romania, Slovakia |

Sources: [euconsent](https://euconsent.eu/digital-age-of-consent-under-the-gdpr/),
[EU agency for fundamental rights](https://fra.europa.eu/en/publication/2017/mapping-minimum-age-requirements-concerning-rights-child-eu/consent-use-data-children). Lists on the internet
disagree. **For our game the number does not matter:** only an adult opens an account, and every child's profile needs a grown-up's yes.

**The way to a yes**

| Step | What happens | Today |
|---|---|---|
| 1 | The child plays as a guest. We store nothing | Built |
| 2 | "Hand the phone to your grown-up": question, year of birth, email, password | Built: `account`, proved by `e2e/account.spec.ts` |
| 3 | First email: who we are, what we want to store, how to say no. The link confirms the address | Built |
| 4 | "Add a child": text, two empty boxes, two answers of the same look. Version and time are stored | Built: `pairPhone`, proved by `e2e/pairing.spec.ts` |
| 5 | Second email a day later: what was agreed, and how to take it back | Built: `services/consents.ts` on the server, proved by `e2e/letters.spec.ts` |
| 6 | No answer? After 14 days everything is gone, without another letter | Built |
| 7 | New data or a new use: we ask every parent again | [Rule](legal/README.md#4-versions-and-dates) |

### 4.2 United Kingdom

| Rule | What it asks | Where we do it | Open |
|---|---|---|---|
| UK GDPR | As in the EU. Age 13; [a minister may change it](https://www.legislation.gov.uk/ukpga/2026/21/section/72) to up to 16. [Children need higher protection](https://www.legislation.gov.uk/ukpga/2025/18/section/81) | Same as section 4.1 | L5 |
| [Complaints](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/06/new-data-protection-complaints-law-now-in-force/), since 19 June 2026 | Confirm within 30 days that a complaint has arrived | Notice, section 7. [Safety concept](legal/SAFETY_CONCEPT.md#four-classes): three working days | - |
| [Selling to children](https://assets.publishing.service.gov.uk/media/691b9bd821ef5aaa6543ee6f/Unfair_commercial_practices_CMA207_18_Nov_2025__2_.pdf) | Never tell a child to buy, or to ask a parent for it | A child sees no price and no store. Words like "buy now" are forbidden | - |
| Online Safety Act | [Ofcom](https://www.ofcom.org.uk/online-safety/the-online-safety-act-and-gaming-know-the-risks-know-the-rules-know-how-to-comply) names games with chat or content made by players. Duties: written risk checks | We have neither chat nor public content. But friends send gifts and twelve fixed pictures | L21 |

**[Children's Code](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/), 15 standards**

| # | Standard | What we do | Open |
|---|---|---|---|
| 1 | Best interests of the child | [Charter](ENGAGEMENT.md): rest costs nothing, the biggest button is *Home* | - |
| 2 | Risk assessment | See Art. 35 above | Owner |
| 3 | Right for the age | Everybody counts as a child until an adult has proved the opposite. Four cards: 4 to 6, 7 to 9, 10 to 17 years, 18 or older | - |
| 4 | Clear words | Eight sentences with pictures, read aloud | - |
| 5 | No harmful use of data | Used for the game and for nothing else | - |
| 6 | Keep your own rules | [Rules](legal/en/community-rules.md), answer times in the safety concept | - |
| 7 | Strict start values | All off. A child under ten starts each walk with the handshake of two people, until a grown-up allows it to go alone | - |
| 8 | Little data | DATA_MAP | - |
| 9 | Sharing | With nobody. Friends only after two parents said yes. Names that a child has typed stay in the family | - |
| 10 | [Location](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/10-geolocation/) off, and an obvious sign when it is on | No live map in a child's profile. The grown-up who uses it sees *Live map* beside the metres, as long as it is on | - |
| 11 | Tell the child what parents can see | In the notice for children, and in the same words in its settings and on the page of the family | - |
| 12 | Profiling off | None. The risk score only looks for robots | - |
| 13 | No nudging | No countdown, no guilt, no streaks | - |
| 14 | Connected toys | We have none | - |
| 15 | Easy tools for the own rights | Export and delete for the parent, in the app. A child asks its grown-up | - |

### 4.3 United States

**Closed for now.** This table says what is missing before the USA can open.

| Rule | What it asks | Where we do it | Open |
|---|---|---|---|
| [COPPA](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312), new version in force for everybody since 22 April 2026 | A parent's yes before collecting data of a child under 13 | Guest: we collect nothing. The position: what "[is stored on the device and is never transmitted](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)" is not collected, says the FTC | L1 |
| [§ 312.4](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.4) notice | Direct notice to the parent, notice on the web, with time limits and reasons for technical numbers | First email, privacy notice sections 2, 6 and 10 | - |
| § 312.5 way of consent | Email and a second step are enough only if a child's data is **not shown to others** | Without friends: yes, the second step is the email a day later. With friends, others see an invented name, a figure and a level | L2 |
| § 312.6, 312.7 | Parents see and delete. Never ask a child for more than the game needs | Export, delete. The guest has the whole game | - |
| [§ 312.8](https://www.law.cornell.edu/cfr/text/16/312.8) security | A written programme, a named person, a yearly check, written promises of the helpers | Material: SECURITY.md | Owner |
| [§ 312.10](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.10) time limits | Never keep for ever. The FTC [wrote to four companies](https://www.ftc.gov/news-events/news/press-releases/2026/12/ftc-warns-four-companies-about-compliance-childrens-privacy-law) about this on 22 December 2026 | DATA_MAP section 6, notice section 2 | G4 |
| Age signals: [Texas](https://www.mofo.com/resources/insights/251111-texas-targets-app-stores-with-new-accountability-law), live. [California](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB1043), 1 January 2027. Utah, Louisiana, Alabama | Ask the phone for the age group, keep it to ourselves, stop when a parent takes the permission back | Nothing. Apple: [age assurance](https://developer.apple.com/support/age-assurance/). Google: [age signals](https://developer.android.com/google/play/age-signals/overview) | **G14** · L6 |
| Design codes: [Vermont](https://legislature.vermont.gov/statutes/section/09/062/02449a), Nebraska | Strict start values, no design that keeps children online | Principles 6 and 8 | L7 |
| Metres walked: Washington's health data law, [FTC health breach rule](https://www.ftc.gov/healthbreachnotificationrule) | Consent, notice after a leak | We say "activity", not "health" | L8 |

One violation can cost [up to 53,088 dollars](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions). A toy maker was punished because
[a library in its app](https://www.justice.gov/opa/pr/stipulated-court-order-resolves-allegations-chinese-toy-maker-apitor-technology-co-violated) took the location of children: that is why principle 7 is strict.

### 4.4 Brazil, Latin America, Australia

| Where | What it asks | Where we do it | Open |
|---|---|---|---|
| **Brazil**, [Law 15.211/2025](https://www2.camara.leg.br/legin/fed/lei/2025/lei-15211-17-setembro-2025-797997-normaatualizada-pl.html), in force since 17 March 2026 | Tools for parents, nothing that keeps children longer (Art. 17). No paid surprises (20). Contact only after a parent said yes (21). Representative (40) | Limits, rules, two parents for each friend, nothing random for money | L5, L6 |
| Brazil, data leak | Authority and families within [3 working days](https://www.mattosfilho.com.br/unico/regulamento-incidente-seguranca/) | Safety concept, section 7 | - |
| **Mexico**, [new data law](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf) since 21 March 2025 | Notice, consent, rights | Same texts. The names of the rights differ | L18 |
| **Chile**, Law 21.719 from 15 October 2027 | Consent of the parents for younger children. Sources say 14 or 16 | We always ask | L18 |
| Other countries in Latin America | We have not checked them | | L18 |
| **Australia**, code for children from 10 December 2027 | Not read in detail | | L18 |

### 4.5 Proposals in the EU

Not law. We build for them now, because changing later is expensive.

| Proposal | What it would ask | We |
|---|---|---|
| [KIDS Act](https://digital-strategy.ec.europa.eu/en/faqs/kids-act-explained), 17 September 2026 | Under 13 only through a grown-up. Location, camera, microphone and push off at first. No contact that nobody asked for. No streaks and no presents for logging in. Tools for parents | Do this already. Look again when the final text is there |
| [Digital Fairness Act](https://commission.europa.eu/document/download/0575d59f-554f-4a9e-b54b-e6b717175809_en?filename=Proposal+for+a+Digital+Fairness+Act_0.pdf), 11 November 2026 | Real prices for virtual money. No paid surprises for minors. **No "pay to progress" for minors** | First two: yes. The third may hit **Cloud Rides and the 10 extra Light of the Keeper Pass**, although only a grown-up can buy them. One switch takes the shortcuts out of the store. L11 |

## 5. The stores

### 5.1 Apple

Numbers belong to the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).

| Rule | What it asks | Where we do it | Open |
|---|---|---|---|
| 1.3, 2.3.8, 5.1.4: category | "For kids" only in the Kids category. It forbids links and purchases without a gate, and [cannot be left again](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/) | Category **Games**, words "for families". No advertising, no statistics company | - |
| 1.4.5 | Do not push people into danger | Safety concept. An encounter opens only when somebody stands still, and waits when somebody walks on | - |
| 2.1 | Testers can try everything | [REVIEW_NOTES](store/REVIEW_NOTES.md), demo family | Owner |
| 2.3.6 | Honest age rating | [AGE_RATING](store/AGE_RATING.md) | - |
| 3.1.1 | Everything digital is bought through Apple | `services/phone/store.ts`. Receipts are checked on the server | - |
| 4.5.4 | The game works without notifications | Off at first, for grown-ups only, made on the phone | - |
| 5.1.1(i) | Privacy notice in the store **and in the app**, with time limits | In the app: settings, account, grown-ups' area. For the store: the page `/privacy` | - |
| 5.1.1(v) | Play without an account. [Delete the account in the app](https://developer.apple.com/support/offering-account-deletion-in-your-app/), and say when it is done | Guest. Deletion in the app (*Account → Delete*), with a letter when it is done | - |
| 5.1.2(i) | Never force a permission | Without location: steps. Without steps: sofa. Without camera: 3D picture | - |
| 5.1.2(vi), 5.1.3 | Nothing from camera, AR or motion for advertising | Camera and steps stay on the phone. Metres are used only in the game | - |
| [App Privacy](https://developer.apple.com/app-store/app-privacy-details/) | Declare what is stored | [STORE_FORMS, section 2](legal/STORE_FORMS.md#2-apple-app-privacy). **Metres per day are "Fitness"** | Owner |
| [Shared Location](https://developer.apple.com/news/?id=yxkh08us) | Can somebody see where another person is? | **No** | Owner, until 12 January 2027 |
| [Trader](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/) in the EU | Public name, address, phone, email | Placeholder values in `infra/operator.env` | L9 |

### 5.2 Google Play

| Rule | What it asks | Where we do it | Open |
|---|---|---|---|
| [Target audience](https://support.google.com/googleplay/android-developer/answer/9867159) | Tick every age group that the app is made for | 6-8, 9-12 and all older groups. **Our first card says "4 to 6 years"**: tick "5 and under" too, or let the card start at 6 | Owner decides |
| [Families](https://support.google.com/googleplay/android-developer/answer/9893335): mixed audience | A neutral question about age, before anything that is not for children | "Who is playing?", four equal cards. **A card is not a proof:** "Grown-up" alone opens nothing | Built |
| Families: **location** | Apps only for children may not ask for location. Google also writes "don't request device location for apps directed at children" | A child never sees the question. **Still our biggest risk in the review.** Way out: build with `LOCATION=off` | Owner decides |
| [Precise location](https://support.google.com/googleplay/android-developer/answer/17033915), from 27 January 2027 | Explain why an approximate position is not enough | [Ready text](legal/STORE_FORMS.md#4-google-the-other-forms) | Owner |
| [Health apps](https://support.google.com/googleplay/android-developer/answer/14738291) form | Every app answers | "Activity and fitness", because we count steps | Owner |
| [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) | Declare what is stored | [STORE_FORMS, section 3](legal/STORE_FORMS.md#3-google-data-safety). **Metres per day are "Fitness info"** | Owner |
| [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) | In the app **and** on a web page, without the app | The page `/delete-account` leads to `/link/leave`: type the address, open the link in the letter, choose | - |
| Families: AR | A warning about parents and real dangers each time AR opens | The safety sentences come each time, last of all questions, and are said aloud to little ones: `stage/ar/entrance.ts` | G10 |
| Families: contact | A grown-up acts before children exchange anything, and can switch it off | Two parents for each friend. Trading: family, approved, off, and a yes for each trade | Built |
| [Photos](https://support.google.com/googleplay/android-developer/answer/16558241) | Read the gallery only if it is the heart of the app | We never read it, we only save. All read permissions are blocked | - |
| Payments | Play Billing for everything digital | `services/phone/store.ts` | - |

### 5.3 A reason for every permission

This is the list behind [`apps/mobile/privacy-rules.json`](../apps/mobile/privacy-rules.json). `tools/native-privacy.mjs` refuses a build that asks for more. **A new line needs a reason
here, new answers in both store forms, and a yes of the owner.**

| Permission | Why | Who is asked, when | Without it |
|---|---|---|---|
| `INTERNET`, `ACCESS_NETWORK_STATE` | Server, hint "no network" | Nobody | The game works offline |
| `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `NSLocationWhenInUseUsageDescription` | Place the globe "here". Live map: a creature 45 m away needs a precise position | Only a grown-up, in the grown-ups' area, after a tap | Town from a list. Steps |
| `ACTIVITY_RECOGNITION`, `NSMotionUsageDescription` | Steps move the figure | Everybody, at the first walk | From the sofa |
| `CAMERA`, `NSCameraUsageDescription` | Creatures in the own room. Code of the second phone | Everybody, after a tap | 3D picture. Type the code |
| `NSPhotoLibraryAddUsageDescription` | Save a photo | Grown-up, after a tap on "Keep it" and our own question | The picture stays on the screen until it is left, then it is deleted |
| `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` | A reminder for grown-ups, made on the phone, also after a restart | Grown-up. Off at first | Nothing changes |
| `USE_BIOMETRIC`, `USE_FINGERPRINT`, `NSFaceIDUsageDescription` | Door to the grown-ups' area. The phone only says yes or no | Grown-up | Code of the phone, or a question |
| `VIBRATE`, `WAKE_LOCK` | Gentle buzz. The screen stays on during an outing | Nobody | - |
| `com.android.vending.BILLING` | Family store | Nobody | - |
| `com.android.vending.CHECK_LICENSE` | Is this the genuine app? | Nobody | - |
| `NSMicrophoneUsageDescription`, `NSPhotoLibraryUsageDescription` | **Two texts, but no question.** Libraries contain the code, so [Apple wants a text](https://developer.apple.com/forums/thread/744965). Ours say "The game never listens" and "The game never looks at your photos" | Nobody, ever | - |

**Never:** microphone, reading photos, contacts, location in the background, Bluetooth, advertising number, health data of the phone, exact alarms.

**Not needed:** `HIGH_SAMPLING_RATE_SENSORS`. Android wants it from apps that hear a sensor more than 200 times a second
([Android](https://developer.android.com/develop/sensors-and-location/sensors/sensors_overview), read on 30 December 2026). Our own module `motion` hears the pushes of the ground 25 times a
second and how the phone is held 20 times. The numbers stay in the memory of the phone; only the count of the steps goes on.

### 5.4 Libraries that want more than we do

Read in the installed packages. [`app.config.ts`](../apps/mobile/app.config.ts) and its plug-in `quiet-libraries.ts` switch everything in this table off since 24 December.
What is left: G5. **Look here again after every update of a library.**

| Library | Brings along | How it is switched off |
|---|---|---|
| `@reactvision/react-viro` | Tells its maker the phone model and a random number each time a scene opens. Code for microphone and gallery | `telemetry: false`, honest texts. The build test refuses an app that pings |
| `expo-camera` | Microphone. Document scanner. On Android the scanner of Google (ML Kit), which [reports to Google](https://developers.google.com/ml-kit/android-data-disclosure) | No sound, both scanners out. Expo delivers its libraries finished, and a finished one ignores these switches: so the camera is built from its source (`buildFromSource` in `apps/mobile/package.json`). The code of a second phone is read by our own reader (`src/services/scanner`), still to be tried on a real Android phone. Typing works too |
| `expo-application` | Google's list of which advertisement led to the installation | Its permission is taken out of the app |
| `expo-audio` | Microphone, playing in the background | Both off |
| `expo-media-library` | Reading the whole gallery | Only saving. Read permissions are blocked |
| `expo-notifications` | Google's push service and its reports | Both taken out of the app. Never add `google-services.json`. Reminders are made on the phone |
| `expo-location` | Location in every Android build | Blocked when `LOCATION=off`. Never in the background |
| ARCore, by Google | Must be [named in the app](https://developers.google.com/ar/develop/privacy-requirements) | Not a switch, but a sentence: STORE_FORMS section 6 (G10). Never use its cloud functions |

### 5.5 Age ratings

| Who | We expect | What would raise it |
|---|---|---|
| Apple | **4+**, in Brazil **A12** | "Wellness topic": 9+. Shared location: A16 in Brazil |
| PEGI, Europe | **7**: *In-game purchases*, *Pressure to Play* | [Since June 2026](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories): offers with an end 12, loss for staying away 12, paid surprises 16, free chat 18 |
| ESRB, USA | **Everyone**: *In-Game Purchases*, perhaps *Users Interact* | [List](https://www.esrb.org/ratings-guide/) |
| Germany, Brazil and others | 0 or 6 · L or 10 | Same form (IARC). Our estimate |

Answers to every question: [AGE_RATING](store/AGE_RATING.md). **Can *Pressure to Play* go away?** Since 24 December our quests wait for the next walk and no longer end with the day. That may
not be enough: somebody from PEGI also named reasons to come back ["at seasonal moments"](https://www.gamereactor.eu/pegi-explains-its-biggest-update-yet-from-interaction-risks-to-why-steam-and-apple-are-missing-1710673/), and we have festivals. Plan with 7. If the form says 3, good.

## 6. Buying, refunds, accidents

| Rule | What it asks | Where we do it | Open |
|---|---|---|---|
| [Consumer rights](https://eur-lex.europa.eu/eli/dir/2011/83/oj) in the EU, similar in the UK | Clear price and content before buying. 14 days to cancel; for digital things this ends when delivery starts, if the buyer agreed | Real price of the store next to every product. [Purchases and refunds](legal/en/refunds.md): "Ask anyway: we are on your side" | L10 |
| [Button to cancel](https://www.hlc.com/en/publications/eu-consumer-protection-law-update-new-mandatory-withdrawal-button-what-online-traders-need-to-know), since 19 June 2026 | As easy as buying | [Apple](https://www.apple.com/uk/legal/internet-services/itunes/) has "Withdraw Transaction", Google has [its form](https://support.google.com/googleplay/answer/15576634). Is that enough for us? | L10 |
| [Digital content](https://eur-lex.europa.eu/eli/dir/2019/770/oj) | It works, stays safe with updates, or money back | Terms, section 8 | L10 |
| [Unfair practices](https://eur-lex.europa.eu/eli/dir/2005/29/oj), Annex I no. 28 | Never tell children to buy or to ask parents for it | A child sees no price, no store and no "ask your parents" next to a product | - |
| [Virtual money](https://commission.europa.eu/document/download/8af13e88-6540-436c-b137-9853e7fe866a_en?filename=Key+principles+on+in-game+virtual+currencies.pdf), principles of the EU authorities | Price in real money, no bundles that do not fit | **No money that can be bought.** Buttons and thread are only earned | - |
| Purchases by children. A store had to [pay back 32.5 million dollars](https://www.ftc.gov/news-events/news/press-releases/2014/01/apple-inc-will-provide-full-consumer-refunds-least-325-million-settle-ftc-complaint-it-charged-kids) in the USA | Nobody pays without a real yes | Off at first. Limit 10 US dollars a month, never above 30 (`services/orders.ts`). Behind the grown-ups' door; then Apple or Google asks, too. We support refunds | G29 |
| Offers with an end | PEGI 12, charter E10 | None. The content check refuses one for money (`packages/content/src/validate.ts`) | - |
| Subscriptions | Reminder, easy ending | **We have none.** The Keeper Pass ends after 30 days with a walk and never renews | - |
| Refund | Things go back, nothing else is lost | `settlement.ts`, messages of both stores | - |
| [Accidents](https://eur-lex.europa.eu/eli/dir/2024/2853/oj/eng): new liability law of the EU for products from 9 December 2026 | **Software is a product now.** Whoever sells a faulty one pays for injuries, even if nobody was careless. Free open-source software is excluded, but ours sells something. [Spain and Ireland had no new law yet](https://www.faegredrinker.com/en/insights/publications/2026/12/transposing-the-eu-new-product-liability-directive-a-member-state-progress-report-december-2026-update) in December 2026 | Safety concept, incident record, [quick repair of a wrong map](../infra/README.md#a-wrong-or-dangerous-place-on-the-map) | **L20, insurance** |
| Taxes | Keep bills for years | `{{RECEIPT_YEARS}}` | L17, tax adviser |

## 7. Map, software and names

| Topic | What it asks | Where we do it | Open |
|---|---|---|---|
| Map data of OpenStreetMap, licence [ODbL](https://www.openstreetmap.org/copyright): **credit** | "© OpenStreetMap contributors" with a link, [where the map is seen or one tap away](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) | The line travels inside every map square (`OSM_ATTRIBUTION`). It stands on the globe and below the map of `placeGlobe`, and leads to *Thank you* (`credits`), where it has its link | - |
| ODbL: **share alike** | Who gives a changed database to others, offers it under the same licence, or the way it was made | Our reading: a map square is a changed database, [the 3D picture is not](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline). The way it is made is public: `apps/server/src/atlas` | L12 |
| Servers of OpenStreetMap | Commercial users run their own map service | The production server refuses public ones (`atlas/index.ts`) | - |
| Licences of other software | Name them all, with their own words | `npm run licences` writes `apps/mobile/assets/licences.data`: owners and licence of everything in the app, also of what its libraries carry along (`tools/licences/by-hand.json`). *Thank you* (`credits`) shows all of it, without network | - |
| **Our own licence** | [`LICENSE`](../LICENSE) says MIT for the whole folder, the [README](../README.md#licence) says "Code: MIT" | Figures, stories, music and name are not mentioned: everybody could sell plush toys of them | L19 |
| Names, look, patents | No confusion with other games. No protected mechanics | [Research 01](research/01-references-and-ip.md), task [T-001](../tasks/T-001-search-and-register-the-names.md) | L15 |
| [Cyber Resilience Act](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting), EU | Since 11 September 2026: report a used security hole within 24 hours. All duties from 11 December 2027. [Open source counts when it earns money](https://www.lewissilkin.com/insights/2026/07/31/eu-cyber-resilience-act-guidance-now-out-heres-what-you-need-to-know-102nfex) | [Security policy](../SECURITY.md), safety concept section 7 | L13 |
| [Accessibility Act](https://eur-lex.europa.eu/eli/dir/2019/882/oj), EU | Online shops are usable for everybody. [Very small service companies are free](https://www.ccpc.ie/business/enforcement/accessibility/european-accessibility-act-guidelines-for-microenterprises/) | [UX blueprint](UX_BLUEPRINT.md): read aloud, large text, no gestures needed. Not tested | L22 |

## 8. What is missing

**Before** says when it has to be done. **A** before the first family outside the team plays. **B** before the store pages open. **C** before friends, gifts and trades are switched on.

### Stop signs

| # | Danger | What to do | Where | Before |
|---|---|---|---|---|
| **G2** | *Done.* **The live map opened too easily.** A guest who tapped the card "Grown-up" could switch it on. A guest child with an own phone code opened the grown-ups' area with its own face | Live map only with a family account and a confirmed email. The multiplication question whenever the profile is a child's, also for a guest | `packages/core/src/rules/profile.ts`, `apps/mobile/src/state/index.ts` (`isKid` looks only at the login) | A |
| **G24** | *Done, with tests.* **"Stand still to play"** Our charter and the notes for Apple and Google promise it | An encounter opens only when nobody walks. When somebody walks on, it asks to stand still, and half a game or half a ribbon is still there afterwards. The same in the real room: it opens only while standing, says so when feet move, and closes when somebody walks on (T-097, T-098). Only a real phone can prove how soon it notices feet while the camera looks around (T-005) | `movement.playBelowKmh`, `calm` in `apps/mobile/src/state/world/store.ts`, `apps/mobile/src/features/encounter/StandStill.tsx` | A |
| **G26** | *Done, with tests.* **The live map started without a real map.** Then creatures stood on an invented meadow, and real feet followed them across real streets | Live map only when `region` is `ready` **and** the map has a source: a region with almost no public ground becomes the invented meadow, and there we count steps | `apps/mobile/src/state/world/store.ts`, `hasStreets` | A |
| **G28** | *Done, with tests.* **Creatures could stand right at the edge of water**, and small ponds were not in the map. Small children run ahead | Everybody who waits keeps 5 m distance: rivers, canals, ditches, ponds, the sea. Ponds from 50 m² are on the map, smaller ones are drawn that large, and streams are at least 5 m wide, because phones lost half of the narrower ones on large globes. The map can still be wrong: [9.1](legal/RELEASE_CHECKLIST.md#9-outside) stays | `WATER_CLEAR_M` in `packages/globe/src/map/ground.ts`, `visible` in `apps/server/src/atlas/osm/convert.ts` | A |
| **G11** | *Done, with tests.* **A dangerous place could not be taken out of the game.** And a phone kept its first map for ever, so a corrected map did not arrive | One command at the server, and within a day nobody waits there, also on phones that have the map: they ask for a newer one once a day. "Is a place here not safe?" does the same at once on the own phone of a grown-up, and no request knows about it | [`game quiet`](../infra/README.md#a-wrong-or-dangerous-place-on-the-map), `packages/globe/src/map/quiet.ts`, `apps/mobile/src/state/regions.ts` | B |
| **G23** | *Done, with tests:* friends and gifts (`apps/server/test/friends/gifts.test.ts`), trades (`apps/server/test/trades/questions.test.ts`, "words"), the Cheer-Off of several phones (`apps/server/test/live-line/processes.test.ts`, "names"). **Names that children invent could reach another family** inside a traded creature or the team of a Cheer-Off | One test for each route | `TradeInfo` in `api.ts`, `MatchSetup` in `match-types.ts`, both in `packages/core/src` | C |

### Everything else

| # | What is missing | What to do | Where | Before |
|---|---|---|---|---|
| G1 | *Done.* Ages 13 to 17 counted as grown-ups | Third card "10 to 17". Grown-up means 18 | `packages/core/src/ids.ts`, `packages/i18n` | B |
| G3 | *Done, with tests.* The first email is the notice and says who we are; an address that nobody confirms is forgotten after 14 days. A day after a yes comes the second email, in the words of [parental-consent.md](legal/en/parental-consent.md), text 3, and its link takes the yes back | - | `apps/server/src/services/consents.ts`, `apps/server/test/accounts/letters.test.ts` | - |
| G4 | Time limits. *Done, with tests:* numbers of a day, opened gifts, trades that are over, answered questions and unfinished requests go after 90 days, bills after `RECEIPT_YEARS`: the server and the texts read the same line. Missing: the logs of the server | The [weekly line](DEPLOYMENT.md#63-the-first-start) in the `crontab`; an alarm when it is not there: [T-111](../tasks/T-111-hear-about-trouble-before-the-families-do.md) | `jobs/cleaning.ts`, `services/settlement.ts` | B |
| G5 | *Done:* the build test knows the two texts of [section 5.3](#53-a-reason-for-every-permission) and refuses them when a library puts in its own words, and it refuses Google's scanner. Missing: nobody has watched a real phone | Watch the network of a real phone: [1.3](legal/RELEASE_CHECKLIST.md#1-the-build) | `apps/mobile/privacy-rules.json` | A |
| G6 | *Done, with tests:* the page `legal` shows all seven texts in both languages, at most three touches from the globe, and *Purchases and refunds* only after the question for a grown-up. The notice for children is eight cards, and a touch lets Wick say what is on them. `credits` names everybody with their licence. Both places where somebody agrees, the account and the consent for a child, lead to their texts | - | `apps/mobile/src/features/settings`, `e2e/settings.spec.ts`, `e2e/account.spec.ts` | - |
| G7 | *Done, with tests.* Nobody could delete an account without the app: the server wanted a proof of the app | `/link/leave` sends a link to the address of the account, like "new password". Then the same 14 days and the same letters as in the app | `apps/server/src/routes/links.ts`, `e2e/letters.spec.ts` | - |
| G8 | *Done:* "15 more minutes" asks the grown-up before the rules hear of it, played by `e2e/globe.spec.ts` | - | `apps/mobile/src/features/globe/Edges.tsx` | - |
| G9 | *Done:* the content check refuses an offer for money that ends with a festival. The switch *Sell rainy-day shortcuts* leaves out the Keeper Pass (10 more Light) | The pass: after L11 | `packages/content/src/validate.ts` | B |
| G10 | *Done in the one door:* the safety sentences come each time the camera opens, and Android shows a grown-up the notice about Google's service once, with its link. No screen can go around it. All doors in the screens go through it: the table on the globe, the encounter, the photo (T-098). Only a real phone can prove (T-005): Google's own question before ARCore is installed, the camera and its light, the floor, and that `takeScreenshot` shows the room and leaves no file behind (after a crash the next start takes it away, `services/phone/leftovers.ts`) | Words word for word as in [STORE_FORMS](legal/STORE_FORMS.md#6-words-that-a-store-wants-to-see-inside-the-app). Every screen uses `useRealRoom` | `stage/ar/entrance.ts`, `stage/ar/useRealRoom.ts`, played by `e2e/room.spec.ts` | A |
| G12 | *Done in its simple form, with tests:* while the shadow of the moon touches the Earth no walk begins, a running one ends kindly and the camera stays closed, everywhere. Known until the end of 2030 | Once a year somebody makes the list longer: [checklist, 9.9](legal/RELEASE_CHECKLIST.md#9-outside). [Safety concept, section 4](legal/SAFETY_CONCEPT.md#4-the-eclipses) | `packages/core/src/eclipses.ts`, `e2e/rest.spec.ts` | - |
| G13 | *Done.* The globe shows `attribution` whenever there is a map, and so does the map on which a grown-up places it. A touch leads to `credits`, and there it stands with its link | - | `apps/mobile/src/features/settings/CreditsScreen.tsx`, `apps/mobile/src/features/place-globe/MapCard.tsx` | - |
| G14 | No age signal, no answer when a parent takes the permission back in the store | One small plug-in, asked only where a law wants it | `apps/mobile`, `POST /v1/store/apple/notifications` | USA, Brazil |
| G15 | The name of the family and of creatures is free text | Hint "no real names". Lists for children, as designed | Screens `family`, `creature` | B |
| G16 | *Done, with tests.* Quiet hours follow the clock, and in winter it is dark at five. No word about heat, ice or storm | The door asks about the weather once a week. It says when the sun goes down before everybody is home, and on the way the globe says it once, 20 minutes before. **Nothing ends by itself, on purpose:** a grown-up knows whether the street has lamps, and an end at sunset would tell our server on which line of the Earth this family lives. The phone calculates the sunset and tells nobody | `packages/globe/src/sun.ts`, `apps/mobile/src/state/dusk.ts`, screens `handshake`, `globe` | A |
| G17 | *Done, with tests.* The proof of a yes disappeared with the child, and nobody was the parent who had agreed when that grown-up left. Now a line stays for three years: a code instead of the address, which text, the two days, nothing about the child. Whoever stays in the family is asked for a new yes | After L17: another number of years, or none, is one constant (`PROOF_YEARS`) and [the sentences that name it](legal/README.md#4-versions-and-dates) | `services/consent-proofs.ts`, `services/consents.ts`, `test/accounts/proofs.test.ts`, `new-yes.test.ts` | - |
| G18 | *Done, with tests.* Exact times older than 90 days become noon of their day: in the saved game, also of whoever does not play any more, and in the list of bookings (`ledger`). Only the last walk of somebody keeps its times | - | `rules/old-times.ts`, `jobs/old-hours.ts`, `jobs/cleaning.ts` | - |
| G19 | *Done, with a test.* A new installation empties the keychain of an iPhone first | - | `apps/mobile/src/state/fresh-installation.ts` | - |
| G20 | *Done, with a test.* The server took any word as the version of the consent | A new text goes into `CONSENT_VERSIONS`: [versions](legal/README.md#4-versions-and-dates) | `services/consent-versions.ts` | - |
| G21 | *Done, with a test.* There was no email "everything is deleted" | - | `services/farewell.ts` | - |
| G22 | *Done.* Comments said that a map square has 50 to 95 km². In the north it is less: 43 at 48°, 24 at 60° | - | `api.ts`, `geo.ts`, `tile.ts`, `client.ts`, ARCHITECTURE, ADR 003 | - |
| G25 | *Done.* The handshake of two people was on at first only for ages 4 to 6 | Also for 7 to 9: [doctors](research/05-health-learning-value.md#3-safe-walking) want an adult with most children under ten | `packages/core/src/player.ts` | A |
| G27 | *Done:* the sign "Live map" beside the metres of the walk, and "Your grown-up can see how far and how long you walked, how many Brumigos you helped and how often you talked together": in the settings of a child word for word from its notice, and always on the page of the family. A test holds the three sentences together | [SECURITY.md](SECURITY.md#6-children-online) promises it | Screens `globe`, `family` | B |
| G29 | *Done for purchases:* every one asks again. *Done for single buttons* on pages for everybody, links that leave the app included: `askOnce()` closes the door behind the answer. *Done, with tests, for the rooms of the grown-ups:* whoever leaves the last one in any way locks the door, so a child who gets the phone back is asked again. Inside of the rooms the yes holds for 5 minutes. [One yes, 15 open minutes](https://www.ftc.gov/news-events/news/press-releases/2014/01/apple-inc-will-provide-full-consumer-refunds-least-325-million-settle-ftc-complaint-it-charged-kids) was the case against a store in the USA | - | `leftTheRoom` in `apps/mobile/src/nav/stack.ts`, `useGrownUpDoor`, `payments.ts`, `e2e/parents.spec.ts` | - |

## 9. Questions for the lawyer

Give the lawyer this page and the folder [legal/](legal/README.md). Ask for answers in writing. **First: L1, L3, L4, L9, L16, L20.**

| # | Question | We think |
|---|---|---|
| **L1** | The position stays on the phone. We learn only the size of the globe and "inner, middle or outer part". Is that outside COPPA, and no processing by us under GDPR? | Yes |
| **L2** | Is a yes by email with a second email enough, when approved friends see an invented name, a figure and a level? | EU: yes. USA: a stronger proof before friends open |
| **L3** | Are the legal reasons in [DATA_MAP](legal/DATA_MAP.md) right? Do we need a DPIA? Is *gentle mode* health data (Art. 9)? Are glasses, a hearing aid, a wheelchair, a headscarf or the skin colour of a **figure** data of Art. 9? **May we count how children play**, for sums in which nobody can be found (metres of all families on a day)? The consent says so. In the first weeks one family alone may be out on a day: what fewer than five families did on it goes after 90 days. Is that early enough? | DPIA: yes. Gentle mode: we never ask why, so no. A figure: no, it is the choice of a toy, and nobody has to choose what they are like. Counting: yes, with that sentence. If not, one line leaves children out (`COUNTED_ROLES` in `services/numbers.ts`), and the sentence goes |
| **L4** | Live map: is a confirmed email and the grown-up question enough as proof of an adult? | Yes, because nothing leaves the phone. If not: `LOCATION=off` |
| **L5** | Who has to be named: representative in the EU, the UK, Brazil? Data protection officer? | Depends on the country of the operator |
| **L6** | Age signals: in which countries, and what do we have to do with them? | We stay out of these places until it is built |
| **L7** | Design codes of Vermont and Nebraska: are we big enough to be meant? | Probably not |
| **L8** | Metres walked per day: "consumer health data" in Washington, "health record" for the FTC? | No, a number of a game. We still declare it in both stores |
| **L9** | Are we a "trader" in the stores? Which address becomes public? Do gifts between families make us a hosting service or a platform (Digital Services Act)? | Trader: yes, as soon as we sell. Hosting service at most |
| **L10** | Who is the seller, the store or we? Who offers the cancel button and the information? Is the agreement in the store enough to end the 14 days? | The store does it for Apple and Google. We help everybody |
| **L11** | Cloud Rides and the extra Light of the Keeper Pass: allowed today, and under the Digital Fairness Act? | Today yes. Tomorrow perhaps not: we can switch them off |
| **L12** | ODbL: is the public code of our map builder enough as an offer? May "quiet places" stay a separate list? | Yes to both |
| **L13** | Cyber Resilience Act: are we the manufacturer of a product, and do we have to register for reports? | Yes, as soon as we sell |
| **L14** | [Terms of use](legal/en/terms-of-use.md): liability, minors, changes, law, disputes, minimum terms of Apple | - |
| **L15** | Names in classes 9, 28 and 41, similar looks, patents ([T-001](../tasks/T-001-search-and-register-the-names.md)) | Free, after a web search only |
| **L16** | Consent of the parents for the playtest ([T-004](../tasks/T-004-walk-with-eight-families-for-two-weeks.md)): form, notes, photos, insurance, small present | One page, signed by a parent, no photos of children |
| **L17** | How long: bills, proof of a yes after a child has left, incident file? May that proof stay at all when a parent wants everything deleted (Art. 17(3)(e) GDPR)? Who decides for a child when that grown-up leaves the family, and may the child play on when nobody answers? **Does a deletion have to wait for a person** when children would stay without a grown-up who can decide for them, or when somebody whose account is paused takes the whole family along? | Bills: tax law. Proof and incidents: 3 years, the proof without a name and with a code instead of the address. The other grown-up is asked again, and the child plays on meanwhile: the family has chosen the game, and every letter of ours says how to end it. Deletions do not wait: our support gets a note and has the 14 days |
| **L18** | Mexico, Chile, other countries of Latin America, Australia: what is different, and which order is easiest? | - |
| **L19** | Which licence for figures, stories, music and the name? Which protection is left when AI helped to make them? | Code MIT. The rest: not free for business |
| **L20** | **A child follows a wrong map and is hurt. Who pays?** Which insurance do we need, and from which day? | Insurance before the first family outside the team |
| **L21** | UK Online Safety Act: do gifts and twelve fixed pictures make us a "user-to-user service"? | Unclear. Before the UK opens |
| **L22** | EU Accessibility Act: is the family store a shop in this sense? Do we count as a very small company? | Very small: free of it |
| **L23** | The 3D engine contains ARCore of Google on both phones, on the iPhone too (seen in its files, not in any document of ours). Do the [additional terms of ARCore](https://developers.google.com/ar/develop/terms) want a sentence in our [terms of use](legal/en/terms-of-use.md), and does the sentence that Android shows belong on the iPhone as well? | Unclear, the terms were not readable from where we work. One sentence more hurts nobody |
| **L24** | The drawing library Skia contains the *DNG SDK* of Adobe. Its agreement asks whoever sells a product with it to hold Adobe harmless. May we accept that, or do we leave this part out when we build? | We never open such pictures. Harmless for us |
| **L25** | Somebody of our support team opens the account of a family. The [Court of Justice](https://curia.europa.eu/jcms/upload/docs/application/pdf/2023-06/cp230107en.pdf) (C-579/21) says that the family may learn when and what for. Is a line with the day and "to help" in the export of the data enough, without the name of the colleague? **And what may the export leave out for the sake of others (Art. 15(4) GDPR)?** After a pause, whatever its reason was, it says neither why, nor on which days we have looked, nor which friendships have ended: "write to us, and a person answers". Otherwise what is missing would tell a violent partner that somebody has asked us for help. Only a single parent who is paused because of a danger gets less than others, the own part alone. Without a pause it says of a friendship that has ended only from when until when, not with whom. Every export says that something may be left out. **And one sentence is not always true:** our [terms](legal/en/terms-of-use.md) and the [community rules](legal/en/community-rules.md) say that we write after a pause and say why. When a letter could harm somebody, we send none. Which words are true and still tell nobody that it is this case? | Yes, the export has it. The second part is built like this, too. The sentence: *We write to you, or you ask us, and a person answers* |

## 10. What only the owner can do

- [ ] **Lawyer** for data protection and consumer law in the EU. Hand over section 9. Names and patents: T-001.
- [ ] **Who is the operator?** A person or a company, with an address that may become public. Ask the lawyer and a tax adviser. Values go into `infra/operator.env`, never into git.
- [ ] **Insurance** for accidents and data leaks, before wave 1.
- [ ] **Three mailboxes** (privacy, safety, support) and a **deputy** who reads them on holidays.
- [ ] **Contracts** with the hosting and the mail company (Art. 28 GDPR). Usually a download in their console. Servers in the EU.
- [ ] **DPIA**, signed, before wave 1.
- [ ] **Store accounts** ([T-003](../tasks/T-003-create-the-store-accounts-and-products.md)) and all forms: [STORE_FORMS](legal/STORE_FORMS.md). Two have a date: 12 and 27 January 2027.
- [ ] **Decide:** "5 and under" at Google · live map at the launch or later · Cloud Rides at the launch or later · licence of the figures.
- [ ] **One person who speaks Spanish every day** reads all Spanish texts.
- [ ] **A yearly day** for this page: laws, time limits, helpers, record of incidents.
