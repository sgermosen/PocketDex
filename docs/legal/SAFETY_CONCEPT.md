# Safety concept

What can go wrong when families walk with our game, what we do about it, and who answers when it happens. Written on 24 December 2026.

> **The game cannot see the street.** It makes danger less likely. A grown-up looks after the child. We say this openly, in the app and in the
> [page for families](en/before-the-first-walk.md) ([Spanish](es/before-the-first-walk.md)): one page, to be read together before the first walk.

| | |
|---|---|
| **Responsible** | {{OPERATOR_NAME}}, and a deputy. Both names are in the vault, not in this file |
| **Read again** | Before every release, every spring, and after every incident of class S1 |
| **Words in the tables** | **Built** = in the code, with a test. **Designed** = in the [UX blueprint](../UX_BLUEPRINT.md), there is no screen yet. **G** = gap in [COMPLIANCE.md](../COMPLIANCE.md#8-what-is-missing) |

## 1. Seven basic decisions

1. **Nobody can find out where a child is.** No position on our server, no map of other players, no common places ([ADR 003](../adr/003-position-stays-on-the-phone.md)).
2. **Nothing waits at a dangerous place**, as far as the map knows.
3. **Walking and playing are two things.** In the pocket the steps count. To play, we stand still.
4. **Every outing ends by itself**, after 25 minutes. For children there are also 60 minutes a day and quiet hours at night.
5. **Turning round costs nothing.** No countdown, no loss, and somebody waits on this side of the street, too.
6. **Everybody can play everything:** slowly, on wheels, or from the sofa.
7. **When the map is wrong, we take the place out of the game within a day**, and a grown-up does it at once on the own phone. The map itself is repaired within days.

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
| **Water** | Built: nothing waits in water, at a ford, on stepping stones, or within 5 m of a river, canal, ditch, pond or the sea. Better nobody in this place than somebody closer | Grown-up within reach of an arm. We do not play at the edge | The map can be wrong: [checklist 9.1](RELEASE_CHECKLIST.md#9-outside) |
| **Private and closed ground** | Built: nothing waits in private gardens, schools, nurseries, hospitals, cemeteries, building sites, farms, industry, military land, or close to railways. What the map does not call public is left out. Who stands in a garden gets a visitor at the street in front of it. Only when there is no street, path or park within 70 m, somebody comes to where the family already is | Stay outside. A fence is a fence | The map can be old: a new building site is not on it until somebody tells us. Then it is a [quiet place](../../infra/README.md#a-wrong-or-dangerous-place-on-the-map) within a day |
| **Falling, in AR** | Designed: AR is a choice, never needed | Look around first: steps, tables. Then stand still | **G10:** two sentences each time AR opens |
| **Tired legs** | Built: goals fit the age and wait until next time, so nobody has to finish one today. For children 60 minutes a day are the end. The globe of a small child ends after 400 m | The youngest legs decide | - |
| **Walking alone too early** | Built: ages 4 to 9 start with the handshake of two people | [Doctors in the USA](../research/05-health-learning-value.md#3-safe-walking) want an adult with most children under ten | **G25:** also switch the handshake on by default for 7 to 9 |
| **Empty battery** | Designed: battery saver. Offline play works | Charged phone. Keep the rest for calling | Say it at 15 %: sentence 7 below |
| **We lose each other** | On purpose **no** "where is my child": the position would have to leave the phone | "Stay there and wait for me" | - |
| **Eclipse** | See section 4 | Phone away, special glasses | **G12** |
| **Flashing light** | Designed: calm mode. Never more than [three flashes a second](https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold) | - | Test: [checklist 9.8](RELEASE_CHECKLIST.md#9-outside) |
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
| Look for a child in the game | No search, no list, no map of others. A friend needs a code **and the yes of a grown-up on both sides**. Until the grown-ups of whoever asks have agreed, the other family does not even see that somebody asked. Everybody can end it at any time, also the grown-up for the child, and then nothing arrives any more | Built |
| Pretend to be a child, or ask again and again | The question to the grown-up shows no age, because anybody can lie about it. It says: *"Please say yes only if you know this family."* The same person can be asked at most three times a week, and no message tells a child that somebody waits | Built |
| Wait where children play | Every family has other places, made with a secret number. We do not know them either | Built |
| Write to a child | No text. Twelve fixed pictures, only between approved friends | Built |
| Learn a real name | Names come from lists. Names of creatures are free text and **never leave the family**: another family sees a picture without the name, and who moves out leaves its name at home | Built |
| Learn where home is | The code for a second phone contains the place of the globe. It is only shown in the grown-ups' area. Next to it: *"This code knows where your globe is. Only let phones of your family scan it, and take no photo of it."* It covers itself as soon as another page or another app is in front | Built |
| A family member who must not know where the child is | The report shows **how far and how long, never where**. One grown-up cannot put the other one out of the family; today only our support can stop an access (*Players → Suspend*). Letters from courts go to the lawyer | Built |
| Push a child into a trade or a purchase | Children trade inside the family only, unless a grown-up allows friends. A grown-up says yes to each trade, also to one with the own mother, and sees both creatures before. Either side can leave at any moment and nobody hears why. No message says that somebody waits. Purchases are off and never visible to a child | Built |

## 4. The eclipses

Looking at the sun can destroy the eye, and nobody feels it when it happens. Our game makes people hold up a phone and look past it. So it takes a break.

| Day | Where | What we do |
|---|---|---|
| Saturday **6 February 2027** | South America, West Africa ([source](https://www.space.com/stargazing/solar-eclipses/annular-solar-eclipse-2027-everything-you-need-to-know-about-the-ring-of-fire-on-feb-6)) | Before our first public test. If the app starts later, take this day out of the page for families |
| Monday **2 August 2027** | Total in southern Spain and North Africa. Partial in Europe, Africa, the Middle East and southern Asia. In Spain between about 9:40 and 12:20, on the Canary Islands from 8:30 to 10:45 ([IGN](https://astronomia.ign.es/en/eclipses-de-sol-y-luna/eclipse-total-sol-de-2-de-agosto-2027)) | **Eclipse pause** ([roadmap](../ROADMAP.md#5-under-the-hood), G12): the globe sleeps while the sun is covered at this place, computed on the phone |
| Wednesday **26 January 2028** | Spain and Portugal, from about 16:30 (Portugal 15:30) until sunset ([ESA](https://www.esa.int/media/2026-2028-solar-eclipses-crossing-spain)) | Same |

The hours are our own calculation; for the south of Spain it agrees with IGN to the minute. **If the exact pause is not finished by 1 July 2027,** the release of July gets the
simple one: no outing and no camera on 2 August from 7:30 to 12:45 UTC, everywhere (in
mainland Spain from 9:30 to 14:45). That is the whole time in which the shadow touches the Earth. It has to be inside the app, because phones also play without our server.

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
| The way home after a walk | 15 minutes, added at the door | `limits.wayHomeMinutes` |
| Distance to big roads | 10 m, public places 15 m | `packages/globe/src/map/places.ts`, `apps/server/src/atlas/osm/spots.ts` |
| Which ground is closed | List | `isClosedGround` in `apps/server/src/atlas/osm/rules.ts` |

A smaller number for safety is a small change. **A larger one needs the yes of the responsible person.**

## 6. Sentences for the app

Ready for `packages/i18n`. Short, calm, never a threat.

| # | Moment | English | Spanish |
|---|---|---|---|
| 1 | Before the first walk, with three pictures | Eyes up. Hand in hand at the street. Stand still to play. | La vista arriba. En la calle, de la mano. Para jugar, nos paramos. |
| 2 | Map, first time | The map is a picture, not a guide. Take any safe path: friends turn up everywhere. | El mapa es un dibujo, no una guía. Elige un camino seguro: hay amigos por todas partes. |
| 3 | "Say hello" while moving, and walking on in an encounter | First we stand still. Then we play. | Primero nos paramos. Luego jugamos. |
| 4 | Too fast | We wait until you walk again. Never play while riding or driving. | Esperamos hasta que vuelvas a caminar. Nunca juegues al conducir ni en bicicleta. |
| 5 | At the handshake, about once a week | How is the weather? Too hot, icy or stormy: today we play at home. | ¿Qué tiempo hace? Con mucho calor, hielo o tormenta, hoy jugamos en casa. |
| 6 | Five minutes before the end | Time to walk home. The light comes with us. | Hora de volver a casa. La luz viene con nosotros. |
| 7 | Battery below 15 % | The battery is getting sleepy. Let us keep the rest for calling. | La batería tiene sueño. Guardamos lo que queda para llamar. |
| 8 | Edge of the globe | Here our globe ends. Shall we turn round? | Aquí termina nuestro globo. ¿Damos la vuelta? |
| 9 | Eclipse day | Today the moon covers the sun. Put me away, and look up only with eclipse glasses. | Hoy la Luna tapa el Sol. Guárdame, y mira arriba solo con gafas de eclipse. |
| 10 | At the handshake, when the sun goes down before everybody is home | The sun goes down soon. A short round today? | El sol se pone pronto. ¿Hoy solo una vuelta corta? |
| 11 | At the handshake, after sunset and before it gets light in the morning | The sun is asleep. Only where the street is bright, and with something that shines. | El sol duerme. Solo por calles con luz, y con algo que brille. |
| 12 | On the way, once, 20 minutes before sunset | Soon it gets dark. Shall we walk home? | Pronto será de noche. ¿Volvemos a casa? |

Sentences 4 and 6 are from the UX blueprint. The sentence for AR is in [STORE_FORMS.md](STORE_FORMS.md#6-words-that-a-store-wants-to-see-inside-the-app).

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
| **S3 Not right** | One unsafe or wrong place. A text or a figure that frightens or hurts | Within 2 working days | Within 7 days |
| **S4 Question** | Data, deletion, refund, complaint | Within 3 working days | Privacy: within one month. Refund: 3 working days |

**When in doubt, take the higher class.** The texts for families promise the times in this table. Whoever changes one changes both.

### The first hour of S1

1. **Is somebody in danger now?** Answer: call the emergency number (112, 999, 911). Then everything else.
2. Write down the time, who told us, and what. **No name of a child, no address, no photo.**
3. Stop it: [emergency switches](../DEPLOYMENT.md#8-emergency-switches), *Players → Suspend*, all sessions of the account.
4. **Delete nothing.** Keep logs and backups, otherwise nobody can find out what happened.
5. Call the deputy and the lawyer. Ask: whom do we have to tell, and by when?
6. Do not investigate people yourself. Suspicion of a crime against a child belongs to the police.
7. Write to the family: what happened, what we did, what they can do, who to call. Plain words, no excuses.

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
