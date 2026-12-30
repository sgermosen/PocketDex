# Safety concept

What can go wrong when families walk with our game, what we do about it, and who answers when it happens. Written on 24 December 2026.

> **The game cannot see the street.** It makes danger less likely. A grown-up looks after the child. We say this openly, in the app and in the
> [page for families](en/before-the-first-walk.md) ([Spanish](es/before-the-first-walk.md)): one page, to be read together before the first walk.

| | |
|---|---|
| **Responsible** | {{OPERATOR_NAME}}, and a deputy. Both names are in the vault, not in this file |
| **Read again** | Before every release, every spring, and after every incident of class S1 |
| **Words in the tables** | **Built** = in the game, with a test. Played on 30 December 2026 in the running app. **G** = gap in [COMPLIANCE.md](../COMPLIANCE.md#8-what-is-missing) |

## 1. Seven basic decisions

1. **Nobody can find out where a child is.** No position on our server, no map of other players, no common places ([ADR 003](../adr/003-position-stays-on-the-phone.md)).
2. **Nothing waits at a dangerous place**, as far as the map knows.
3. **Walking and playing are two things.** In the pocket the steps count. To play, we stand still.
4. **Every outing ends by itself**, after 25 minutes. For children there are also 60 minutes a day and quiet hours at night.
5. **Turning round costs nothing.** No countdown, no loss, and somebody waits on this side of the street, too.
6. **Everybody can play everything:** slowly, on wheels, or from the sofa.
7. **When the map is wrong, the place leaves the game within a day after we have read about it**, on every phone that gets to the internet, and a grown-up does it at once on the own phone.
   We correct the map at OpenStreetMap, and ours is [repaired with its next run](../../infra/README.md#a-wrong-or-dangerous-place-on-the-map), at the latest after half a year, and where it matters by hand within days.

## 2. Dangers outside

| Danger | What the game does | What we tell families | Open |
|---|---|---|---|
| **Streets** | Built: nothing waits on a street, on a crossing, in a tunnel, or within 10 m of the middle of a big road (public places: 15 m). Roads above 50 km/h, and through roads without a pavement, count as big. A visitor never appears on the other side of a big road. "Say hello" works from 45 m, so nobody has to cross | Hand in hand, phone away. Cross at the lights, or turn round | - |
| **The map leads us** | Built: with steps, the figure walks over the home map while the family walks anywhere. A child may still try to follow the picture. The live map does not start without real streets: not while they are on their way, and not where our map has none | "The map is a picture, not a guide. Take any safe path" | - |
| **Eyes on the screen** | Built: steps count with the phone in the pocket. "Say hello" works only while standing still, and an encounter waits when somebody walks on | Eyes up, no headphones. One plays, one looks around | - |
| **Car, bus, bike, scooter** | Built: on the live map creatures hide above 13 km/h, and above 25 km/h for at least 45 seconds more. A ride does not count as walking | The phone stays away. The game waits | - |
| **Darkness** | Built: no outing for children from 20:00 to 07:00, a sign 5 minutes before the end, and the sky turns orange. The phone calculates when the sun goes down over its globe: the door says when that is before everybody is home, or when it is still dark in the morning, and on the way the globe says it once, 20 minutes before. It never says a time and never ends a walk: a grown-up knows whether the street has lamps, and our server must not learn when it gets dark here | Back before it gets dark | Without a placed globe nothing is said |
| **Heat, sun, cold** | Built: the door asks about the weather once a week (sentence 5). The whole game also works at home, short outings are complete | Above 32 °C or below -9 °C "feels like": play at home. Shade, water, hat | The game knows no weather, it asks |
| **Thunder** | Built: sentence 5 at the door | Go inside, wait 30 minutes after the last thunder | - |
| **Strangers** | See section 3 | Come to the grown-up. Do not go along, do not show the phone | - |
| **Dogs, wild animals** | - | Stand still, do not run. Ask the human before you touch | - |
| **Water** | Built: nothing waits in water, at a ford, on stepping stones, or within 5 m of a river, canal, ditch, pond, pool, fountain or the sea. Water that dries up in summer counts as well. Pools in private gardens are only known where somebody may wait close by. Better nobody in this place than somebody closer | Grown-up within reach of an arm. We do not play at the edge | The map can be wrong: [checklist 9.1](RELEASE_CHECKLIST.md#9-outside) |
| **Steep edges** | Built, for whatever the map knows: nothing waits within 10 m of a cliff, a retaining wall, a quarry, a dam, a weir, a waterfall, a cave, a mine shaft, a viewpoint or a road being built, above or below, nor in the middle of a dam or a slope that is drawn as an area. 6 m of an earth bank, an embankment, a town wall, a quay, a pier or the way out of a garage, and of a wall that the map calls lower than 2 m. Below 1 m it is a step. And nothing waits on a bridge or on steps. A visitor comes on this side of the edge as long as there is room. People still walk there: the game only waits further on, and somebody may wait below a cliff. "Say hello" works from 45 m, so nobody has to climb down | Hand in hand near an edge. Stand still, then look at the phone | The map does not know every wall: [checklist 9.1](RELEASE_CHECKLIST.md#9-outside) |
| **Private and closed ground** | Built: nothing waits in private gardens, schools, nurseries, hospitals, cemeteries, building sites, farms, industry, military land, on golf courses, shooting grounds and ski slopes, or close to railways. What the map does not call public is left out. Who stands in a garden gets a visitor at the street in front of it. Only when there is no street, path or park within 70 m, somebody comes to where the family already is | Stay outside. A fence is a fence | The map can be old: a new building site is not on it until somebody tells us. Then it is a [quiet place](../../infra/README.md#a-wrong-or-dangerous-place-on-the-map) within a day |
| **Falling, in AR** | Built: AR is a choice, never needed. Each time, right before the camera opens, the [sentences about steps, tables and streets](STORE_FORMS.md#6-words-that-a-store-wants-to-see-inside-the-app) come, said aloud to those who cannot read. It opens only while everybody stands still, says so when feet move, and closes when somebody walks on | Look around first: steps, tables. Then stand still | How soon a real phone notices feet: [T-005](../../tasks/T-005-test-augmented-reality-on-real-phones.md) |
| **Tired legs** | Built: goals fit the age and wait until next time, so nobody has to finish one today. For children 60 minutes a day are the end. The globe of a small child ends after 400 m | The youngest legs decide | - |
| **Walking alone too early** | Built: ages 4 to 9 start with the handshake of two people, until a grown-up allows in the rules that the child may go alone | [Doctors in the USA](../research/05-health-learning-value.md#3-safe-walking) want an adult with most children under ten | - |
| **Empty battery** | Built: below 15 % the globe says once in a walk that the rest is for calling (sentence 7), then a small sign stays beside the metres and the screen may go dark. The door says it before the walk begins. It is a hint and never a ban. Battery saver in the settings. Offline play works | Charged phone. Keep the rest for calling | - |
| **We lose each other** | On purpose **no** "where is my child": the position would have to leave the phone | "Stay there and wait for me" | - |
| **Eclipse** | Built: no walk and no camera while the moon covers the sun, see section 4 | Phone away, special glasses | The list ends with 2030 |
| **Flashing light** | Built: *Calm pictures* in the settings, by itself when the phone asks for less movement. Nothing that repeats does it more than [three times a second](https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold): a test reads every turn in the code | - | Nobody has filmed it yet: [checklist 9.8](RELEASE_CHECKLIST.md#9-outside) |
| **Cannot stop** | Built: end of the day, no streaks, no loss. [Charter](../ENGAGEMENT.md) | Minutes are your decision | - |

### Everybody can play

| Who | How | Open |
|---|---|---|
| Walks little, or not at all | **Gentle mode**, in "Rules": moving on the map counts fully, up to 3 km a day, also from the sofa. Nobody asks why | It is a hint to a person's health: we protect it like one (L3) |
| Uses a wheelchair | Gentle mode, or the live map of a grown-up. The step counter does not see wheels | Own step counter, [roadmap](../ROADMAP.md#5-under-the-hood) |
| Cannot enter a place | Say hello from 45 m. Visitors also come to the player, 12 to 28 m away, or to the nearest path or street within 70 m | - |
| Sees, hears, moves or reads differently | Read aloud, big buttons instead of gestures, large text, never only colour, calm mode, left hand | Test with people who need it, before we claim it |

## 3. People who could bother a child

| Way | Protection | State |
|---|---|---|
| Look for a child in the game | No search, no list, no map of others. A friend needs a code **and the yes of a grown-up on both sides**. Until the grown-ups of whoever asks have agreed, the other family does not even see that somebody asked. A child often holds the phone of its grown-up, so a yes there first asks for the lock of the phone (without one for the answer to a multiplication). Everybody can end it at any time, also the grown-up for the child, and then nothing arrives any more | Built |
| Pretend to be a child, or ask again and again | The question to the grown-up shows no age, because anybody can lie about it. It says: *"Please say yes only if you know this family."* The same person can be asked at most three times a week, and no message tells a child that somebody waits | Built |
| Wait where children play | Every family has other places, made with a secret number. We do not know them either | Built |
| Write to a child | No text. Twelve fixed pictures, only between approved friends | Built |
| Learn a real name | Names come from lists. Names of creatures are free text and **never leave the family**: another family sees a picture without the name, and who moves out leaves its name at home | Built |
| Learn where home is | The code for a second phone contains the place of the globe. It is only shown in the grown-ups' area. Next to it: *"This code knows where your globe is. Only let phones of your family scan it, and take no photo of it."* It covers itself as soon as another page or another app is in front, or the five minutes of the grown-ups are over. While it can be seen, an Android phone refuses screenshots and shows an empty page in its list of open apps. An iPhone lets no app refuse a screenshot: there the sentence next to the code has to do it, and the code covers itself before the phone takes the picture for its list | Built. Seen in the real app on Android 15 (emulator): the screenshot and the card in the list of open apps are black. Nobody has looked at the list of a real iPhone yet |
| Come into the family as a grown-up, with a phone that lies around | A code for another grown-up needs the password of whoever invites. It works once and for ten minutes. Every other grown-up with a confirmed address gets a letter when somebody has joined, with the invented name and the day. Until the new one has confirmed an address nothing about a child can be changed: also a no, the end of a child's friendship, logging out others and more money need it, and the export has only the own part. And whoever was invited reads before confirming that the grown-ups of this family see and change everything about its children | Built |
| A family member who must not know where the child is | The report shows **how far and how long, never where**. One grown-up cannot put the other one out of the family; today only our support can stop an access (*Players → Pause the account*). While somebody is paused and another grown-up is not, this access shows neither the phones nor the last day of the others, the export has only the own part, and no child can be deleted. When anybody of the family is paused for a danger, or when a stranger was in an account and there are two grown-ups, this holds also while the whole family is paused. After a danger only our support decides about the children, also when no other grown-up is left. The codes of the family end with the pause of a grown-up, so nobody comes back as somebody else. When a letter could harm somebody, the reason *No letter: somebody could be in danger* sends none. After every pause, whatever its reason was, the export says the same: neither why, nor on which days we have looked, nor which contacts have ended. Does somebody want to leave, and nobody could decide about the children any more? Then the page of this player goes to the top of the list, with *Wants to leave: look before it is done*. Letters from courts go to the lawyer | Built |
| Push a child into a trade or a purchase | Children trade inside the family only, unless a grown-up allows friends. A grown-up says yes to each trade, also to one with the own mother, and sees both creatures before. Either side can leave at any moment and nobody hears why. The same person can be asked at most twenty times a day, however often it says no. No message says that somebody waits. Purchases are off and never visible to a child | Built |

## 4. The eclipses

Looking at the sun can destroy the eye, and nobody feels it when it happens. Our game makes people hold up a phone and look past it. So it takes a break.

**Built, the simple pause:** while the shadow of the moon touches the Earth, no walk begins, everywhere and for everybody, also from the sofa. A walk that is running ends like every evening, with sentence 9
instead of sentence 6 and without fifteen minutes more. The camera for the real room stays closed, and an open one closes. Everything else goes on, and nothing is lost: metres, friends and the campfire count.
The scanner for QR codes stays, it is used at the kitchen table. The hours are inside the app (`packages/core/src/eclipses.ts`), because phones play without our server, too.

**Simple on purpose.** The exact pause, for this place and to the minute, would have to know where a family is that only counts steps, and a mistake of ours could cost a child its eyes. The
[roadmap](../ROADMAP.md#5-under-the-hood) may bring it one day, on top of this one.

| Day | Where the sun is covered | First and last contact of the half shadow (UTC) | The pause (UTC) |
|---|---|---|---|
| Saturday **6 February 2027** | South America, West Africa ([source](https://www.space.com/stargazing/solar-eclipses/annular-solar-eclipse-2027-everything-you-need-to-know-about-the-ring-of-fire-on-feb-6)) | 12:57:34 to 19:01:38 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2027Feb06Aprime.html), [M](https://moonblink.info/Eclipse/eclipse/2027_02_06)) | 12:45 to 19:15 |
| Monday **2 August 2027** | Total in southern Spain and North Africa. Partial in Europe, Africa, the Middle East and southern Asia. In Spain between about 9:40 and 12:20 local time, on the Canary Islands from 8:30 to 10:45 ([IGN](https://astronomia.ign.es/en/eclipses-de-sol-y-luna/eclipse-total-sol-de-2-de-agosto-2027)) | 7:30:09 to 12:43:08 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2027Aug02Tprime.html), [M](https://moonblink.info/Eclipse/eclipse/2027_08_02)) | 7:30 to 12:45. In mainland Spain 9:30 to 14:45 |
| Wednesday **26 January 2028** | South America. Spain and Portugal from about 16:30 (Portugal 15:30) until sunset ([ESA](https://www.esa.int/media/2026-2028-solar-eclipses-crossing-spain)) | 12:06:39 to 18:08:47 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2028Jan26Aprime.html), [M](https://moonblink.info/Eclipse/eclipse/2028_01_26)) | 12:00 to 18:15 |
| Saturday **22 July 2028** | Total in Australia and New Zealand | 0:27:31 to 5:23:09 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2028Jul22Tprime.html), [M](https://moonblink.info/Eclipse/eclipse/2028_07_22)) | 0:15 to 5:30 |
| Sunday **14 January 2029** | Partial: North America | 15:01:55 to 19:23:04 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2029Jan14Pprime.html), [K](https://astro.kasi.re.kr/kor/post/se2021_2030/70951)) | 15:00 to 19:30 |
| Tuesday **12 June 2029** | Partial: the far north | 2:26:27 to 5:43:29 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2029Jun12Pprime.html), [K](https://astro.kasi.re.kr/kor/post/se2021_2030/70950)) | 2:15 to 5:45 |
| Wednesday **11 July 2029** | Partial: the south of South America | 14:27:43 to 16:44:07 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2029Jul11Pprime.html), [M](https://moonblink.info/Eclipse/eclipse/2029_07_11)) | 14:15 to 16:45 |
| Wednesday **5 December 2029** | Partial: Antarctica and around it | 13:06:39 to 16:58:51 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2029Dec05Pprime.html), [M](https://moonblink.info/Eclipse/eclipse/2029_12_05)) | 13:00 to 17:00 |
| Saturday **1 June 2030** | Ring from North Africa to Japan, partial in Europe and Asia | 3:34:39 to 9:21:16 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2030Jun01Aprime.html), [M](https://moonblink.info/Eclipse/eclipse/2030_06_01)) | 3:30 to 9:30 |
| Monday **25 November 2030** | Total in southern Africa and Australia | 4:16:41 to 9:24:01 ([E](https://eclipsewise.com/solar/SEprime/2001-2100/SE2030Nov25Tprime.html), [M](https://moonblink.info/Eclipse/eclipse/2030_11_25)) | 4:15 to 9:30 |

The seconds are those of E, EclipseWise by Fred Espenak. M (Moonblink) and K (the Korean institute for astronomy, KASI) calculate for themselves and differ by less than twenty seconds. A calculation of our own found the same ten days
and times within 45 seconds. The pause is rounded outwards to a quarter of an hour. **Careful with Wikipedia:** its tables say "UTC", but the times are those of the astronomers (TD), 73 seconds later.

**Nobody has opened these pages yet.** They could only be read through a search engine. A person opens the links and compares the times before the first public test: [checklist, 9.9](RELEASE_CHECKLIST.md#9-outside).

**The list ends with 2030, and an old app does not know a longer one.** Once a year somebody looks at it: [checklist, 9.9](RELEASE_CHECKLIST.md#9-outside). The first day lies before our first public test. If the app starts later,
take this day out of the page for families.

Only glasses with the mark ISO 12312-2 are safe ([American Astronomical Society](https://eclipse.aas.org/eye-safety/iso12312-2)). Sunglasses are not.

## 5. The numbers

| Rule | Number | Where |
|---|---|---|
| Size of the globe | 200 to 2,000 m, usually 800, ages 4 to 6: 400 | `reach`, `defaultSafety` |
| Say hello from | 45 m | `reach.interactM` |
| Creatures hide | Above 13 km/h, average of 20 seconds. Above 25 km/h: 45 seconds more | `movement.hurryKmh`, `packages/globe/src/walk/common.ts` |
| Stand still to play | Below 1.5 km/h | `movement.playBelowKmh`, `calm` in `apps/mobile/src/state/world/store.ts` |
| Outing | 25 minutes (15 to 60), once 15 more | `limits.defaultOutingMinutes`, `outingExtendMinutes` |
| A child's day | 60 minutes | `limits.defaultDailyMinutes` |
| Quiet hours | 20:00 to 07:00 for children, none for grown-ups | `limits.quietFrom`, `quietTo` |
| Distance to water | 5 m | `WATER_CLEAR_M` in `packages/globe/src/map/ground.ts` |
| It gets dark soon | 20 minutes before sunset | `limits.duskMinutes` |
| The battery is for calling | Below 15 %, until it is charged or back at 20 % | `limits.batterySleepy`, `batteryRested` |
| The moon covers the sun | Ten days until 2030, in UTC | `ECLIPSES` in `packages/core/src/eclipses.ts` |
| The way home after a walk | 15 minutes, added at the door | `limits.wayHomeMinutes` |
| Distance to big roads | 10 m, public places 15 m | `packages/globe/src/map/places.ts`, `apps/server/src/atlas/osm/spots.ts` |
| Which ground is closed | List | `isClosedGround` in `apps/server/src/atlas/osm/rules.ts` |

A smaller number for safety is a small change. **A larger one needs the yes of the responsible person.**

## 6. The sentences of the game

Short, calm, never a threat. They stand in `packages/i18n` under the name in the last column, and `tools/test/safety-words.test.ts` compares both languages word by word: **whoever changes one changes both.**

| # | When | English | Spanish | In the game |
|---|---|---|---|---|
| 1 | At the end of the welcome, with three pictures | Eyes up. Hand in hand at the street. Stand still to play. | La vista arriba. En la calle, de la mano. Para jugar, nos paramos. | `onboarding.door.eyes`, `onboarding.door.hands`, `onboarding.door.still` |
| 2 | The first 30 m of the very first walk | The map is a picture, not a guide. Take any safe path: friends turn up everywhere. | El mapa es un dibujo, no una guía. Elige un camino seguro: hay amigos por todas partes. | `home.tip` |
| 3 | Somebody is close and we still walk. We walk on in a meeting, or with the camera open | First we stand still. Then we play. | Primero nos paramos. Luego jugamos. | `home.near.standStill`, `ar.stand` |
| 4 | Too fast, on the globe and with the camera | We wait until you walk again. Never play while riding or driving. | Esperamos hasta que vuelvas a caminar. Nunca juegues al volante ni en bicicleta. | `home.trouble.tooFast`, `ar.fast` |
| 5 | At the handshake, about once a week | How is the weather? Too hot, icy or stormy: today we play at home. | ¿Cómo está el tiempo? Con mucho calor, hielo o tormenta, hoy jugamos en casa. | `outing.handshake.weather` |
| 6 | The minutes of the walk are used up | Time to walk home. The light comes with us. | Hora de volver a casa. La luz viene con nosotros. | `home.sunset.home` |
| 7 | Battery below 15 %: once in a walk, and at the handshake | The battery is getting sleepy. Let us keep the rest for calling. | La batería tiene sueño. Guardamos lo que queda para llamar. | `home.trouble.battery` |
| 8 | Edge of the globe | Here our globe ends. Shall we turn round? | Aquí termina nuestro globo. ¿Damos la vuelta? | `home.trouble.outside` |
| 9 | Eclipse day | Today the moon covers the sun. Put me away, and look up only with eclipse glasses. | Hoy la Luna tapa el Sol. Guárdame, y mira arriba solo con gafas de eclipse. | `common.error.eclipse` |
| 10 | At the handshake, when the sun goes down before everybody is home | The sun goes down soon. A short round today? | El sol se pone pronto. ¿Hoy solo una vuelta corta? | `outing.handshake.evening.soon` |
| 11 | At the handshake, after sunset and before it gets light in the morning | The sun is asleep. Only where the street is bright, and with something that shines. | El sol duerme. Solo por calles con luz, y con algo que brille. | `outing.handshake.evening.dark` |
| 12 | On the way, once, 20 minutes before sunset | Soon it gets dark. Shall we walk home? | Pronto será de noche. ¿Volvemos a casa? | `home.trouble.dusk` |
| 13 | Five minutes before the minutes of the walk are used up, as a small note | The sun is getting low. Time for the way home. | El sol está bajando. Hora de volver a casa. | `shell.note.dusk` |

At the handshake there is room for one of them: first 10 or 11, then 7, then 5. Sentence 9 is said wherever a walk would begin (globe, handshake), instead of sentence 6 when it catches a family on the way, and when somebody wants to open
the camera. The sentences before the camera opens are in [STORE_FORMS.md](STORE_FORMS.md#6-words-that-a-store-wants-to-see-inside-the-app).

## 7. When something happens

### Who can reach us

| Who | Where | Read |
|---|---|---|
| Families, neighbours, teachers, police | `{{SAFETY_EMAIL}}` | **Every day**, also at weekends. On holiday the deputy reads it |
| Families, about their data | `{{PRIVACY_EMAIL}}` | Every working day |
| Everybody, about everything else | `{{SUPPORT_EMAIL}}` | Every working day |
| People who find a security hole | [Security policy](../../SECURITY.md), private report | Every working day |
| Our own server | [Alarm every five minutes](../DEPLOYMENT.md#63-the-first-start) | At once |

### Four classes

| Class | Examples | A person answers | We act |
|---|---|---|---|
| **S1 Child in danger** | A child was hurt or approached because of the game. Somebody else sees data of a child. An account was taken over | **Within 4 hours in the daytime, at the latest the same day** | At once. Contact stopped, function switched off, lawyer called the same day |
| **S2 Hole** | A security hole without known harm. Wrong payments. Creatures in a place that is dangerous for everybody (lake, motorway) | Within 24 hours | Function off within 24 hours, repaired within 7 days. A plan for the finder within 10 days |
| **S3 Not right** | One unsafe or wrong place. A text or a figure that frightens or hurts | Within 2 working days | A place on the map: out of the game [within a day](../../infra/README.md#a-wrong-or-dangerous-place-on-the-map) after we have read about it. Everything else within 7 days |
| **S4 Question** | Data, deletion, refund, complaint | Within 3 working days | Privacy: within one month. Refund: 3 working days |

**When in doubt, take the higher class.** The texts for families promise the times in this table. Whoever changes one changes both.

### The first hour of S1

1. **Is somebody in danger now?** Answer: call the emergency number (112, 999, 911). Then everything else.
2. Write down the time, who told us, and what. **No name of a child, no address, no photo.**
3. Stop it: [emergency switches](../DEPLOYMENT.md#8-emergency-switches), *Players → Pause the account*. Has a stranger got into the account? Choose *Somebody else got into the account* (`takenOver`): it ends all sessions and all codes, forgets the password and logs out the phones of the children as well, so only the mailbox opens the door again. Look first who has joined the family since then: a grown-up whom the family does not know has an own mailbox. Pause that one alone, then the whole family. Was the account paused already? *Change the reason* does the same. Is it somebody from another family? The page of the child has a tab *Friends*: who it is, since when, and which grown-ups have said yes, for 90 days also when the contact has ended, and who has ended it. Open that page and choose *Pause this whole family*: whoever has a second profile could go on with it otherwise. Could the letter about it harm somebody? Then *No letter*.
4. **Delete nothing.** Keep logs and backups, otherwise nobody can find out what happened.
5. Call the deputy and the lawyer. Ask: whom do we have to tell, and by when?
6. Do not investigate people yourself. Suspicion of a crime against a child belongs to the police.
7. Write to the family: what happened, what we did, what they can do, who to call. Plain words, no excuses.

### A parent wants to delete

| They write | You do |
|---|---|
| An answer to our letter _You said yes for ..._ | The answer still holds our letter. Open its link, choose _Take back my yes and delete_, then _Delete the profile_. Nobody knows this link who has not got the letter |
| The same without the link, or after its 30 days | On the server: `game second-letter ADDRESS` ([how](../../infra/README.md)), with the address of the account. Within ten minutes our letter comes once more, one for each child, and the parent decides there |
| "Delete my account" | Open `/link/leave` on our website and type the address of the account. The parent gets a link and decides there |
| "I never agreed to this", or "What did I agree to, and when?" | On the server: `game consent-proof ADDRESS` ([how](../../infra/README.md)), with the address that this letter comes from. It says which text, from when and until when, and never a name or how many children there are in the family. See the next table. **Answer only to this address**, and put nothing of it into a ticket or a chat |

| The command says | You answer |
|---|---|
| *stands until today* | Send the text (`/consent/DATE`) and the day. Then `game second-letter ADDRESS`: in our letter the parent can take the yes back at once, for each child |
| *ended on ...* | Which text, and the two days. The profile and the game are gone, nothing about the child is left; we keep only this line, for three years |
| *said by another grown-up of the family, who had left* | The same, and that it was somebody else of the family who had said yes. Not who |
| *Nothing is known* | Exactly that: with this address nobody has ever said yes, or it was never confirmed, or it is more than three years ago. Ask whether it could have been another address |

**Never delete because of the sender alone.** Anybody can write any address above a letter, so each of these ways leads through the mailbox of the account. Then answer in one sentence what happens now, within the 3 working days of class S4.

### Clocks that start when we know

| What | To whom | How long | Source |
|---|---|---|---|
| Data of people in the EU in the wrong hands | Data protection authority | **72 hours** | [Art. 33 GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| The same, with a high risk for them | The families | Without delay | Art. 34 GDPR |
| The same in the United Kingdom | [ICO](https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/) | 72 hours | UK GDPR |
| The same in Brazil | ANPD and the families | [3 working days](https://www.mattosfilho.com.br/unico/regulamento-incidente-seguranca/) | Resolution of the ANPD |
| A hole that somebody already uses, or a severe incident in our product | [ENISA platform](https://www.enisa.europa.eu/topics/product-security-and-certification/single-reporting-platform-srp) | **24 hours** first warning, 72 hours report, final report later | [Cyber Resilience Act](https://digital-strategy.ec.europa.eu/en/policies/cra-reporting), since 11 September 2026. Does it apply to us? L13 |
| USA | States have their own rules | Lawyer | L8 |

### What we can switch off

| What | How fast it works |
|---|---|
| A creature, a festival, a product, trades, gifts, new friends, new accounts, one player, everything on the server | [A minute](../DEPLOYMENT.md#8-emergency-switches). Phones that are online take it over |
| A place on the map, for everybody | **A day**, also on phones that have the map already: [`game quiet add`](../../infra/README.md#a-wrong-or-dangerous-place-on-the-map). Phones ask once a day, when the app is opened and no walk is running. Without network they keep the old map |
| A place on the map, on one phone | At once: _How shall we walk?_ → _Is a place here not safe?_ A grown-up says it by whoever waits there. It stays on this phone, so we also need [a letter](en/before-the-first-walk.md) |
| Something in the app itself | New version in the stores: 1 to 3 days |

### The record

One line per incident of S1 to S3, in a file that is **not in git**, only for the responsible people. Kept for 3 years (proposal, L17). Brazil wants
[5 years](https://www.machadomeyer.com.br/inteligencia-juridica/direito-digital-e-protecao-de-dados/anpd-publica-regulamento-de-comunicacao-de-incidente-de-seguranca).

| No. | When did we know | Who told us (family, neighbour ...) | What happened | Class | What we did, when | Whom we told | What we changed |
|---|---|---|---|---|---|---|---|

## 8. How we find out whether it works

| When | What |
|---|---|
| Before launch | Walk with eight families ([T-004](../../tasks/T-004-walk-with-eight-families-for-two-weeks.md)). An observer notes every look at the phone near a road. Any near miss stops the launch |
| Before launch | **Fire drill:** a colleague writes an invented S1 letter on a Saturday. Was it answered on the same day? |
| Every quarter | Read the record. Two of the same kind? Then the game changes, not the text |
| Every year | Read this page with somebody who works with children, for example a school nurse or a road safety officer |

**Not proven yet:** that our rules prevent accidents. The numbers come from [research 05](../research/05-health-learning-value.md) and from our own judgement.
