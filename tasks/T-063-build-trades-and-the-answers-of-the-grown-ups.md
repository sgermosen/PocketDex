---
id: T-063
title: Build trades and the answers of the grown-ups
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-064, T-081]
files: [apps/mobile/src/features/trades/* (new), apps/mobile/src/features/index.ts, packages/i18n/src/en/trade.ts, packages/i18n/src/es/trade.ts, packages/i18n/src/en/approvals.ts (new), packages/i18n/src/es/approvals.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, packages/core/src/creature.ts, packages/core/src/rules/system.ts, packages/core/src/routes.ts, packages/core/src/balance.ts, packages/core/test/friends.test.ts, apps/mobile/test/features/trades.test.ts (new), e2e/support/family.ts, e2e/support/tremble.ts (new), e2e/trades.spec.ts (new), apps/mobile/src/nav/Screens.tsx]
verify: npx vitest run --project mobile features/trades && npm run e2e -- trades
parts: [screens/trades, screens/approvals, texts/trade]
---

## Goal
`trades`: two people lay a Brumigo each on the table, look at each other and nod. Nobody can be hurried, tricked or surprised, and a Brumigo that is loved cannot be lost by a wrong touch. `approvals`: the grown-up
sees who asks for what and with whom, and says yes or no. Both are the two sides of one promise: *trades make both happy, and a no is fine.*

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/UX_BLUEPRINT.md` sections 10 and 11, `docs/legal/RELEASE_CHECKLIST.md` 6.5, `docs/SECURITY.md` section 6.
- `tasks/T-081-*.md` and its code in `apps/server/src/routes/`: that code decides who has to approve what.
- `packages/core/src/api.ts`: `TradeInfo`, `ApprovalInfo`. `packages/core/src/creature.ts`: `canTrade`. `packages/core/src/rules/system.ts`: `sysTrade`.

## What is there already
- `GET /v1/trades` → `TradeInfo[]`: `{ id, from: { playerId, nickname, offer, confirmed }, to: { playerId, nickname, offer: ... | null, confirmed }, wants?, status, createdAt, expiresAt }`. `offer` is `{ uid, speciesId, level, prismatic, size, metRealm }`, never a
  name that a child typed. `status`: `open` (only `from` has shown somebody), `answered` (both lie on the table), `waitingParent`, `done`, `cancelled`, `expired`.
- `POST /v1/trades { to, giveUid, wants? }`, `POST /v1/trades/:id/answer { giveUid }`, `POST /v1/trades/:id/confirm { getUid }` (the `uid` that lies on the other side **on this
  screen**; another one there by now: `conflict`), `DELETE /v1/trades/:id` (either side, at any time before `done`). All through `useGame.getState().onServer(...)`. Five a day (`dailyCap`), five open offers (`busy`), `notReady` = not possible with this person right now, and nobody
  tells why. A trade can come back as `cancelled` from any call, because something has changed meanwhile: that is no error.
- With a child in the trade a grown-up of its family always has to agree, also when the other side is its own mother. Who trades as a grown-up needs no approval.
- `canTrade(player, creature)`: not the first friend, no favourite, nobody from the team, not the buddy, and nobody who was found before the family had an account (`bound`).
- What arrives: the same species, size and colours. **Without its name, with one heart at most, and its level is cut to what the new keeper can lead.** The page in the album stays with both.
- `player.safety.trading`: `family` (default for children), `approved` (also friends whom a grown-up has approved) or `off`.
- `useFriends()`, `peopleOf(family, me, friends)`, `<PeoplePicker>`, `problemText` (T-064). `useSession((s) => s.approvals)`, `refresh()`. Approvals are only loaded on the phone of a grown-up.
- `ApprovalInfo { id, kind: 'friend' | 'trade' | 'purchase', kid: { playerId, nickname }, title, detail, createdAt, other?: { playerId, nickname, avatar }, trade?: { give, get } }` (both `OfferedCreature`, seen from the child), `POST /v1/approvals/:id { approve }`. Nothing makes a
  `purchase` (T-065).
- Notices `{ t: 'notify', topic: 'trade' }`, `'approval'`. After them the app fetches the player and the approvals by itself, **without game events**. Sound `trade-done`. `playFx('confetti')`. Icons `trade`, `approvals`, `thumbs`.

`GET /v1/trades` also gives what ended during the last seven days. A declined approval ends the trade as `cancelled`. `other` and `trade` are new with T-080 and T-081: a grown-up has to see both Brumigos and not only read a sentence.

## Steps
1. `trades: { component: TradesScreen, presentation: 'full' }`, `approvals: { component: ApprovalsScreen, presentation: 'full', grownUp: true }`.
2. **`trades.ts`**, pure: `myTurn(trade, me)` → `show | answer | nod | wait | grownUp | over`; `lights(trade)` → four times `on | now | off`; `partners(safety, people)` → whom I may choose (`off` nobody, `family` the family, `approved` all);
   `offers(player)` → my own ones with `canTrade`, by species and level; `sortTrades(trades, me)` → my turn, running, ended.
3. **TradesScreen**: *Trade* (big step), running trades as cards with both medallions and the one line of what comes next, ended ones quietly below. `params.id` opens a trade at once. While one is open and in front: `GET /v1/trades` every five seconds and at once after
   the notice `trade`.
4. **Start**: `PeoplePicker` → `ChooseFriend` (grid of `Portrait` 96 with name, `FlatList`, *"Your team, your buddy, favourites and your first friend always stay."*) → *Show it to {name}*. No field for a wish: a wish is a small push. When a trade carries `wants`, show its portrait with
   *"{name} would like {species}."*
5. **TradeTable**: two open hands, the own one below. Both Brumigos have the same size; below them only the name of the species and *Level {n}* as a plain fact. Above, four lights with a picture and a word: *Show, Answer, Both nod, Grown-up nods*. One big step depending on `myTurn`:
   *Choose somebody* (answer) · *Nod* (after the honest sentence *"It will not know its name any more and gets to know you from the start. Your page in the album stays."*) · otherwise a patient sentence without a button. **Always there, with the same size as the
   big step: *Not this time*** (`DELETE`), without a reason and without "are you sure".
6. `expiresAt` is a day: *"Lies on the table until {day}."* with `t.date(expiresAt, 'long')`. Never hours, never a bar that runs down. Expired: *"The trade has gone to sleep. Nobody has lost anything."*
7. **Done while it is in front**: the Brumigos hop over, `trade-done`, confetti, *"{species} moves in with you."*, button *Look at it* → `creature { uid }` (the one with `origin === 'trade'` that was not there before). Done in the meantime: a line in the list, no
   celebration afterwards.
8. `safety.trading === 'off'`: `EmptyState`, *"Trading is switched off. A grown-up can change it in the rules."* `family` and no one else at the table: the same with *"Trades with friends outside the family: a grown-up can allow them."* Guest: the envelope → `account`.
9. **ApprovalsScreen**: one card per question, oldest first: medallion of the child, sentence from `approvals.<kind>` (never `title` from the server as the only words), medallion of the other one, for a trade both portraits with level. Friend: *"Only say yes when you know this
   family."* Two buttons of the same size, *Yes* and *No*. After a no: *"Tell {kid} why. It sounds better from you."* Then `refresh()`.
10. Already answered by the other grown-up (`notFound`, `conflict`): *"Somebody has already answered."* and `refresh()`. Nothing there: *"No question is waiting. When a child asks for something, it is here."* On the phone of a child: *"This works on the phone of a grown-up."*
11. A Brumigo that may be traded, for the tests: friends of a guest never may. Add `befriendOnServer(game)` to `e2e/support/family.ts`: on a phone with an account in the real time run `outing.start { together: true }`, `item.use { item: 'cloud-ride' }` (everybody gets one a week for free),
    then play the encounter with the new entry of `player.personal` as `befriend` in `apps/mobile/src/debug/controls.ts` does, then `creature.team { uids: [] }` (a new friend sits down in the team by itself, and nobody from the team can be traded), then `syncNow()`.
12. e2e: a child and a grown-up of one family trade, with approval; the other side says no; taken back; expired and off (state written into the store); two questions for the grown-up, one yes, one no. Pictures of all lights.

## Easy to get wrong
- `getUid` is taken from what is drawn, never from a newer answer that nobody has looked at yet. `conflict`: load again, the light *Both nod* is off, *"Look, there is somebody else on the table now."*
- While a call runs, every button is `busy`, and an unclear answer is followed by `GET /v1/trades`, not by a second try.
- Three refusals need own words, the shared ones mean something else: `busy` *"Five offers are on the table already. Take one back first."* · `notReady` *"That is not possible with {name} right now."* · `dailyCap` *"Five trades are enough for one day."*
- No rarity, no stars, no "good trade", no comparison. Somebody with less loses nothing by saying no.
- No note and no badge says that somebody waits for a child. The list tells it when it is opened.
- An approval is not a formality: the card shows everything that the grown-up needs, there is no *Yes to all*.
- An unknown species (newer content): `Portrait look="shape"`, and nodding sleeps until the content has arrived.

## Done when
- [x] Two phones trade from the first touch to the arrival, and every light was seen on both.
- [x] A test proves that a favourite, a team member, the buddy, the first friend and a friend from guest times can never be chosen.
- [x] *Not this time* can be reached in every state before `done`.
- [x] All states were looked at in both languages.
- [ ] `npm run check` is green. (For the lead. GitHub ran all of it with the state of 15:48, which has everything of this task, run 52784536428: types, lint, recipes, content, backlog, privacy, licences and 7614 unit tests are green. Three were red, all of them in tasks that somebody else has in work: two about the letters to parents (T-106, green again at 16:00) and the guide of the creature factory, `vocabulary.test.ts` (T-233).)

## Where it stands
**Seen from outside** (2026-12-29-a, 09:19 UTC, by the builder of T-081): `Somebody.tsx` shows the level that the Brumigo has with its friend, but `sysTrade` cuts it to what the new keeper can lead (`levelLimit`). A child sees *Level 10*, nods, and gets a lower one. Say it before the nod, or show the level that will arrive:
`Math.min(offer.level, levelLimit(player.level))` for whoever receives, with a short line when it is less. The love goes down to one heart as well. **Repaired** 09:29, see *A lower level* under *Decisions*.

**Found by `everybody` (T-104, 30 December):** `approvals`: the arrow and the face beside each friend of a trade are pictures without a name (en, es, two of each): `aria-hidden`, the words *Moves to ...* say it already. `trades` is fine. **Repaired** 06:28, `Moves.tsx`.

2026-12-30, 15:58 UTC (page 2026-12-29-a, lane "friends", after T-062). Both screens are complete, and every remark from outside is repaired.

**Looked at by 2026-12-29-a** (the second pair of eyes: somebody who had built nothing of it, since 14:03 UTC). Read from the first line to the last and played like T-062 (see there), with made-up answers for what two real phones rarely do at the same moment. **Repaired, each with a test:**
- **Whoever nods too late finds no wrong word.** The other one has left while the question was open, or the nod has arrived and only the answer to it was lost: the page said *Look, there is somebody else on the table now* or *The postman is asleep* above a table that was long over or had both nods. `trading.nod` and `trading.leave` look at the table once more
  after a refusal: when this nod is not asked for any more, the table speaks for itself.
- **A note belongs to one turn** (`useNote`): it stayed although the table had gone on.
- **The way back of an Android phone** goes from *Choose a Brumigo* to the table and from there to the list, one page at a time (`useWayBack`, see T-062). Before, it closed all of it.
- **Read to me:** the table says its sentence and what is wrong, *With whom?* and the name that was touched, *Everybody stays with you*, and a line of the list when it is touched. **VoiceOver and TalkBack:** a Brumigo that may move says its species and its level as on the table. On a phone lower than 640 points the sentence above the table is left
  out while there is something to do, and somebody who does not see never heard that the other one has nodded: there the four lights tell it (`said` in `Lights.tsx`).
- **Why nobody can nod at somebody from a newer game** stood below the table, and on a low phone the buttons cut it after its first line. There it takes the place of the lights now, like every other note (`above` in `TradeTable.tsx`). Whoever has not updated yet meets this page whenever new Brumigos arrive.
- **The longest test is two now** (`e2e/trades.spec.ts`): from the first touch until both have nodded, and from her yes to the arrival. With 48 pictures it needed 102 of its 150 seconds on a calm machine, and with a load of 22 it was stopped before its end (15:23, no fault of the page). What one phone does without a touch are three small helpers (`showOnServer`, `answerOnServer`, `nodOnServer`).
- **The honest sentence before the nod was wrong in Spanish.** *Te conoce desde el principio* means "has known you from the beginning". It says *empieza a conocerte desde cero* now. The title *¿Quién puede mudarse?* had three lines on 320 points: *¿Quién se muda?* And an empty page for a grown-up says *No hay preguntas pendientes*. In *quiere intercambiar contigo* the last word no longer stands alone in its line, as in English (measured 15:53 on three phones with letters of 1, 1.3 and 2).

**Works:** `trades.ts` and `questions.ts` hold what can be right or wrong, without React, and are tested (29 tests). `use-trades.ts` loads the list, looks every five seconds while a table is open, and makes the four calls.
`TradesScreen` chooses between the list, a new table (`BeginTrade`), one table (`TradeTable`) and the own friends (`ChooseFriend`). `TwoHands`, `hand-art.ts` and `table.ts` draw the felt with both hands. `ApprovalsScreen` shows one `Question` after the other. In
core: `confirm` takes `{ getUid }`, `BALANCE.limits.tradesOpen` and `tradeDays`, `tradesWith()` (agreed with T-081), `levelWith()`.
**Looked at** in both languages, on a small phone, a phone and a tablet, on phones of 360 points, with the longest names there are, and with letters of 1.3, 1.4 and 2 times the usual size: every state of the table from the first hand to the hop, the list, whom, which one, the rules, guests, no connection, and the questions.
**Played with two and three phones** in the browser, against the real server of T-081 (all nine tests of `e2e/trades.spec.ts` in parts, 15:24 to 15:44, with everything that the second look has changed): a child and its mother trade from the first touch to the arrival, every light goes on on both phones, and she says yes right at the table; two grown-ups of two families trade, and a name that one of them has given stays at home; whoever was asked, whoever has
begun and the grown-up of a child say no; two questions at once, one yes and one no; somebody leaves while a Brumigo is chosen; a level that gets lower; what has gone to sleep is one quiet line.
**Tried as other people** (`everybody` with these two screens, all of it from 13:39 to 13:48; large letters, a step larger, ears only, big buttons and the quick finger once more after the second look, 15:08 to 15:12): large letters in both languages, letters a step larger on the most common phone, ears only, calm by the switch and by the wish of the phone, one hand with big buttons, without colours, a quick finger, a phone that is folded while they play, and one that folds like a book.
**Laid out a second time as a real phone does it** (`unlikeOnAPhone`, 10:18 to 10:31): every state of the table, the list and the questions, on 320 points with letters of 2 and on 360 with usual ones, and the longest names. Nothing is wrong there; the one place that differs is explained in T-271.

**Laid out between the bars of a real phone** (12:35 to 12:44, `belowTheEdge` in `e2e/support/bars.ts` and pictures of every state on 360 x 640, 360 x 740, 375 x 667 and 390 x 844 with their bars): the table with its two buttons was right, and both answers of a question lay below the edge on 360 x 640. They are seen on all of them now (*Both answers are seen with their
question* under *Decisions*). Only the longest question there is (three lines of explanation) still scrolls to its answers on 360 x 640, and only with letters of 1.3.

**Missing:** no real child has played it yet (T-004). In `npm run check` one test of somebody else is red at 16:00, the guide of the creature factory (T-233, in work); see the last box above. In the real Android app the six scenes `together-…` were taken and looked at by 2026-12-30-a at 13:24 (see the end): everything stands as in the browser. In the iPhone app nobody has seen them, and taking them pushes to GitHub, which this lane must not. **The whole game was played there** with the state of 12:02 (run 52745828544, until 13:18, about 675 tests): all seven of `trades` and every part of `everybody` are green; the nine red ones belong to other screens.

**Next step:** none that this task waits for. When a Mac of GitHub is free: `npm run look -- iphone -g together` (six pictures, see T-062).

**Decisions**
- The table is a diagonal: the other one's Brumigo above on a hand from the right, the own one below on a hand from the left, each with its words on the free side. Both stay equally large, also on a small phone, where two side by side would become stamps. On a low
  table the words stand beside the face, on a tablet they grow (`build` in `table.ts`).
- The table is there from the first question on: on *With whom?* the own hand waits already, and whoever is chosen reaches out. So a child sees what it is about before anybody has read a word.
- *Not this time* stands beside the big step with the same size on a phone, below it only where there is no room for two. On a small phone a note takes the place of the lights, because otherwise the faces would shrink for a sentence.
- The nod asks once more with `ask()`, because the honest sentence belongs to that moment: whoever touches *Nod* by mistake has lost nothing yet. *Not this time* never asks.
- No thumb goes to whoever waits: a side that has nodded shows a small tick at its face and nothing else.
- Every success is laid into the list at once. After an unclear answer the list is asked for first, and only then the page says what happened: nobody nods twice because of a bad connection.
- Somebody whom this phone cannot draw yet (a newer version of the game) can be looked at, but nobody can nod to it, and no grown-up can say yes to it.
- `BeginTrade` opens by itself when there is no table at all: an empty list with one button would be a page about nothing.
- *Not this time* and the big step are always equally high, also when only one of them needs two lines. On a small phone the day until which a table stays is left out while the player has something to do: the hands need the room.
- Names of two words stay together in the heading of a question, where the page is wide enough: "with Whistling / Tortoise" reads like two people.
- **A grown-up who trades with a child of the own family** finds *Say yes or no* right at the table, after both have nodded (`kidsOf`, the turn `sign`). Mother and child is the trade that happens most, and her own nod felt like the yes already: she would have waited for somebody else.
- A question about a trade with the grown-up who is asked says "with you", and *Moves to you*: nobody has to know that the invented name on the card is the own one.
- **Large letters** (more than 1.15 times the usual size, `LARGE_LETTERS` in `table.ts`): on the table every text has one line, the rainbow is seen and not said, and the lights lose their small labels and grow instead. Otherwise the words of both sides ran into each
  other. In a question the words stand below the pictures then, with the whole width for them, and also on a phone of 360 points: beside them, *Moves to Whistling Tortoise* had three lines. The felt has no seam then: large words need all of it, and a dashed line behind letters is hard on weak eyes.
- **A second touch never answers anything.** Measured in six sizes, without a guard: a quarter to a third of a second after *Yes* the card is low, and the *Yes* of the next one comes past below the same finger (on 320 x 568 it stays there); *Not this time* lies where *Show it* was, 0.2 to 0.4 seconds after the touch, in every size.
  `<FirstMoments>` rests the page for 0.4 seconds after each answer and between the pages of a trade. `tremble()` plays such a hand in `e2e/trades.spec.ts` (`show`, and "two children ask", where the hand follows the other *Yes*: how far a card moves up depends on the names).
- **A *Not this time* is told until something else has ended with the same person** (`sortTrades`): twenty tables a day are allowed with one friend (T-081, `tradeAsksPerDay`), and a page full of refusals tells a child only that it is not wanted. Every Brumigo that has come keeps its line.
- **Whoever leaves while a Brumigo is chosen is not replaced without a word:** *With whom?* comes back and stays, also when only one is left and `<PeoplePicker>` has chosen that one by itself (`choose` in `BeginTrade.tsx`, `e2e/trades.spec.ts`, "whoever leaves").
- **A lower level is told before anybody nods.** A new keeper cannot lead a Brumigo of level 18, so it begins at level 7 there, and the rest does not come back. The table shows the number that arrives (*Level 7 with you*), the honest sentence before the nod says it in both directions (whoever gives a strong one to a little sister has to know
  it as well), and the question for the grown-up has *Begins at level 7* below *Moves to ...*. One rule for the server and all these places: `levelWith()` in `packages/core/src/creature.ts`. Of a friend of another family the grown-up's phone does not know the keeper level, and says nothing then.
- **A low table** begins at 146 points for a side (160 with large letters): below that, the face and the level lay on the seam. It was found on a phone of 360 x 640, with a sentence of two lines above the table.
- The big step is called *Choose a Brumigo* / *Elegir un Brumigo*: "somebody" alone is wider than its half of a phone of 360 points. The button below the creatures says *Show it to Whistling Tortoise* where there is room, and only *Show it* on a narrower page, because the face on it says the same.
- Beside the pictures of a question a short last word is not left alone in a line (`held` in `Moves.tsx`): "Bellota / del Sol" and not "Bellota del / Sol".
- The name of a species is always one line: all 368 are one long word, in both languages, and `lines={2}` tears it apart ("Swoonflowe / r"). One line shrinks a little instead.
- A page without any open table shows the empty one with the own hand below what was before, and a *Not this time* has no message of its own: the list says the same words at the same moment.
- **Both answers are seen with their question** (`writingIn` in `questions.ts`): where the height is short, a move is written in one line (name, level, arrow, face) instead of three. A grown-up who sees a question without *Yes* and *No* does not know that it can be answered. Counted with the height between the bars of the phone (`useFreeWindow`), the
  size of the letters and the lines that this question needs; the unit test names the phones, and `belowTheEdge` in `e2e/trades.spec.ts` plays it.
- A question stays in its place until the page is left, answered or not, also when the server has forgotten it meanwhile: otherwise another card slides under a finger that is on its way.

**Seen from outside** (2026-12-30-a, 11:12 UTC, from the look at everything that protects a child), two sentences for the question about a new friend: a careful grown-up reads an invented name there and cannot know who it is, and does not learn what the yes opens.
- `know`, en: *Only say yes when you know this family. Ask them first: is {other} yours?* es: *Di que sí solo si conoces a esta familia. Pregúntales antes: ¿{other} es de ustedes?*
- One more line for a friendship, not for a trade, en: *Then both families can also cheer together, live.* es: *Después las dos familias también pueden animar juntas, en vivo.* (T-052 made a yes for one child a yes for the table of both families, on purpose.)

The letter (`apps/server/src/services/approval-texts.ts`) and rule 2 of the community rules get the same words from us.
**Repaired** 11:29 (`knowFirst` and `cheer` in `approvals.ts`). First what the yes opens, then the condition: the last sentence before *Yes* and *No* is the one to act on, as in the letter. A trade keeps the short sentence, because that friend was answered for before.
On 320 x 568 with letters of 1.3 and more a grown-up scrolls to the answers and has read everything on the way.

**Seen from outside** (2026-12-30-a, 13:24 UTC): **your next step is done for Android.** `phone -g "together-"` took all six pictures in the real Android app (native build of 12:57 UTC, look `phone-mya5ntxd`, every one looked at): the two tables, the open table with both hands and their Brumigos, the two questions to the grown-ups with who moves to whom. Everything stands as in the browser, nothing is cut, no complaint of the app.
The same for the iPhone needs a free Mac of GitHub, and they are rare today (one was free from 12:51 to 13:12 UTC). It is not worth waiting for: whoever plays it next can begin.

**Seen from outside** (2026-12-30-a, 15:10 UTC): since 14:58 UTC the server wants a confirmed address for **every** answer to a question of a child, a no as well (it is the last word, and the parent who is really there could not take it back; journal of 2026-12-30-a). `features/trades/Question.tsx:99` shows the way to the letter already. Only the comment in line 103 speaks of the yes alone.
