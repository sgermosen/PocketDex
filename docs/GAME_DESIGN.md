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
| Between outings | as you like | three small quests that wait until they are done, walking goals in endless rounds, creatures in the garden |
| Week | 2-3 outings | one family quest, a new page spread, a guardian getting closer |
| Globe | about 4 weeks | 12 stages, 40 Brumigos, one guardian, one legendary |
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
| `stroll` | Rain, illness, indoors | Tap where to go on the map | half Light, up to 600 m a day; not for goals, pots or stages |

**Six new faces a day without walking.** Whoever is met with the joystick counts, and so do the visitors that a Cloud Ride or a Memory
Lantern brings to the door. Trails and the gifts of a stage are always welcome on top.

With the **gentle** setting (for children who cannot walk much) `stroll` counts fully up to 3 km a day and there is no limit of six. No
questions asked.

## 4. Outing

1. **Handshake.** Two thumbs on the screen, one big, one small. Together: +6 Light. Under ten years this starts every outing, until a grown-up allows the child to go alone.
2. **Daylight.** 25 active minutes by default (parents: 15-60). The sky of the globe moves with it. Five minutes before the end the
   sky turns orange, and a small note says that the sun is getting low.
3. **Sunset.** Wick says it is time to walk home, and the campfire is the big button. A grown-up can add 15 minutes once; in the quiet hours and
   after the daily minutes nobody is asked for them. Creatures go to sleep. A running encounter can always be finished. Walking home still counts.
4. **Campfire.** Recap with pictures, one question to talk about, the newest piece of the story if nobody has heard it yet, a small thank-you, and
   a big **Home** button. An outing that was forgotten ends by itself after three hours, campfire included.
5. The **Family Trail** adds one stone for every outing. It never goes backwards and says nothing about days without one.

For children, outdoor play sleeps during quiet hours (20:00-07:00 by default; grown-ups start without them) and after the daily minutes (60 by default).

## 5. Encounter: clearing the Mist

Inspired by the *feeling* of gentle "make it well again" stories. Our own mechanic, chosen to be easy at four, interesting at ten
and far away from throw-a-ball games (see [`research/01`](research/01-references-and-ip.md), section 4).

| Step | Child does | Grown-up can | Rules |
|---|---|---|---|
| **Meet** | Stands still, sees it in 3D or in the real room (AR) | Hold the phone | Costs 1-3 Light by rarity |
| **1 Feel** | "How does it feel?" picks one of 3 faces | Ask "how can you tell?" | Right first time: 20 Mist less. Wrong: a hint, no penalty |
| **2 Soothe** | Picks one of 3 charms (explorers one of 5): what does it *need*? Then a 14-20 s mini game that fits its feeling | Read the hint, offer a treat | See formula |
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
back, with all the Mist you already cleared still gone. A trail waits as long as it takes, and the way home shortens it too.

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

Every game also has a **big-button version** (accessibility and the youngest) and finishes by itself with a score of at least 0.2. With a
screen reader *Tippy Tap* takes that version by itself: nobody can hear a ring, but it counts aloud. All others can be heard as they are.

**Rewards** depend on rarity, new pages and what the child *understood* (feeling, soft spot), never on accuracy or speed.

## 6. Elements, weakness, mastery

Twelve elements. Each has **two soft spots** and **one grumble**, all explained with a home-made reason: *"Hot cocoa needs a
marshmallow."* Every element needs exactly two others, is needed by two and grumbles at one, so there is no best element.
Using a charm trains it (mastery 0-5). The chart is in [`chart.ts`](../packages/core/src/chart.ts).

**In a meeting every Brumigo has a third soft spot that is its own**, with a reason that fits nobody else: *"A pancake only turns when it flies."* It comes in addition, so what a child has learned from the chart stays true everywhere.
It stands in for one of the two of the element about every second time, so finding a soft spot is as easy as without it; whoever sees more than three charms always has it on the table. Wick says its reason, and the page in the album shows it above the other two. A buddy of that element helps as well.
In a Cheer-Off only the element counts. A later form of a family has another one, another feeling or another ribbon than the form before it: whoever has grown has other wishes. All 368 have theirs, and `npm run content:check` refuses a creature without one.

## 7. Friendship and Glow-Up (evolution)

- **Hearts 0-5** from treats (3 useful ones a day), walking as buddy, talking, Cheer-Offs. They never go down.
- **Levels 1-30** with thread and buttons.
- **Glow-Up** when it has enough hearts and thread, and sometimes one more thing that is always shown: an item, daytime or night,
  1 km walked together, or doing it *with* someone. 56 families have two Glow-Ups, 60 have one, and 80 Brumigos (the eight guardians
  among them) have none, because they are already exactly right.
- **Prismatic** colours: about 1 in 60. Only pretty, never stronger.
- **Buddy** walks next to you and helps with its element.
- **Letting one go** ("send home to the garden of memories") gives thread. The album page stays for ever.

## 8. Garden, dream pots, wells, wind chime

- **Garden:** your Brumigos live in a 3D garden; tap, feed, photograph, show in AR.
- **Dream pots:** plant a dream seed, walk 0.8-4 km, it opens. A seed with a name on it always **shows** who sleeps inside. Mystery
  seeds are only found, never sold for buttons or money, and list what they may contain.
- **Wells:** touch to receive treats, buttons, sometimes a seed or a keepsake that somebody in this globe needs for a Glow-Up. Six
  hours of rest per well. While walking, a walk-by well appears every 450 m, so places without parks work too.
- **Walk-by creatures:** one every 150 m, anywhere.
- **Wind chime:** calls one more every 90-100 m for 30 minutes. Only works while moving.
- **Helpers rest too.** Chime, picnic blanket, story lamp, thimble and looking glass work in the daylight of an outing. What is left at
  the campfire is still there next time, and the same one twice lasts twice as long.

## 9. Stages: the path of each globe

12 stages on a visible path, three to five weeks with three outings a week. Kinds: walk, clear, well, care, album, together, Cheer-Off, guardian. Each
has goals (first star) and up to two bonus goals (second and third star). Difficulty breathes like a good puzzle saga: easy, easy,
a bit harder, **easy again**. Target: 85 % of stages feel done at the first serious try. Clearing the guardian stage ends in a calm
encounter with the guardian and unlocks the next globe.

**The lantern gate.** The next stage opens when **all** goals of this one are done. About every second stage asks for a walk, seldom for
nothing else. Rainy week? A **Lantern Key** fills the walking goals of this stage from home (section 13); the others still want to be
played. It turns a lock and adds no metres anywhere.

**The legend.** Every globe has one legendary Brumigo. It only shows itself when the guardian is free: seldom in the meadow and at the
edge, and for certain at the end of the 800 m trail that comes with a finished family quest.

## 10. Cheer-Offs

A turn-based contest where both teams cheer until the other side is so moved that it sits down to rest. No one is hurt.

- Team of 3. Each turn: **Cheer** (tap when the ring closes: 1x-1.5x), **Special** (after three cheers: 2.3x plus its trick), **Swap** or
  **Snack** (twice).
- The other side answers: tap in time to **hug the wind** and take up to 65 % less.
- Early and late taps count alike. The youngest get half as much room again around the right moment, explorers a little less. Big buttons
  and screen readers need no ring: they always count as a great tap. Nobody has to have quick fingers.
- A touch long before the ring is closed costs nothing: the ring goes on. So a double touch is never a soft cheer.
- Friends who wait hop along with a special or a perfect cheer, a guest that is half moved begins to smile, and the last one asks a question
  for the bench at the end. That is there to be seen and heard, and changes no result.
- Soft spots double, grumbles halve. Bringing the right friends matters more than level.
- Losing costs nothing. Wick suggests three strong friends, first of all those whose element would help, and every try leaves the others
  a little more moved: 15 % per try, at most half. Nobody is stuck for ever.
- What was won stays won, even when a walk has given somebody a heart, or a new friend has joined the team in the meantime.
- A guardian is tougher than its level says. It listens up to two and a half times as long and blows up to half as hard again.
- **Family Cheer-Off:** up to four phones, each with its own lane, at every stage with a Cheer-Off, not only against the guardian. Joined
  with an invite code. Starts when the host says so. The guests have more patience for every player, and remember how often the host has
  tried alone; tries of a family do not count. Whoever goes home in the middle makes nothing harder for the others: the guests are then
  as patient as if that player had never come.

## 11. Together

| Feature | How | Safety |
|---|---|---|
| Handshake, duet ribbon, talk prompts | On one phone | - |
| Family quest | Everybody's metres and creatures add up, one after the other | No ranking between members |
| Family Cheer-Off | Invite code | Only friends and family |
| Gifts | One a day per friend and family member, five in all: a picture message and, if you like, a treat from your own bag | No free text anywhere. A gift waits until somebody opens it |
| **Trades** | Both show, both confirm, a grown-up approves. It arrives without its name, with one heart at most and with no higher level than its new keeper can lead; that level is shown before anybody nods | Only friends approved by a grown-up. Starters, guest and shop creatures cannot be traded |
| Friends | Friend code, both grown-ups approve | Nicknames are generated from word lists |

## 12. Quests

**Quests wait for the family, not the other way round.** Three are always there (walk, clear, care) plus one for *two*. Each one stays until it is done;
fresh ones appear when the next walk begins, never at midnight. One that does not fit can be swapped, three times a day. Each of the three that is
finished sews a button on the **button card**. The third button fills it: 40 buttons and 40 thread more, and an empty card begins.

**The family quest** has one goal for everybody: all metres or all helped creatures add up, however long it takes. The next one comes in the week after the
old one was finished, once for everybody, wherever they are on the Earth. **Walking goals** are three rings that fill again and again; what was walked today still counts tomorrow.

Festivals bring five quests of their own, and the same festival returns every year. Skipping a day, a week or a whole festival has no effect at all.

## 13. Economy

| Currency | Earned by | Used for | For money? |
|---|---|---|---|
| **Light** | Walking (100 m = 1), handshake, a firefly jar. Never for a new day | Encounters | **Never**. The Keeper Pass only makes more room for it |
| **Buttons** | Encounters, quests, goals, talking, campfire | Supplies, dream pots, most outfits, level-ups | **Never** |
| **Thread** | Encounters, stages, quests, letting creatures go | Levels, Glow-Ups | **Never** |

**The family store** (real money) is only in the parent area, off until a grown-up switches it on, with a real price on every item, a
monthly cap (10 US dollars, at most 30) and no random content.

| Offer | Price | Why it is fair |
|---|---|---|
| Four special looks (two outfits, a lantern, a backpack) | 1.99-2.99 | Only looks. All other clothes cost buttons or are found |
| Keeper Pass, 30 days **with a walk**. A day at home is not counted, and it never renews | 4.99 | Ten more Light fit into the lantern, golden album pages, a golden lantern to keep. The Light still comes from walking |
| **Rainy-Day Pack** | 1.99 | The "walk **or** pay" option: five *Cloud Rides*. See below |
| Supporter pack | 9.99 | Thanks for keeping the project open source |

**The two rainy-day shortcuts.** Only the first one is sold, because it replaces the rain and nothing else:

- A **Cloud Ride** brings a visitor from the edge of the globe to the door. Nobody takes a step for it, only the lantern has to be awake.
  The child chooses among three who are shown before, so nothing is left to luck, and greets it for Light like everybody else. It is a
  *better* visitor and not *one more*: it counts among the six new faces a day without walking (section 3), and it joins as small as
  somebody from around the corner.
- A **Lantern Key** fills the walking goals of the current stage (section 9). It is **never sold**: the game does not know the weather, so a
  key opens the gate on a dry day as well, and then money would replace the walk. It is a gift of the family quests, for everybody alike: the
  first one of all gives a key, and gives one again each time the round begins anew.
- Rides and keys share one allowance of **two a day**, and at most one of the two is a key. Neither adds metres to goals, dream pots or the
  Family Trail. One ride a week is a gift for everybody.

The pack follows the live flag `sellShortcuts`. It can be switched off in the admin console without a release, for example per law
changes on "pay to progress" for minors (EU Digital Fairness Act proposal). Reasons in [`ENGAGEMENT.md`](ENGAGEMENT.md).

## 14. Accounts

- **Guest:** everything offline on one phone. Progress can be moved into a family account once: album, friends, stages, quests, bag and
  looks. Nobody checked that phone, so amounts are cut far above honest play, things that are sold for money and Lantern Keys only come along
  in the number that is given for free, and friends of a guest can never be traded. Trails come along with the metres that are left, one for each kind of
  Brumigo and without a shimmer, and who is met at their end can never be traded either. Somebody whose meeting was interrupted waits
  right there. Passers-by stay behind, and so does the own family quest when the family is working on one already. A jar that was full
  is opened first. Whoever comes for a quest that was begun on that phone, like the legend of a jar, can never be traded.
- **Family account:** created by a grown-up. Children join with a pairing code, without email. Settings per child: minutes, radius, quiet
  hours, modes, trading, purchases, gentle.

## 15. First five minutes

1. Picture-only: a lantern in the dark. One touch, and Wick wakes up. The game never asks for the microphone. It speaks the language of the phone, and a
round button changes that. 2. Age band, look, a name out of two dice. 3. Nana Mira shows the globe; choose one of three first friends (cozy, play, dream).
4. The first meeting is a rehearsal at home: the soft spot glows, every answer is fine, and no rule counts anything. 5. "Shall we go for a walk?" with the
three rules in pictures → handshake → first 100 m with one creature at 60 m. The parent part (safety, account) comes *after* the first walk, as a letter
that nobody has to open.

## 16. Balance targets (checked by `npm run simulate`)

Two hundred model families play for 60 days with the real rules and the real content: three outings a week, every day, weekends only,
rainy weeks, two children, a four-year-old, gentle mode, and three kinds that pay as much as the usual monthly cap allows. They live in
`packages/content/test/family`, are not very clever and not very lucky, and start on any day of the year.

[A workflow](../.github/workflows/balance.yml) runs it after every change of a rule, a number or the content, and turns red when a target is missed. **Then repair
the number, not the target.** With `npm run simulate -- --globe=<id>` or `-- --festival=<id>` the same families look at one globe or one festival, step by step, in
seconds: that helps while you write one, and the full run judges.

Measured on 30 December 2026 at commit `edc267d` with `npm run simulate`:

| Measure | Target | Measured | Who is asked |
|---|---|---|---|
| Creatures per 25-minute outing of 1.2 km | 5-8 | 6 | A child of eight, three outings a week, the middle outing |
| New album pages in week 1 | 14-20 | 18 | The same child, the middle family |
| Days for globe 1, three outings a week | 18-26 | 20 | The same |
| First Glow-Up | outing 2 or 3 | outing 2, 95 % in time | The same, at least three of four families |
| Buttons left after a typical week | 10-25 % of income | 20 % | The same, from week 2 on: what remains for clothes and pots after levels, treats and helpers |
| Cheer-Offs won at the first try | at least 85 % | 98 % | The same (section 9) |
| Gentle mode, days for globe 1 | at most a third more | 21, on foot 20 | A child who plays with the joystick, against the same child on foot. Whoever cannot walk much plays **fully** |
| A four-year-old, Cheer-Offs won at the first try | at least 75 %, never more than three tries | 99 %, two tries | A child of four with 700 m an outing |
| Free player finishes everything that is not a costume | yes | yes, all 36, the last one after 140 daily walks | Twelve children of eight, twelve of four and twelve in gentle mode go out every day until all globes are free. Every album page must have a way without money |
| No wall on the way | a stage takes the middle child 3 outings at most, a Cheer-Off nobody more than 5 tries | 3 outings, 4 tries | The same 36. Three outings are a week: whoever sees the same stage for longer believes that the game is broken. The average of a globe hides that |
| Advantage of a paying family after 30 days: encounters | at most 10 % more | none, 0.0 to 0.7 % fewer | Against a free family with the same luck, days and weather, sixty of each kind |
| Advantage of a paying family after 30 days: strength | 0 % | 0.3 % | Against a free family with the same luck and days, in dry weather: money replaces the rain and nothing else. Up to 3 % is chance |

**What money moves.** Nothing that these families could measure. Whoever pays is as far as a free family with the same luck and the same days: globe 2 is free on day 49 with the
pass and rides, on day 51 with rides alone, and on day 48 without paying. When it rains every other week, neither of them has freed it after two months. What a family gets for
its money are visitors from the edge of the globe on a day when nobody can go out. As long as the Rainy-Day Pack held two Lantern Keys as well, whoever used one whenever it was
allowed was a week to ten days ahead (day 38 or 41, and day 49 in the rain). That is why a key is never sold (section 13).

**What the middle family does not show.** For the usual child, the four-year-old and gentle mode there is no outing of the first week without anything new, and no week without a
new page in the first 40 days. An outing in which nobody was helped is unknown to the usual child and to gentle mode, and one four-year-old of twenty has met it once. The run
prints that for all ten kinds.

**The way through all globes** (`--globe=<id> --families=12`, a child of eight, at commit `36b68bd`): 9, 11, 11, 12, 13, 12, 12 and 12 outings, so about four weeks each. About four of five children win against
a guardian at the first try. A four-year-old needs about half as many outings again, 13 to 18 for a globe.

**Brothers and sisters.** The gates of a stage are the same for all ages, only quests and walking goals follow the legs. That is on purpose: a family walks as far as its youngest, and then a
child of four, one of nine and somebody of fifteen reach the next stage together. [A test](../packages/content/test/first-week.test.ts) plays such families: in the first week
everybody helps somebody and meets a new face in every outing and has a dozen pages at the end, and after three weeks nobody has run ahead. The model families hold the phone in their hands all the way, so walking uses up their
daylight. With the phone in the pocket more of it is left for meeting.
