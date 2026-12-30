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

| # | Rule | Proven by |
|---|---|---|
| E1 | No paid randomness, ever | Content check refuses it |
| E2 | Money never buys strength. The one shortcut (Cloud Ride) replaces rain, not effort: at most two a day, one free a week, can be switched off | Content check, simulator: at most 10 % more encounters |
| E3 | Rest costs nothing. After 30 days away everything is as it was | Engine test |
| E4 | Every outing ends: sunset at 25 minutes by default, 60 minutes a day, quiet hours | Engine tests |
| E5 | The campfire's biggest button is **Home** | End-to-end test |
| E6 | Nothing calls the child back. Notifications are off by default, for grown-ups only, never because of absence | Notification service test |
| E7 | No streaks, no log-in rewards, no quests of the day: a new day gives nothing and takes nothing | Engine tests, charter test on the state's fields |
| E8 | Prices in real money. Nothing that is earned (buttons, thread) can be bought | Content check |
| E9 | Children never see real prices. The family store is behind the parent gate, off until a grown-up switches it on and confirms the limit for a month in the same step (10 US dollars to begin with, never more than 30) | Route and screen tests |
| E10 | No false urgency: no countdowns, no "last chance", no orders to buy | Word check on all texts |
| E11 | No guilt: creatures are never sad about absence or money. "Mist" is a feeling that got too big, not suffering | Word check, art checklist |
| E12 | No ranking between children, no reward for inviting | API review |
| E13 | Stand still to play: encounters open only when the phone is calm | Walking filter test |
| E14 | We measure outings with a grown-up, metres per screen minute and ends at the campfire. More screen time alone is a *bad* sign | Admin metrics |

## 3. When somebody proposes a new feature

Ask, in this order: Would I explain this mechanism to the parent out loud? Does it still work if the child plays only on Sundays? Does it make two people
talk or walk? What does it do to a child who cannot stop? Then add the test that keeps the answer true.
