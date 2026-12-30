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
5. Play it with twenty model families who are new on its first day: `npm run simulate -- --festival=<id>`. It takes seconds, says in which outing each quest is done, and
   is red when the whole path needs more than three walks.
6. Look at it at any date: with the button of the festival in the test tab of `npm run dev` (left edge).
7. `npm run simulate` is the judge. It plays every yearly festival, because its families begin on different days of the year.

## Without a release

Operators can also create a festival in the admin console (*Live → Festivals*) with creatures that are already in the app. It is stored as live configuration, needs a
second person's approval and reaches the phones within minutes.
