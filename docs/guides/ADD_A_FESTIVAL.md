# Add a festival

A festival is a yearly window with four creatures that only come then and a path of five tasks. Reference:
[`festivals/home-lights.ts`](../../packages/content/src/festivals/home-lights.ts).

## Rules

- About a *feeling* or the *sky*, never about a religion or one country, and right for both halves of the Earth.
- Two to four weeks long. Finishable in three walks. Comes back every year, so nobody misses anything forever.
- Four creatures: a family of two, a single, a legend. Five quests with `order` 1 to 5; the fifth one ends with `{ type: 'meet', speciesId: '<legend>' }`.
- Rewards are things to wear, treats or story. Nothing that makes stronger.
- The app shows the dates in words. Your texts never hurry anybody: no countdown, no "last chance".
- Walking quests name no distance: the goal is fitted to the age of the player and the app shows it.

## Steps

1. Copy the reference file to `festivals/<id>.ts`. Album numbers continue after the last one (`npm run content:check` prints it).
2. Set `window: { start: 'MM-DD', end: 'MM-DD' }` for every year, or `{ from, to }` with full dates for a single time.
3. Add it to `festivalModules` in [`festivals/index.ts`](../../packages/content/src/festivals/index.ts).
4. Four toy recipes in `looks/creatures/`, see [ADD_A_CREATURE](ADD_A_CREATURE.md).
5. Print its poster, see [below](#the-poster).
6. Play it with twenty model families who are new on its first day: `npm run simulate -- --festival=<id>`. It takes seconds, says in which outing each quest is done, and
   is red when the whole path needs more than three walks.
7. Look at it at any date: with the button of the festival in the test tab of `npm run dev` (left edge).
8. `npm run simulate` is the judge. It plays every yearly festival, because its families begin on different days of the year.

## The poster

The app hangs up a poster that was printed for exactly this festival. A child of five has to point at it from the other side of the room and say what it is about. The picture is data like an icon, drawn in
`apps/mobile/src/features/festival/prints/<id>.ts`; reference: [`ice-pop-parade.ts`](../../apps/mobile/src/features/festival/prints/ice-pop-parade.ts).

- **One large thing in the middle, one small story around it.** The sheet is 320 points wide and 270 high; the lowest 30 lie under the ribbon with the tagline.
- **Few inks:** flat colours a hair beside a dark line (`press.ts` does it), rays, screen dots, short cuts of the gouge. No gradients. `inks.key` is the ink of the line, the name and the ribbon: at least 7 : 1 on the paper.
- **It lives a little:** parts that move are `layers` with a `life` of their own (sway, flicker, bob, hop, turn, twinkle, stream, pass, rise). The rest stands still, and in calm mode everything does.
  `pass` is for something short, such as a drop: the next one follows close behind it. What is long, such as steam, takes `rise`, one layer for each wisp: two that cross each other look like a rope.
- **People** come from `people.ts`: every colour of skin and hair, every age, and nobody is only watching.
- What comes in from outside, such as an arm or the stick of a flag, goes through `inside(SKY, …)`: then it ends where the print ends. A test finds every arm that stops in mid-air.
- Two small ornaments for the edge in `prints/edge.ts`, and one line in `prints/index.ts`. `festival-print.test.ts` is red until both are there.
- The name is set in wooden letters by itself (`type/headline.ts`). A letter that was never cut comes from `node tools/letters.mjs`; without it the name is written like any other title.

`npm run e2e -- festival -g "all twelve"` puts a picture of every poster into `.shots/festival`. Look at them in both languages. Beside all the others of the year it hangs in the gallery, where you see at once whether it looks like one of
them: `__game.nav.push('gallery', { page: 'posters' })`. `npm run look -- phone -g posters` shows that wall in the real Android app, `iphone` in the other one.

## Without a release

Operators can also create a festival in the admin console (*Live → Festivals*), or change a shipped one. A new one has a name, days, colours, quests and a bonus, but no creatures of
its own: they always come with an update of the app. It is stored as live configuration and reaches every open phone with an account within a minute; a guest's phone asks when the
app comes to the front, at most once an hour. Its poster gets a general print: the icon of the festival in front of rays, in its own colours.

One editor publishes it alone, so it cannot give away anything large. Page and server refuse everything else in the same words:

- All its quests together give at most what one person of the team may give to a player alone (`BALANCE.support`: 10 things and looks, 500 buttons). No Keeper Pass, no dream pot, no look
  that families pay for. The creatures of a shipped festival only come to meet or to grow, each of them once.
- One walk counts for every festival of the day. So changed ones that share a day give that much together. Those that are as shipped take no room.

**To take a festival back while it is on, switch it off.** Families then get what they have finished. If you delete it, those presents are lost.

Not everybody has the newest version of the app, and the console does not know who has which. An older one leaves out a creature that it does not know, shows a small light for
a kind of task and a parcel for a thing, and what somebody has earned waits under its name until the update. So nothing is lost, but it is nicer to give away what is new when
most phones know it.
