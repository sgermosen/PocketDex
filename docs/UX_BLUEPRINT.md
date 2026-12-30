# UX blueprint

What every screen is for, what it shows and how it feels. Names in `code` are screen ids from
[`apps/mobile/src/contracts/nav.ts`](../apps/mobile/src/contracts/nav.ts). Texts are examples of the tone.

## 1. Rules for every screen

1. **One screen, one question.** The child always sees one big next step (at least 72 dp high, bottom centre, reachable with a thumb).
2. **Pictures first.** A child who cannot read finishes every flow. Text is short, set in 17 pt or more (captions under pictures: 15), and can be read aloud.
3. **The world stays visible.** The 3D stage is the background of almost everything; panels are toys lying on it, never full grey pages.
4. **Everything answers.** Each touch: movement within 50 ms, a sound, a tiny haptic. Celebrations last 0.6 to 2 s and can be tapped away.
5. **Two people hold one phone.** When a step is nicer together there is a *second* place to touch, and a quiet line for the grown-up in a
   different colour (a small teacup icon marks it): *"Ask: how can you tell?"*
6. **Mistakes are soft.** Nothing turns red, nothing buzzes angrily. *"Almost. Look at its ears."*
7. **Kind stops.** There is always a way home: Home, Later, Not now. Closing the app is never a loss.
8. **Calm mode, big buttons, left hand, big text, colour blindness:** every flow works with each of them. Never use colour alone.
9. **Grown-up places look different:** calm paper, smaller type, no mascots shouting, exact words, real prices.

## 2. The map of the app

```
welcome ──► globe ◄──────────────► tabs: garden · album · [globe] · saga · family
              │                                              (big round globe in the middle)
              ├─ handshake ─► walking ─► encounter ─► true colours ─► globe
              ├─ ways (sheet) · quests (sheet) · festival · bag (sheet)
              └─ campfire ─► story · "Home" ─► good-night screen ─► globe

garden ─► creature ─► glowUp · photo      saga ─► story · stage ─► match / coop      family ─► friends · trades · gifts · parents
album ─► species                          garden ─► shop · wardrobe          parents ─► placeGlobe · safety · report · approvals · familyStore · account · pairPhone

keeper medallion, top left ─► settings (sheet) ─► wardrobe · legal · credits · parents
```

## 3. First run · `welcome`

| Beat | On screen | Detail |
|---|---|---|
| 1 | Dark attic. A lantern on a table, dust in a moonbeam. A drawn hand slides over the wick | Tap or swipe: spark, spark, flame. Wick yawns: *"Oh! Hello. Did you two wake me?"* The round button in the corner changes the language |
| 2 | Four picture cards: *Who is playing?* | little, kid, tween, grown-up. Decides texts, tempo and defaults. No birthday. Below them two small ways: *We already play* joins the family of another phone, *What we remember* is our letter about data for children |
| 3 | The keeper on a turntable | Body, skin, hair, hair colour, glasses/hearing aid/wheelchair, favourite colour. Dice for a surprise. The name is a **generated** nickname with a dice button, never typed |
| 4 | Nana Mira takes a snow globe from the shelf | Four lines of story, Count Hurry rushes through the picture and loses a watch |
| 5 | Three misted little creatures on cushions: *Who comes with you?* | Fortling, Plumpo, Dozibel. Tap: it shows itself for a second and its moment is told |
| 6 | The first meeting, as a rehearsal | All beats of a real one (see 6) at the pace of the smallest. The soft spot glows softly, the ribbon is half as strict as for the smallest, and no rule counts anything: every answer is fine. Ends with true colours and the first sticker |
| 7 | The door opens, light from outside: *"Shall we go for a walk?"* | Three pictures: eyes up, hand in hand at the street, stand still to play. **Let's go!** leads to `handshake`. "Not today" leads to the garden. While the globe of a child sleeps nobody is asked: in the evening one button *Good night*, before breakfast *To the garden*. While the moon covers the sun nobody says "eyes up": only the sentence about the glasses and *To the garden* |

After the first outing a small envelope for the grown-up appears: place the globe, protect the progress with a family account, daily minutes. Everything works
without it.

## 4. The globe · `globe`

The neighbourhood as a snow globe: soft hills, toy houses with lit windows, bright paths. The keeper in the lower third, looking where the phone looks.

- **Top left:** keeper medallion with level ring. **Top right:** Light (lantern that fills) and buttons. Nothing else.
- **Edge of the thumb** (right, or left for the left hand; on a low screen in a row), from below: how we walk (only on a walk), bag, quests (scroll with a ribbon), festival (only while there is one), and after the first walk the letter for the grown-up, once.
- **Outing ribbon** under the top row: a little sun moves from left to right, with the metres of today's walk. No countdown digits. At its end burns the campfire: the way home, at any moment.
- **Creatures** peek out within 85 m. Nobody says yet how they feel: that is the first question of the meeting. Within reach (45 m, or anywhere for personal ones) it waves, and a big
  round **Say hello** button appears. The game asks to stand still first when the phone is moving.
- **Wells** glow when they are awake. Touch: the bucket comes up, things fly into the bag.
- **How shall we walk?** (`ways`, the lowest round button, or a touch on the keeper): with steps, from the sofa, live map (only where a grown-up has allowed it, never for a child). Each with one honest sentence.
- **Too fast?** *"We wait until you walk again. Never play while riding or driving."* The map sleeps.
- **No outing yet:** it is evening, and the globe stands on its table. Everybody sees it from outside: under the glass is a little world made of the things of this globe, with a lit house, a path and the gate, and the friend of the
  family snores in front of the door. A finger on the glass rocks it, the light in the windows swells and flakes whirl; a finger on the friend wakes it for a moment; the gate opens `saga`. One button: **Start our walk** → `handshake`. Afterwards the
  camera flies through the glass, the little world folds into the ground and the real streets come out of it. Calm eyes see mist that comes and goes instead.
- **On our table** (round button with a table, only while the globe sleeps, not when the grown-ups have closed for today, and only on phones that can do it): the own globe stands as a small snow globe on the kitchen table or the carpet, with the real
  streets in it. A finger on the glass lets it snow for three seconds. No people, no creatures, no reward, no picture of it. While the camera is open only Wick and **Close the camera** are there; "back" closes the camera first.
- **Sunset:** the sky turns orange, Wick: *"Time to walk home. The light comes with us."* → **To the campfire**. A smaller button gives *15 more minutes*, once in a walk, after a grown-up has agreed. In the quiet hours and after a full day it is not there.

## 5. `handshake` and `campfire`

- **Handshake:** two thumb places, one big, one small. Hold both for three heartbeats; the phone beats like a heart; light runs from both thumbs into the lantern.
  Alone is fine: *"I walk alone today"* (hidden when the grown-up made the handshake compulsory). At the lower edge one quiet line for the grown-up, when there is something to know: about once a week the weather, before sunset and in the dark the evening, below 15 % the battery.
- **Campfire:** night, fire, today's friends sit around it. Cards that can be swiped: our steps ("as long as 14 buses"), new friends, one question to
  talk about, a story (only when one was earned that nobody has heard yet), a small thank-you. Then one big button: **Home**. It dims the lantern:
  *"Good night, phone."* No "one more".

## 6. `encounter`

Full screen, creature in the middle, everything else at the edges. Music gets its second layer.

1. **Meet.** Mist rolls in, something giggles. *"Somebody is in there."* Round button in the upper corner for the real room (AR), only when possible, until the ribbon. In front of the camera the same corner closes it, in every beat until the end; no beat goes on before there is a floor.
2. **Feel.** Three big faces with one word each. The creature acts its feeling. Wrong face: Wick gives a hint, that face lies down. Only the first guess counts: when it is right, the Mist gets a little thinner. Nobody is told that a hint has cost anything. Grown-up line: *"How can you tell?"*
3. **Soothe.** Three charms as toys (a cocoa mug, a paper boat, a flower...), five for explorers. The hint is the reason why something helps: *"Even a cocoa cow dreams of a green meadow."* The smallest hear it at once and see the right toy glow, the others after a while, and explorers when they touch the lamp. A treat may be added from a small tray.
   Then the mini game of its feeling (14 to 20 s, one gesture, one sentence, one picture of the gesture). Result: charm lights circle the creature, Mist rolls away. Its
   gauge is the Mist itself plus a small lantern row for the rounds, no numbers for children under seven.
4. **Ribbon.** The shape glows on the glass, the finger draws light. **Duet:** two halves, two fingers. Too wobbly: *"Lovely. Once more, slowly."*
5. **True colours.** One second of silence. The ribbon closes, the Mist bursts into sparks, colours run over the creature, it laughs and does its trick. The name appears
   as a stitched label. Card: its moment, then the question for both of you (**We talked about it**). A new one: the sticker flies into the album.
6. **It wanders off** (only when rounds are used up): *"It needs a little walk. 150 metres, and it will wait for you."*

Whoever walks on hears *"First we stand still. Then we play."*, and nothing asks for a hand until everybody stands. **Later** is always there, and the friend waits. After both, half a game
and half a ribbon are still there.

## 7. Collection

- `album`: a real book. Eight globes and one festival part, spreads of eight round stickers; unknown ones are silver-blue shapes with a clue where to look. Page corners can be dragged.
  Header: how many friends, never a percentage in red.
- `species`: left the sticker, right its moment, mischief, gift, element, two soft spots with their reason ("Cocoa needs a marshmallow"), ribbon, favourite treat, when and
  where, Glow-Up family as stickers, question to talk about.
- `creature`: on a podium, turn with a finger, tap for its trick. Hearts, level, treats tray (drag to its mouth or tap), **Glow-Up** when ready with every requirement as a
  picture, buddy, team, nickname (chosen from lists for children), favourite, show in our room, send home to the garden of memories (asks once, explains).
- `glowUp`: lights go down, all hearts fly in, the wrapping light, the shape changes, a new face. Never skipped by accident, can be tapped away afterwards.

## 8. Garden and goods

- `garden`: a living meadow with everybody. Camera by drag and pinch. Three dream pots with a sprout that shows progress in metres ("another 400 m"). Doors: Nana's stall
  (`shop`), wardrobe, photo spot.
- `bag`: a cloth bag, things sorted by what they do. Each with a picture sentence and **Use** when it makes sense now.
- `shop`: Nana's market stall. Four shelves, prices in buttons only. Nothing rotates, nothing runs out, no "new!" dots. When there are too few buttons: *"24 more buttons. A walk brings some."*
- `wardrobe`: keeper on the turntable, seven drawers, locked things tell where they come from.
- `photo`: up to three friends in the real room or in front of a globe (two tiles at the top, on a low screen one round button in the upper corner, only when the phone can do it; the camera opens only with **Open the camera**); frame stickers; saving only after the grown-up question.

## 9. Saga · `saga`, `stage`, `match`, `coop`, `story`

- `saga`: on top a shelf with eight snow globes (locked ones sleep under cloth), below the path of the current one with 12 stops in its scenery. Only the next three
  stops are visible, the rest lies in Mist. Stars are sewing buttons.
- `stage`: a postcard with the goals as pictures and progress, bonus goals, reward, story lines, and **Let's go** (to the place of the first open goal: globe or garden) or **Cheer-Off**.
- `match`: see [GAME_DESIGN section 10](GAME_DESIGN.md#10-cheer-offs). Own team in front left, guest at the back right. Three toys: Cheer, Special, more (swap, snack). A closing ring
  asks for the tap; a paper fan shows how much the wind was hugged. A tired guest sits down with a smile. Defeat: *"They are not tired yet. Dozibel would love to help."*
- `coop`: a table with four chairs. Host shows a code of four pictures plus letters. The others touch the same four pictures, nobody types. Everybody picks three friends and says **Ready**. Only the host starts. In play the faces of the others stand small at the edge and hop when their friends cheer; while the own friends rest, twelve picture messages take the place of the toys. Nobody is counted, and nobody is told that others wait.
- `story`: characters in front of the scenery, one bubble at a time, tap to go on, read aloud. Never more than six bubbles. A story that is one bubble long is told on the card of the campfire itself.

## 10. Together · `family`, `friends`, `trades`, `gifts`, `festival`, `quests`

- `family`: the kitchen table with every member's keeper. In the middle the family jar: everybody's metres or helped creatures fill it together, and it waits until it is full. Buttons: gift, trade, Cheer-Off, friends.
  A guest sees the table with empty chairs and an envelope for the grown-up. On the phone of a child one quiet line says what its grown-ups can see. The teacup beside the name of the family leads to `parents`.
- `gifts`: a sheet. A paper parcel that waits must be shaken twice, or touched twice, and only then says what is in it. When none is left: choose somebody, one of twelve picture messages, perhaps a treat out of
  the own bag. One parcel a day for each person, and that is said before anything is packed.
- `trades`: one table on two phones, two hands with a creature each, the own one below, both creatures equally large. Steps as four lights: show, answer, both nod, grown-up nods. No value, no "good deal" sign. A level that the new keeper cannot lead is shown as it arrives (*Level 7 with you*), and said again before the nod. A grown-up who trades with a child of the own family finds the question right there.
  One big step, and beside it *Not this time*: as large, always there, without a reason. A nod asks once more and tells the whole truth: the name stays behind, and the page in the album stays here.
- `friends`: the own card with a code of eight characters that another phone can look at, picture of who asks, waiting for the grown-ups (a small teacup at the face). No search, no list of strangers. On the phone of a grown-up a yes first asks for the grown-up. A grown-up sees the
  friends of every child here and can end each of them.
- `festival`: a poster on the wall, printed for exactly this festival, with its little story, the dates and a large stamp *"Comes back every year"*. Below a path of five tasks, all of them open from the first day, one card for the one
  that was touched, and a gate in which somebody waits as a shadow. It opens after the last present. Then its other creatures. It unrolls once in every year. Between two festivals the poster of the next one hangs there, and nothing is asked.
- `quests`: three that wait, one for two, the button card with its three stitches, the family one. A small arrow swaps one that does not fit. Done ones ring like a small bell. No clock and no word like "today".

## 11. Grown-ups · `parents` and everything behind it

Opened by the teacup in the corner of `family` and `settings`; asks for the face, finger or code of the phone; in the profile of a child, and on a phone
without a lock, for the answer to a multiplication.

- `parents`: one card per child (minutes and metres of today, number of talks, one question for tonight), things to approve, and doors to the rest. On top: *"Last walk: Sunday"*. No red numbers.
  Below the doors, only for the profile of a grown-up: *Remind me of a walk*, off at first. A sheet with one or two days, an hour and the sentence that the phone will say; after four times without the game it is silent.
  *Done, give the phone back* at the bottom. Whoever leaves the last of these pages in any way locks the door behind them: the next one is asked again.
- `placeGlobe`: map with a dome. *Here, where we are* (one position, stays on this phone) or choose a town from a list that is inside the app. The dome stands still in the middle and the map moves below it, so
  no thumb covers the place that is being chosen; four arrows do the same. Radius slider 200-2000 m with walking time; where the globe ends earlier for a child, the map says so at that line. The globe can be placed while the streets are still on their way.
  *Show the code* and *Copy from another phone*: the place goes from screen to camera, never through the network. *Take the globe away* at the bottom.
- `safety`: per player: minutes, quiet hours, radius, handshake, trading, ways to move, gentle mode; for the whole family: purchases and their limit. Every rule says in one sentence what it does, exactly as it is set now, and counts at once.
  The page of a child has no live map, not even a grey one. On its own phone a child reads its rules without a question at the door, and can change nothing.
- `report`: one player, 7 or 30 days: metres, minutes on outings, Brumigos helped, talks, and a bar for every day that says its numbers when it is touched. One suggestion, never a grade, no goal and no average.
- `approvals`: one card for each question: who, what, with whom, for a trade both creatures, and yes or no in the same size. No *yes to all*. What was answered stays in its place until the page is left.
- `familyStore`: only here real prices. Cap of the month on top. Every offer says what it is **not** ("does not make anybody stronger").
- `account`: create, sign in, phones that are signed in, export, delete. Whoever has forgotten the password gets the letter also on the page that deletes a child or the account: first it says that a new password signs out all their phones.
  Whoever comes back with it is asked *Sign in with the new password?*, because the rooms may be closed by then, and stands on the same page again.
- `pairPhone` / `joinFamily`: both phones ask the same question with the same two pictures: *Who will play here?* A new child needs an age, a name and a face from two dice, and a real yes: two empty boxes, two answers that look the
  same. Then the phone of the grown-up shows a code for ten minutes, as a picture and in eight letters. The other one reads it, or somebody types it; both people compare it once more, and only a touch joins. What was found on that phone comes
  along. The first phone notices by itself who has sat down. Another grown-up may do everything afterwards, so before that code whoever invites says the own password. Before the first child our letter has to be opened, in another app, and by then the rooms of the grown-ups may be closed: whoever comes back is asked *Go on with the other phone?*

## 12. Empty, waiting, broken

| State | What we show |
|---|---|
| No network | Nothing: what we do in the game waits in the phone and goes out later. Only what needs an answer from the server (gift, trade, account) says so: *"The postman is asleep"*, and **Try again** |
| No position (live map) | *"The map cannot see where we are."* The big button is **Count steps**, because steps need no place. Below it *Ask once more*, or the settings of the phone when it does not ask again |
| No steps | *"I cannot feel your steps."* **Ask once more** and *From the sofa*, or **From the sofa** and the settings of the phone |
| Creature pack missing | Silver-blue shape and a small ribbon that fills while it loads |
| Something went wrong | Wick with a bandage: *"I tripped. Again?"* + a code for the grown-up |

## 13. For everybody · `settings`, `legal`, `credits`

The keeper medallion leads there from every place that has one, because *louder*, *calmer* and *read to me* cannot wait behind a menu. It is the page of the child as much as of the grown-up: **no word about money**, and no way
to a price.

- `settings`: who I am (another name with the dice, the old one comes back; clothes; *How much help?*) · sound · comfortable · language · good to know · for grown-ups · *Something is broken?* One sentence per line says what it
  really does. A touch on the words reads them out, the switch beside them changes it. Everything counts at once. The switches stay on this phone;
  name, help and language belong to the player. What the phone itself asks for (less motion) is on, and the page says why.
- *How much help?*: Wick asks, with three answers and three, one or a sleeping flame. None is called easy, and none is better.
- `legal`: one text of `docs/legal`, word for word, in each language of the game no matter which one is spoken here, and the next text opens in the one that was chosen. *What we know about you* is made for children: eight cards, each with a picture and one sentence of Wick. *Purchases and
  refunds* asks for a grown-up first.
- `credits`: whose maps, towns, letters and tools are inside, each with its licence. It needs no network. Links ask for a grown-up.
