# 03 · Engagement psychology: keep the joy, refuse the hook

**Reading guide.** Page fetching was blocked: facts marked [n] come from search extracts, so re-read originals before legal use. ◆ = our design number, not evidence.

## 1. Bottom line

1. **Copy** Candy Crush's feedback, visible map, hard–easy rhythm and natural pause. **Refuse** its paid wait-skips, rescue offers, prize wheels and win streaks.
2. **Hooks are not fun.** Among 69 children aged 3–5, persuasive design made those with weaker self-control stop later [1]; a summary says all versions were liked equally [2].
3. **Our biggest risk is guilt.** Characters pressured the child in 25% of 133 children's apps, coded as manipulative [3]; a suffering creature would too. Misted creatures look *sleepy*, never hurt, and wait forever.
4. **Paying never replaces walking.** Two EU proposals, not yet law, would ban pay-to-progress and paid loot boxes for minors [4], and probably daily streaks and login rewards [5]. Design to them now.
5. **Novelty fades.** Adults' extra 955 daily steps from Pokémon GO were gone after six weeks [6]. Build a weekly family ritual and ship a new world or event every 4 weeks◆.

## 2. The mechanisms

| Mechanism | What it does to the player, evidence | For children | Our version: DO |
|---|---|---|---|
| **Juicy feedback** | Almost every tap gets a cheerful reply [7]. With 3,018 players, medium and high effects beat none and extreme, by a small margin [8]. | Healthy, with a ceiling | Mist burst 1.5 s◆, max 3 flashes/s [9], chime, haptic. Praise the skill: "You noticed it was shy." No effects in the shop. |
| **Saga map** | 1–2 minute levels on a visible path [10] show mastery. | Healthy if finite | 12 stages + guardian per world◆, 2–3 per outing, so about 3 weeks. Show the next 3 only. No friend ranking. |
| **Difficulty, relief levels** | King alternates hard and easy levels, balancing frustration and mastery [7] and estimates difficulty with bots [11]. | Healthy if it never sells | 85% first-try success◆ (heuristic [12]). One hard stage (70%), then two easy (95%). Two misses → wider ribbon. Creatures never flee. |
| **Near-miss** | 60 players: the most frustrating result, yet the strongest urge to continue [13]. | Unacceptable if engineered | Seal ≥ 90% traced succeeds◆. A miss keeps cleared mist. Never say "So close!". Alert if > 10% of failures land within 5 points of passing◆. |
| **Variable-ratio rewards** | Unpredictable prizes teach fast, hard-to-stop repetition [14]; King runs a daily prize wheel [15]. Loot-box spending tracks problem gambling at 16–18 (n = 1,155) [16]. Brazil bars loot boxes for minors since March 2026 [17]. | Paid: unacceptable. Free: risky | Chance only picks which creature wanders by. Show a forecast; guarantee the rare one by outing 5◆. No wheels, boxes or packs. |
| **Rewards for walking** | Expected prizes lower intrinsic motivation, more in children; surprises did not [18]. | Risky | No coins per step. A story beat every 250 m◆; at most one surprise gift per outing. Free indoor route for bad weather or disability. |
| **Lives** | Five lives, one back per 30 min, or pay [19]. King's Sebastian Knutsson: "It gives you a natural pause" [20]. Yet 3.4% of daily players pass 3 hours [21]. | Pause: healthy. Paid skip: unacceptable | No lives. The dome's sun sets after 3 encounters or 25 min◆, never for sale. A parent can add 15 min once◆. |
| **Boosters, loss aversion** | Extra moves are sold right after failure (fan wiki [22]). Children overvalue what they hold, like adults [23]. | Unacceptable at failure | Helpers are earned walking, chosen *before* an encounter, never expire, never sold. |
| **Social gifting** | King's patent asks players to return each gifted life [24]. UK regulators flagged games implying you let other players or characters down by not buying [25]. | Family: healthy. Growth: unacceptable | One gift a day to approved friends◆. No requests, invite rewards or contact import. Trades: parent approval, 24 h undo◆. |
| **Streaks** | Of 50 families with a child (6–12) on a streak app, 41 reported trouble leaving, and families asked for pauses that do not feel like losing [26]. Duolingo's weekend pause made learners 4% likelier to return [27]. PEGI 7 for return rewards, 12 if absence is punished [28]. | Daily: unacceptable. Cumulative: healthy | "Family Trail" counts outings and never drops. Weekly goal 2 (parent sets 1–4)◆, paid with a message, not an item: the EU proposal also targets rewards for regular play [5]. A missed week is silent. |
| **Timed events** | Fortnite's 24-hour timers misled children, part of €1.125M fines upheld in January 2026 [29]. PEGI 12 for time-limited offers [28]. | Free season: healthy. Offers: unacceptable | 28 days, finishable in 3 outings◆. Exclusives return yearly, plus 30 days of catch-up◆. A date, never a countdown. |
| **Goal gradient** | People speed up near a goal: 20% less time between coffees [30]. | Healthy if the goal ends play | One visible goal; its lantern brightens over the last 100 m◆. The next appears next outing. |
| **Endowed progress** | Same effort, two stamps pre-filled: 34% finished vs 19% [31]. | Healthy if true | Count real steps: "Your walk here lit 2 of 10 lanterns." |
| **Session length** | Players average 38 min a day [32]. Natural stopping points ease endings; two-minute warnings worsened them [33]. Children following their own plan moved on unaided 93% of the time [34]. | Healthy | Plan first, campfire last (section 3). |

## 3. Default outing ◆

- **Plan, 30 s:** the child picks 1–3 encounters and what the family does afterwards.
- **Walk, 12–15 min:** route ≤ 600 m at ages 5–6, ≤ 1 km from 7 (small study: 1.08 m/s [35]).
- **Encounters, ≤ 3 min each:** feeling game 60–90 s, seal 10–20 s, burst 1.5 s.
- **Campfire, 45 s:** recap, one question, "Home".
- **Total 25 min** (parent range 15–45). Rewards stop at 60 min a day.

Keep ◆ numbers in one config shared by client, server and tests.

## 4. Ethical engagement charter

Every rule is a release gate. Review new features with UNICEF's free RITEC cards [36].

| # | Rule | Test |
|---|---|---|
| E1 | No paid randomness. | Schema rejects priced items with random outcomes. |
| E2 | Money never buys progress, time, odds or power. | Free and paid bots finish every world with equal stats. |
| E3 | Rest costs nothing. | Clock +30 days: creatures, items, Trail unchanged. |
| E4 | The day ends at 25 min, 3 encounters or 20% battery◆. | Fake-clock end-to-end test. |
| E5 | No autoplay; "Home" is the default after the campfire. | UI test. |
| E6 | Nothing calls the child back. Push: off by default, parent's phone only, max 2 a week, 16:00–19:00 on school days, 08:00–19:00 otherwise◆, never because of absence. | Scheduler test across time zones. |
| E7 | No daily streaks or login rewards. | No consecutive-day field in the database. |
| E8 | Prices in real money; no paid virtual currency. Coins are earned, never sold. | Price component requires an ISO currency. |
| E9 | Children never see real-money prices: that shop sits behind the parent gate, off until a parent sets a monthly cap. | Route-guard test. |
| E10 | No false urgency, no orders to buy. | `expiresAt` on offers fails CI; copy lint bans "Buy now", "Last chance". |
| E11 | No guilt: creatures never look sad or ill over absence or not buying. | Copy lint, art checklist. |
| E12 | No child-versus-child ranking, no rewards for inviting. | Schema review. |
| E13 | Stand still to play: encounters open below 0.5 m/s for 3 s◆. | GPS replay test. |
| E14 | Measure outings with an adult, metres per screen-minute, % ended at campfire. | Experiments adding screen time without metres are rejected. |

**Why**
- E1, E8: researchers who interviewed 22 children aged 7–14 concluded that paid random rewards and virtual currencies do not belong in children's games [37]. EU authorities want real-currency prices; currency that can only be earned is outside their principles [38]. This departs from the brief. If a paid currency stays: off until a parent approves, real price beside it, exact amounts, refundable.
- E3: the UK children's code suggests pause and save tools [39].
- E4, E13: Pokémon GO families reported dead batteries cutting contact, and traffic risk [40].
- E5: autoplay weakened self-regulation in 24 homes [41].
- E6: the KIDS Act text wants push off by default, silent in school and sleep hours [5].
- E9: Apple's Kids Category rule [42]. PEGI rates limited offers 12, or 7 if built-in controls keep spending off by default [28][43].
- E10: "Buy now" prompts to children were fined [29].

## 5. Playing together

**Evidence on joint media engagement**
- 87 parents linked playing Pokémon GO together to exercise, outdoor time and bonding; they kept control of the phone [44].
- Pairs responded less to each other with tablets than with toys; multi-touch, symmetric, self-paced apps helped [45].
- Talk is the active ingredient: 3-year-olds learned more when parents asked questions [46]; an emotion game helped children more when parents joined [47].
- Moving in sync increased helping at ages 4–6 [48]; too many cooperative gestures get tedious [49].

**DO**
- **Roles.** *Lantern Keeper* (adult) pockets the phone, watches the road, gets the clue. *Heart Reader* (child) names the feeling, soothes, draws. Offer a swap at each campfire. Adults earn keepsakes too.
- **Pocket walking.** Screen off for ≥ 60% of the outing◆; buzz and chime within 30 m◆.
- **Family Seal.** Phone flat, two ribbons drawn together, starting within 1 s◆, once per outing. Solo gives the same creature and stats; together adds a golden frame.
- **Prompts.** One per encounter, ≤ 12 words, on the adult's turn; no timer, reward or recording. "What told you it was scared?" · "When did you feel like that?"
- **One phone-free quest per outing:** "Find something round and blue. Show each other."

## 6. Caveats

- Many studies used adults or teens. Playtest with 8+ families before locking ◆ numbers.
- Skip the "peak–end rule": it failed to replicate in children [50].
- Whether rewards undermine motivation is disputed; our rule is cheap if wrong.
- First EU obligations: 2028–2029 at the earliest, per commentators.

## Sources

1. [Mallawaarachchi 2025, persuasive design](https://onlinelibrary.wiley.com/doi/full/10.1155/hbe2/8187768)
2. [Fluent Research summary](https://fluentresearch.com/persuasive-app-design-and-its-impact-on-children-rethinking-responsibility/)
3. [Radesky 2022, manipulative design](https://pmc.ncbi.nlm.nih.gov/articles/PMC9206186/)
4. [Digital Fairness Act, COM(2026) 1100](https://commission.europa.eu/document/download/0575d59f-554f-4a9e-b54b-e6b717175809_en?filename=Proposal+for+a+Digital+Fairness+Act_0.pdf) · [unofficial text](https://digitalfairnessact.com/digital-fairness-act-full-text)
5. [EU KIDS Act, COM(2026) 681](https://ec.europa.eu/newsroom/repository/document/2026-38/Proposal_for_EU_KIDS_Act__EU_Keeping_Internet_Digital_Spaces_Accountable_and_Trustworthy_wh7RxWPSibRG6UlfmCMgsZvcEgc_132530.pdf) · [games analysis](https://www.lexology.com/library/detail.aspx?g=54d6abcb-7d87-4115-ae11-ef2bb7b743f8)
6. [Howe 2016, BMJ](https://pmc.ncbi.nlm.nih.gov/articles/PMC5154977)
7. [TIME, Tommy Palm interview](https://time.com/archive/6644409/candy-crushs-architects-of-addiction/)
8. [Kao 2020, juiciness](https://www.sciencedirect.com/science/article/pii/S1875952118300879)
9. [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)
10. [CNBC, saga format](https://www.cnbc.com/riccardo-zacconi-hitting-the-sweet-spot/)
11. [King playtesting paper, 2018](https://www.gwern.net/doc/reinforcement-learning/imitation-learning/2018-gudmundsson.pdf)
12. [Wilson 2019, 85% rule](https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579)
13. [Larche 2017, Candy Crush near-misses](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5445157/)
14. [Drummond and Sauer, evidence to Parliament](https://committees.parliament.uk/writtenevidence/98458/html/)
15. [King, boosters and wheel](https://community.king.com/en/candy-crush-saga/kb/articles/394-what-are-boosters-learn-all-about-them-here)
16. [Zendle 2019, loot boxes](https://pmc.ncbi.nlm.nih.gov/articles/PMC6599795)
17. [IBA on Brazil's Law 15.211](https://www.ibanet.org/New-rules-for-games-industry-in-Brazil)
18. [Deci 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/) · [Deci 2001](https://www.selfdeterminationtheory.org/SDT/documents/2001_DeciKoestnerRyan.pdf)
19. [King, how lives work](https://candycrush.zendesk.com/hc/en-us/articles/360000750878-How-do-lives-work)
20. [Business Insider, Knutsson](https://ca.style.yahoo.com/finance/news/one-geniuses-behind-candy-crush-160217145.html)
21. [King's evidence to UK MPs, 2019](https://committees.parliament.uk/oralevidence/9464/html/)
22. [Extra Moves, fan wiki](https://candycrush.fandom.com/wiki/Extra_Moves)
23. [Harbaugh 2001, endowment effect](https://ideas.repec.org/a/eee/ecolet/v70y2001i2p175-181.html)
24. [King patent US9289684B2](https://patents.google.com/patent/US9289684B2/en)
25. [OFT investigation](https://www.marketingweek.com/games-industry-faces-crackdown-over-aggressive-commercial-practices/) · [OFT principles](https://assets.publishing.service.gov.uk/media/5a7c6a29e5274a5590059b52/oft1519.pdf)
26. [Kuo 2026, right to disconnect](https://dl.acm.org/doi/full/10.1145/3773077.3806127)
27. [Duolingo, streaks](https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals/)
28. [PEGI labels](https://pegi.info/what-do-the-labels-mean) · [2026 criteria](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories)
29. [ACM, Fortnite fine](https://www.acm.nl/en/publications/acm-imposes-fine-epic-unfair-commercial-practices-aimed-children-fortnite-game) · [court ruling](https://www.acm.nl/en/publications/ruling-district-court-rotterdam-epics-objection-declared-unfounded)
30. [Kivetz 2006, goal gradient](https://home.uchicago.edu/ourminsky/Goal-Gradient_Illusionary_Goal_Progress.pdf)
31. [Nunes and Drèze 2006](https://www.researchgate.net/publication/23547282_The_Endowed_Progress_Effect_How_Artificial_Advancement_Increases_Effort)
32. [Shacknews, 38 minutes](https://www.shacknews.com/article/111560/candy-crush-players-average-38-minutes-of-daily-play-time)
33. [Hiniker 2016, screen-time endings](https://www.washington.edu/news/2016/05/05/two-minute-warnings-make-kids-screen-time-tantrums-worse/)
34. [Hiniker 2017, Plan & Play](https://dl.acm.org/doi/10.1145/3078072.3079752)
35. [Children's walking speeds, 2017](https://pubmed.ncbi.nlm.nih.gov/28719477/)
36. [UNICEF RITEC cards](https://www.unicef.org/childrightsandbusiness/reports/ritec-game-design-features-childrens-well-being-card-deck)
37. [University of Sydney, 2025](https://www.sydney.edu.au/news-opinion/news/2025/03/24/literally-just-child-gambling-study-urges-swift-regulation-of-roblox.html)
38. [EU principles, in-game currencies](https://ec.europa.eu/commission/presscorner/detail/en/ip_25_831)
39. [ICO children's code, standard 13](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/13-nudge-techniques/)
40. [Lindqvist 2018, Pokémon GO families](https://pmc.ncbi.nlm.nih.gov/articles/PMC5772067/)
41. [Hiniker 2018, Coco's Videos](https://faculty.washington.edu/alexisr/CocosVideos.pdf)
42. [Apple App Review Guidelines, 1.3](https://developer.apple.com/app-store/review/guidelines/)
43. [TheGamer on PEGI 7](https://www.thegamer.com/pegi-age-rating-increase-loot-box-battle-pass/)
44. [Sobel 2017, parents and Pokémon GO](https://faculty.washington.edu/alexisr/PokemonGO.pdf)
45. [Hiniker 2018, tablets and toys](https://faculty.washington.edu/alexisr/TabletsAndToys.pdf)
46. [Strouse 2013, dialogic questions](https://red.library.usd.edu/se-fp/9)
47. [Better together, 2024](https://www.researchgate.net/publication/384276932_Better_together_involving_parents_to_improve_the_impact_of_a_video_game_program_to_promote_primary_school_students'_emotional_competencies)
48. [Tunçgenç and Cohen 2018](https://www.anthro.ox.ac.uk/node/865656)
49. [Morris 2006, cooperative gestures](https://cs.stanford.edu/~merrie/papers/morris_ieee_cga.pdf)
50. [Mah and Bernstein 2019](https://ericymah.netlify.app/publication/2019-09-mahbernstein)
