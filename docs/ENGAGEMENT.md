# Engagement charter

We studied why the best-known puzzle game is hard to put down ([research/03](research/03-engagement-psychology.md)) and kept the half that makes people happy.
This charter is a **release gate**: a change that breaks a rule is not merged, no matter what it does to the numbers.

## 1. What we copy and what we refuse

| Mechanism | What the best-known puzzle game does | What we do |
|---|---|---|
| Juicy feedback | Every tap sparkles | Same, but we praise what the child *understood*, not speed. Never in the shop |
| Visible path | Endless map with friends ahead of you | 12 stages per globe with an end, next three visible, no friends' positions |
| Rhythm of difficulty | Hard, hard, easy, and a paid rescue at the hard one | Easy, easy, a bit harder, easy again. Nothing is ever offered after a failure |
| Near miss | "One move left!" | A weak ribbon is simply drawn again. The cleared Mist stays cleared |
| Lives and waiting | Five lives, then wait or pay | Daylight: the globe's sun sets after 25 minutes. Nobody can buy more, a grown-up can add 15 minutes once |
| Surprise rewards | Prize wheels and boxes | Chance only decides *who* wanders by, with a forecast. Nothing random is ever sold |
| Friends | "Send me a life" | Gifts without a request, no invitations for rewards, no address book |
| Coming back | Daily rewards, daily quests and streaks | Quests wait until they are done. A Family Trail counts outings and never goes down. Pauses are invisible |
| Timed events | "Only 03:12:44 left!" | Festivals of two to four weeks that return every year, with a date and no countdown |

## 2. The rules

The last column names the tests that hold a rule, or the task that will bring one, and [a test](../tools/test/charter.test.ts) reads it. `npm run check` is red when a
named test is gone, renamed or switched off, and when a named task is done: whoever finishes it writes its test into the table. A name can be the one of a test, of a
group of tests or of a row in a table of examples. Several stand with a comma between them, and a name without a file belongs to the file before it.

The 10 % of E2 is the average of many families, so no single test can prove it. `npm run simulate` plays those who pay next to those who do not, and
[a workflow](../.github/workflows/balance.yml) does so after every change of a number or of the content: it turns red when the 10 % are passed. The last measurement
stands in [section 16 of the game design](GAME_DESIGN.md).

The words of E10 and E11 are one list, `packages/content/src/words.ts`. Pictures have no test: that nobody in them suffers is looked at
[before a creature is handed in](../packages/content/looks/README.md#14-before-you-hand-it-in).

| # | Rule | Proven by |
|---|---|---|
| E1 | No paid randomness, ever | `packages/content/test/validate.test.ts`: "random content is never sold", `packages/content/test/finish.test.ts`: "sell nothing that is left to luck, for buttons or for money", `packages/core/test/charter.test.ts`: "whoever comes with a Cloud Ride is known before" |
| E2 | Money never buys strength. The one shortcut (Cloud Ride) replaces rain, not effort: at most two a day, one free a week, can be switched off. After 30 days a family that pays has met at most 10 % more Brumigos | `packages/core/test/charter.test.ts`: "what can be bought is a look, room for Light, or less rain", "a look and the pass change nothing that a walk brings", "two shortcuts a day are the end, whatever is in the bag", `packages/content/test/finish.test.ts`: "sell for money only looks, more room in the lantern and a way through a rainy day", `packages/content/test/validate.test.ts`: "a key is a gift: it opens a gate on a dry day as well", `packages/content/test/live-check.test.ts`: "for money never gives a key, whatever it calls itself", `packages/core/test/calendar.test.ts`: "brings one free Cloud Ride that does not pile up", `apps/server/test/shop/orders.test.ts`: "for something that replaces walking is only possible when the operators sell such things" |
| E3 | Rest costs nothing. After 30 days away everything is as it was | `packages/core/test/charter.test.ts`: "after a month away every friend, every heart and every goal is as it was", "a pass that was paid for waits as well: only a day with a walk uses up one of its days", `packages/core/test/calendar.test.ts`: "takes nothing away" |
| E4 | Every outing ends: sunset at 25 minutes by default, 60 minutes a day, quiet hours | `packages/core/test/outings.test.ts`: "lasts 25 active minutes, announces dusk once and ends with a sunset", "sixty minutes for a child, no limit for a grown-up", "quiet hours end a running outing, kindly", `packages/core/test/charter.test.ts`: "sunset cannot be bought away or tapped away" |
| E5 | The campfire's biggest button is **Home** | `e2e/outing.spec.ts`: "the campfire tells the day, and its biggest button is Home", "Home stays the biggest button for eyes that need large letters" |
| E6 | Nothing calls the child back. Notifications are off by default, for grown-ups only, never because of absence | `tools/test/charter.test.ts`: "one file of the app at most plans notes", "the server has no way to ring a phone", `apps/mobile/test/check-privacy.test.ts`: "refuses an address for push messages", "keeps every promise", `apps/mobile/test/reminder.test.ts`: "is off until a grown-up switches it on, and asks the phone only then", "never rings on the phone of a child, and falls silent when a child gets this one", "two a week at most, between 8:00 and 19:00, on school days not before 16:00", "falls silent by itself after the fourth time, however long nobody opens the game", "always says the same plain sentence to the one who has asked, in the language of the phone" |
| E7 | No streaks, no log-in rewards, no quests of the day: a new day gives nothing and takes nothing | `packages/core/test/charter.test.ts`: "no field of the state counts days in a row or remembers an absence", "opening the game every day for a month gives nothing", "two walks on one day bring the same as two walks on two days", `packages/core/test/quests.test.ts`: "wait until they are done, however long that takes", "pay the same for one walk a week as for one a day" |
| E8 | Prices in real money. Nothing that is earned (buttons, thread) can be bought | `packages/content/test/validate.test.ts`: "progress is never sold", `packages/content/test/finish.test.ts`: "sell for money only looks, more room in the lantern and a way through a rainy day" |
| E9 | Children never see real prices. The family store is behind the parent gate, off until a grown-up switches it on and confirms the limit for a month in the same step (10 US dollars to begin with, never more than 30) | `packages/content/test/mistakes.test.ts`: "real money outside the family store", `packages/core/test/charter.test.ts`: "begins closed, with ten dollars a month, and nobody can allow more than thirty", `apps/server/test/shop/orders.test.ts`: "needs a verified grown-up who has switched purchases on", "is never made by a child, nor for a child of somebody else", `apps/mobile/test/ui/nav.test.ts`: "open only when a grown-up has agreed", `apps/mobile/test/payments.test.ts`: "asks for the grown-up before every purchase, and orders nothing without a yes", `apps/mobile/test/features/store.test.ts`: "%s comes to its own door", `e2e/store.spec.ts`: "no screen that everybody can open shows a price in real money", "the first visit: what it is, a limit in the money of the family, and off again at once", `tools/test/charter.test.ts`: "one door leads there, in the room of the grown-ups", "nobody else asks for a price or pays" |
| E10 | No false urgency: no countdowns, no "last chance", no orders to buy | `packages/core/test/charter.test.ts`: "nothing on a shelf or a quest board has an end that somebody could count down", "a festival has days, not hours, and comes back every year", `packages/i18n/test/texts.test.ts`: "never uses a word that we do not write", `packages/content/test/validate.test.ts`: "has no errors and no forbidden words in %s", "is compared with the list of forbidden words, also one of a new kind", `tools/test/words.test.ts`: "no word of other games, of pressure or of guilt", "every file that speaks to people is on the list" |
| E11 | No guilt: creatures are never sad about absence or money. "Mist" is a feeling that got too big, not suffering | `packages/content/test/words.test.ts`: "refuses the bad sentences and says which part of them is wrong", `packages/i18n/test/texts.test.ts`: "never uses a word that we do not write", `packages/content/test/validate.test.ts`: "has no errors and no forbidden words in %s", `tools/test/words.test.ts`: "no word of other games, of pressure or of guilt" |
| E12 | No ranking between children, no reward for inviting | `packages/core/test/charter.test.ts`: "no request to the server has to do with ranks or invitations, except the one for a second grown-up", "nothing that is stored or told about a player says how good somebody is", "no goal is reached with friends, presents or invitations", `apps/server/test/accounts/family.test.ts`: "brings nothing for anybody, neither for who invites nor for who comes" |
| E13 | Stand still to play: encounters open only when the phone is calm, and wait when somebody walks on | `apps/mobile/test/world-loop.test.ts`: "nobody can be met while walking, and a moment later they can", `e2e/globe.spec.ts`: "says hello only to those who stand still", `e2e/encounter.spec.ts`: "it waits while somebody walks on, and half a ribbon is still there afterwards", `tools/test/charter.test.ts`: "one place in the app opens an encounter" |
| E14 | We measure outings with a grown-up, metres per screen minute and ends at the campfire. More screen time alone is a *bad* sign | T-110 |

## 3. When somebody proposes a new feature

Ask, in this order: Would I explain this mechanism to the parent out loud? Does it still work if the child plays only on Sundays? Does it make two people
talk or walk? What does it do to a child who cannot stop? Then add the test that keeps the answer true.
