# Game design

The rules of the game. All numbers live in [`packages/core/src/balance.ts`](../packages/core/src/balance.ts); this file
explains *why* and *how they connect*. If the two disagree, the code wins and this file is a bug.

## 1. Pillars

1. **Walk to wonder.** The best things are found on foot. Metres are the engine of everything.
2. **You help, you never hunt.** Notice the feeling, give what it needs, tie a ribbon.
3. **Better with someone you love.** One phone is enough. Doing it together is always nicer, never required.
4. **It tells you when to go home.** Every outing has a sunset and a campfire. Rest costs nothing.
5. **Honest to parents.** No paid luck, no countdown, no guilt, no ads, no strangers, no location leaves the phone.

## 2. The loops

| Loop | Length | What happens |
|---|---|---|
| Encounter | 60-90 s | meet → feel → soothe → ribbon → true colours → talk |
| Outing | 25 min | handshake → walk → 3-8 encounters, wells, a stage → sunset → campfire |
| Outing | 25 minutes | three small quests that wait until they are done, walking goals in endless rounds, creatures in the garden |
| Week | 2-3 outings | one family quest, a new page spread, a guardian getting closer |
| Globe | 3-4 weeks | 12 stages, 40 Brumigos, one guardian, one legendary |
| Year | 12 festivals | 48 festival Brumigos, each back every year |

## 3. The globe: an open world of at most 2 km

- A grown-up places a **globe** once: a centre (usually home) and a radius from 200 m to **2000 m, never more**. The dome is
  visible at the edge. The map does not follow the player around the planet: it is *this* neighbourhood.
- The eight **realms** are eight different worlds laid over the same streets. One is active at a time. Finishing one unlocks the
  next. More realms can be added as data, without code (`docs/guides/ADD_A_GLOBE.md`).
- **Region flavour:** every 5 km cell of the planet favours three species of each realm (`spawn.regionStars`), so families in
  different towns have different neighbours, and a reason to trade.
- **Rings:** 0 porch, 1 meadow, 2 edge. The farther from the centre, the rarer the Brumigos.
- **Slots:** the globe is divided into map cells about 70 m apart. Every half hour some cells hold a creature. Family members see
  the same ones; strangers never do, so nobody can predict where a child will walk.
- Creatures and wells stand on walkable public ground from OpenStreetMap: paths, parks and squares; never on a road, in water
  or inside a building.

### Three ways to move

| Mode | For whom | How | Counts |
|---|---|---|---|
| `steps` | **Default for every child** | Pedometer + compass, no location permission | 100 % |
| `gps` | Verified adult profile, opt-in | Position computed on the phone, never sent | 100 % |
| `stroll` | Rain, illness, indoors | Tap where to go on the map | half Light; not for goals, pots or stages; 6 creatures a day |

With the **gentle** setting (for children who cannot walk much) `stroll` counts fully up to 3 km a day. No questions asked.

## 4. Outing

1. **Handshake.** Two thumbs on the screen, one big, one small. Together: +6 Light. Under ten years this starts every outing, until a grown-up allows the child to go alone.
2. **Daylight.** 25 active minutes by default (parents: 15-60). The sky of the globe moves with it. Five minutes before the end the
   sky turns orange and Wick says it is time to walk home. A grown-up can add 15 minutes once.
3. **Sunset.** Creatures go to sleep. A running encounter can always be finished. Walking home still counts.
4. **Campfire.** Recap with pictures, one question to talk about, a small thank-you, and a big **Home** button.
5. The **Family Trail** adds one stone for every outing. It never goes backwards and says nothing about days without one.

For children, outdoor play sleeps during quiet hours (20:00-07:00 by default; grown-ups start without them) and after the daily minutes (60 by default).

## 5. Encounter: clearing the Mist

Inspired by the *feeling* of gentle "make it well again" stories. Our own mechanic, chosen to be easy at four, interesting at ten
and far away from throw-a-ball games (see [`research/01`](research/01-references-and-ip.md), section 4).

| Step | Child does | Grown-up can | Rules |
|---|---|---|---|
| **Meet** | Stands still, sees it in 3D or in the real room (AR) | Hold the phone | Costs 1-3 Light by rarity |
| **1 Feel** | "How does it feel?" picks one of 3 faces | Ask "how can you tell?" | Right first time: 20 Mist less. Wrong: a hint, no penalty |
| **2 Soothe** | Picks one of 3 charms: what does it *need*? Then a 15-25 s mini game that fits its feeling | Read the hint, offer a treat | See formula |
| **3 Ribbon** | Draws one shape on the glass | **Duet:** each draws one half | Never fails. If it is too wobbly it is drawn again |
| **4 True colours** | Watches the burst, meets the creature, learns its moment | Answer the question together | Album page, rewards |

**Formula per soothe round**

```
charm = (40 + 0.6 x keeper level + 4 x mastery level) x (2 soft spot | 1 | 0.5 grumble) + 10 if the buddy's element is a soft spot
game  = 50 x max(0.2, mini-game score)
treat = 15, or 45 for its favourite treat
```

Mist to clear: 100 / 130 / 170 / 220 / 300 by rarity, times 0.7 (little), 1 (classic) or 1.1 (explorer). There is no luck. With the
soft spot and an average game a common one needs one round, a legendary three.

**It never runs away for good.** After 4, 4, 3, 3 or 4 rounds the creature wanders off and leaves a **trail**: walk 150 m and it is
back, with all the Mist you already cleared still gone.

**Eight feelings, eight mini games**

| Mood | Mini game | Skill |
|---|---|---|
| grumpy | *Big Breaths*: hold while the circle grows, let go while it shrinks | calm breathing |
| gloomy | *Warm Heart*: rub the little heart until it glows | patience |
| shy | *Statue*: keep the finger still while it peeks out | gentleness |
| scared | *Night Lights*: light the lanterns in the order they appear | memory |
| silly | *Tickle Bubbles*: pop the giggle bubbles, not the sneezy ones | reaction |
| jumpy | *Tippy Tap*: tap when the ring meets the feet | rhythm |
| curious | *Copycat*: repeat its little dance | attention |
| sleepy | *Lullaby*: rock it left and right with slow swipes | slowness |

Every game also has a **big-button version** (accessibility and the youngest) and finishes by itself with a score of at least 0.2.

**Rewards** depend on rarity, new pages and what the child *understood* (feeling, soft spot), never on accuracy or speed.

## 6. Elements, weakness, mastery

Twelve elements. Each has **two soft spots** and **one grumble**, all explained with a home-made reason: *"Hot cocoa needs a
marshmallow."* Every element needs exactly two others, is needed by two and grumbles at one, so there is no best element.
Using a charm trains it (mastery 0-5). The chart is in [`chart.ts`](../packages/core/src/chart.ts).

## 7. Friendship and Glow-Up (evolution)

- **Hearts 0-5** from treats (3 useful ones a day), walking as buddy, talking, Cheer-Offs. They never go down.
- **Levels 1-30** with thread and buttons.
- **Glow-Up** when it has enough hearts and thread, and sometimes one more thing that is always shown: an item, daytime or night,
  1 km walked together, or doing it *with* someone. 56 families have two Glow-Ups, 60 have one, and 72 Brumigos have none,
  because they are already exactly right.
- **Prismatic** colours: about 1 in 60. Only pretty, never stronger.
- **Buddy** walks next to you and helps with its element.
- **Letting one go** ("send home to the garden of memories") gives thread. The album page stays for ever.

## 8. Garden, dream pots, wells, wind chime

- **Garden:** your Brumigos live in a 3D garden; tap, feed, photograph, show in AR.
- **Dream pots:** plant a dream seed, walk 0.8-4 km, it opens. The species is decided and **shown** when it comes from a shop; mystery
  seeds are only found, never sold, and list what they may contain.
- **Wells:** touch to receive treats, buttons, sometimes a seed. Six hours of rest per well. While walking, a walk-by well appears
  every 450 m, so places without parks work too.
- **Walk-by creatures:** one every 150 m, anywhere.
- **Wind chime:** calls one more every 75-100 m for 30 minutes. Only works while moving.

## 9. Stages: the path of each globe

12 stages on a visible path, about three weeks of outings. Kinds: walk, clear, well, care, album, together, Cheer-Off, guardian. Each
has goals (first star) and up to two bonus goals (second and third star). Difficulty breathes like a good puzzle saga: easy, easy,
a bit harder, **easy again**. Target: 85 % of stages feel done at the first serious try. Clearing the guardian stage ends in a calm
encounter with the guardian and unlocks the next globe.

**The lantern gate.** The next stage opens when its walking goal is done. Rainy week? A *Cloud Ride* opens it from home (section 13).

## 10. Cheer-Offs

A turn-based contest where both teams cheer until the other side is so moved that it sits down to rest. No one is hurt.

- Team of 3. Each turn: **Cheer** (tap when the ring closes: 1x-1.5x), **Special** (after three cheers: 2.3x plus its trick), **Swap** or
  **Snack** (twice).
- The other side answers: tap in time to **hug the wind** and take up to 65 % less.
- Soft spots double, grumbles halve. Bringing the right friends matters more than level.
- Losing costs nothing. Wick suggests a friend whose element would help.
- **Family Cheer-Off:** up to four phones, each with its own lane, against one guardian. Joined with an invite code. Starts when the
  host says so.

## 11. Together

| Feature | How | Safety |
|---|---|---|
| Handshake, duet ribbon, talk prompts | On one phone | - |
| Family quest | Everybody's metres and creatures add up, one per week | No ranking between members |
| Family Cheer-Off | Invite code | Only friends and family |
| Gifts | One a day per friend: a treat and a picture message | No free text anywhere |
| **Trades** | Both show, both confirm, a grown-up approves | Only friends approved by a grown-up. Starters, guest and shop creatures cannot be traded |
| Friends | Friend code, both grown-ups approve | Nicknames are generated from word lists |

## 12. Quests

**Quests wait for the family, not the other way round.** Three are always there (walk, clear, care) plus one for *two*. Each one stays until it is done;
fresh ones appear when the next walk begins, never at midnight. One that does not fit can be swapped, three times a day. Every third finished quest sews a
button on the **button card**: 40 buttons and 40 thread.

**The family quest** has one goal for everybody: all metres or all helped creatures add up, however long it takes. The next one comes in the week after the
old one was finished. **Walking goals** are three rings that fill again and again; what was walked today still counts tomorrow.

Festivals bring five quests of their own, and the same festival returns every year. Skipping a day, a week or a whole festival has no effect at all.

## 13. Economy

| Currency | Earned by | Used for | For money? |
|---|---|---|---|
| **Light** | Walking (100 m = 1), handshake. Never for a new day | Encounters | see *Cloud Ride* |
| **Buttons** | Encounters, quests, goals, talking, campfire | Supplies, seeds, most outfits, level-ups | **Never** |
| **Thread** | Encounters, letting creatures go | Levels, Glow-Ups | **Never** |

**The family store** (real money) is only in the parent area, off until a grown-up switches it on, with a real price on every item, a
monthly cap (10, at most 30) and no random content.

| Offer | Price | Why it is fair |
|---|---|---|
| Four special looks (two outfits, a lantern, a backpack) | 1.99-2.99 | Only looks. All other clothes cost buttons or are found |
| Keeper Pass, 30 days, **does not renew by itself** | 4.99 | Ten more Light fit into the lantern, golden album pages, a golden lantern to keep. The Light still comes from walking |
| **Rainy-Day Cloud Rides** | 1.99 | The "walk **or** pay" option: brings outer-ring creatures home and opens a walking gate. At most 2 a day, adds no metres to goals or Family Trail. One ride a week is free |
| Supporter pack | 9.99 | Thanks for keeping the project open source |

`Cloud Rides` follow the live flag `sellShortcuts`. It can be switched off in the admin console without a release, for example per law
changes on "pay to progress" for minors (EU Digital Fairness Act proposal). Reasons in [`ENGAGEMENT.md`](ENGAGEMENT.md).

## 14. Accounts

- **Guest:** everything offline on one phone. Progress can be moved into a family account once.
- **Family account:** created by a grown-up. Children join with a pairing code, without email. Settings per child: minutes, radius, quiet
  hours, modes, trading, purchases, gentle.

## 15. First five minutes

1. Picture-only: a lantern in the dark. "Blow!" (or tap): Wick wakes up. 2. Choose language, age band, look. 3. Nana Mira hands over the
globe; choose one of three first friends (cozy, play, dream). 4. One guided encounter at home, soft spot highlighted. 5. "Shall we take a
walk?" → handshake → first 100 m with one creature at 60 m. The parent part (safety, account) comes *after* the first smile and can be
skipped.

## 16. Balance targets (checked by `npm run simulate`)

| Measure | Target |
|---|---|
| Creatures per 25-minute outing of 1.2 km | 5-8 |
| New album pages in week 1 | 14-20 |
| Days for globe 1, three outings a week | 18-26 |
| First Glow-Up | outing 2 or 3 |
| Buttons left after a typical week | 10-25 % of income |
| Free player finishes everything that is not a costume | yes |
| Advantage of a paying player after 30 days | at most 10 % more encounters, 0 % stronger |
