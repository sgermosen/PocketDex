/** The family Cheer-Off: every player on the own phone, at one table. Phones find each other by touching four pictures. */

import { content } from '@game/content';
import type { Match, MatchEvent, PartyMember } from '@game/core';
import { autoAction, createMatch, DEFAULT_AVATAR, playMatch } from '@game/core';
import { addKid, becomeFriends, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM } from './support/journey.ts';
import { goOn, stopTime, takeTime } from './support/meet.ts';

const mark = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true });
const PICTURE = (sign: string) => `sign-${sign}`;
const THREE = ['fortling', 'plumpo', 'snoozle'];

const toCoop = async (game: Game, stage?: string): Promise<void> => {
  await game.do((g, stage) => g.nav.push('coop', stage ? { stage } : undefined), stage);
  await game.at('coop');
};
/** Notes about new friends lie over everything for a moment. */
const notesAreGone = (game: Game) =>
  expect(game.page.getByText(/moves into your garden|^Done: /)).toHaveCount(0, { timeout: 40_000 });
const big = (game: Game) => game.do((g) => g.stores.device.getState().change({ bigButtons: true }));

/** A grown-up with an account who stands right in front of the first Cheer-Off. */
async function grownUp(
  game: Game,
  friends = STRONG_TEAM,
  grown: { level: number; hearts: number } = STRONG,
): Promise<void> {
  await game.open({ age: 'adult' });
  await makeFriends(game, friends, grown);
  await goToStage(game, 'ch-04', { ready: true });
  await signUp(game);
  await notesAreGone(game);
}
type AnotherPhone = (options?: { age?: 'kid' | 'adult' }) => Promise<Game>;
/** A child of this family with friends of its own. */
async function child(mum: Game, anotherPhone: AnotherPhone): Promise<Game> {
  const kid = await anotherPhone({ age: 'kid' });
  await makeFriends(kid, STRONG_TEAM, STRONG);
  await pair(kid, await addKid(mum));
  await notesAreGone(kid);
  return kid;
}
async function layTable(host: Game, stage?: string): Promise<string> {
  await toCoop(host, stage);
  await mark(host, 'lay-table').click();
  await expect(mark(host, 'table-code')).toBeVisible();
  return host.do((g) => g.stores.party.getState().code!);
}
/** As a child does it: four pictures, and nothing to type. */
async function touchCode(game: Game, code: string): Promise<void> {
  await mark(game, 'know-code').click();
  await touchSigns(game, code);
}
async function touchSigns(game: Game, code: string): Promise<void> {
  for (const sign of code) await mark(game, PICTURE(sign)).click();
}
async function everybodyReady(host: Game, ...others: Game[]): Promise<void> {
  for (const game of [host, ...others]) await mark(game, 'coop-ready').click();
  await mark(host, 'coop-start').click();
  for (const game of [host, ...others]) await expect(mark(game, 'coop-play')).toBeVisible();
}
const over = async (game: Game): Promise<string | null> => {
  for (const end of ['won', 'lost', 'over']) if (await mark(game, `coop-${end}`).count()) return end;
  return null;
};
/** In one look: a toy may go in the moment between two questions, and then nobody shall wait for it. */
const touchNow = (game: Game, id: string): Promise<boolean> =>
  mark(game, id).evaluateAll((toys) => {
    const toy = toys.find((one) => one.getAttribute('aria-disabled') !== 'true' && !one.hasAttribute('disabled'));
    if (toy) (toy as HTMLElement).click();
    return !!toy;
  });
/** What a finger does next: hug, the special when it glows, otherwise cheer. */
async function touchSomething(game: Game): Promise<boolean> {
  for (const id of ['match-guard', 'match-special', 'match-cheer']) if (await touchNow(game, id)) return true;
  return false;
}
/** Everybody touches what glows, until everybody has the last card. */
async function playToTheEnd(...games: Game[]): Promise<Array<string | null>> {
  for (let step = 0; step < 600; step++) {
    const ends = await Promise.all(games.map(over));
    if (ends.every(Boolean)) return ends;
    await Promise.all(games.map((game, i) => (ends[i] ? null : touchSomething(game))));
    await games[0]!.page.waitForTimeout(80);
  }
  throw new Error('The Cheer-Off does not end');
}

test('whoever plays without an account sees the table and who can help', async ({ game }) => {
  await game.open({ age: 'kid' });
  await toCoop(game);
  await expect(mark(game, 'coop-guest')).toBeVisible();
  await expect(mark(game, 'coop-alone')).toHaveCount(0);
  await game.picture('guest', { also: ['small', 'tablet'] });
  // a child has to fetch somebody first
  await mark(game, 'coop-account').click();
  await expect(mark(game, 'grown-up-question')).toBeVisible();
});

test('two phones find each other by four pictures, win, and each gets what belongs to it', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(300_000);
  await grownUp(mum);
  const kid = await child(mum, anotherPhone);
  await toCoop(mum, 'ch-04');
  await expect(mark(mum, 'lay-table')).toBeVisible();
  await mum.picture('door', { also: ['small', 'tablet'] });
  await mark(mum, 'lay-table').click();
  await expect(mark(mum, 'table-code')).toBeVisible();
  await expect(mark(mum, 'my-team')).toBeVisible();
  await mum.picture('table-alone', { also: ['small', 'tablet'] });
  const code = await mum.do((g) => g.stores.party.getState().code!);

  await toCoop(kid);
  await mark(kid, 'know-code').click();
  await touchSigns(kid, code.slice(0, 2));
  await kid.picture('pad', { also: ['small', 'tablet'] });
  await mark(kid, 'sign-back').click();
  await touchSigns(kid, code.slice(1));
  await expect(mark(kid, 'coop-table')).toBeVisible();
  await expect(mark(kid, 'guests-ch-04')).toBeVisible();
  await kid.picture('table-child', { also: ['small'] });

  // a friend may change places while everybody waits, and then this one is not ready any more
  await mark(kid, 'coop-ready').click();
  await expect(mark(kid, 'coop-ready-words')).toBeVisible();
  await mark(kid, 'change-team').click();
  await expect(mark(kid, 'match-team')).toBeVisible();
  await kid.picture('team', { also: ['small'] });
  await mark(kid, 'match-seat-soxolo').click();
  await mark(kid, 'team-chosen').click();
  await expect(mark(kid, 'coop-ready')).toBeVisible();

  await mark(mum, 'coop-ready').click();
  await expect(mark(mum, 'coop-start')).toHaveCount(0);
  await mark(kid, 'coop-ready').click();
  await expect(mark(mum, 'coop-start')).toBeVisible();
  await mum.picture('ready-host', { also: ['small', 'tablet'] });
  await kid.picture('ready-child', { also: ['small'] });
  await big(mum);
  await big(kid);
  await mark(mum, 'coop-start').click();
  await expect(mark(mum, 'coop-play')).toBeVisible();
  await expect(mark(kid, 'coop-play')).toBeVisible();
  await mum.picture('play-two');
  await expect(await playToTheEnd(mum, kid)).toEqual(['won', 'won']);

  await expect(mark(mum, 'thanks-stage').or(mark(mum, 'thanks-step'))).toBeVisible({ timeout: 15_000 });
  await expect(mark(kid, 'thanks-helped')).toBeVisible({ timeout: 15_000 });
  await mum.picture('won-host', { also: ['small', 'tablet'] });
  await kid.picture('won-child', { also: ['small'] });
  expect(await kid.do((g) => g.state().player.stats.together)).toBe(1);

  // once more together: nobody has to touch the pictures again
  await mark(kid, 'coop-again').click();
  await mark(mum, 'coop-again').click();
  await expect(mark(kid, 'guests-ch-04')).toBeVisible();
  await expect(mark(mum, 'coop-ready')).toBeVisible();
  // whoever gets up says so, and the others stay
  await mum.do((g) => g.nav.back());
  await expect(mum.text('Leave the table?')).toBeVisible();
  await mum.picture('leave', { also: ['small'] });
  await mum.tap('Leave');
  await expect.poll(() => kid.do((g) => g.stores.party.getState().members.length)).toBe(1);
  expect(await kid.do((g) => g.stores.party.getState().members[0]!.host)).toBe(true);
  // now the child is the host, and has no Cheer-Off of its own yet
  await expect(kid.text('Whoever has a Cheer-Off open lays the table.')).toBeVisible();
  await expect(mark(kid, 'coop-ready')).toHaveCount(0);
  await kid.picture('host-without', { also: ['small'] });
});

test('a closed app, a tunnel and somebody who gets up do not end it', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(300_000);
  await grownUp(mum);
  const kid = await child(mum, anotherPhone);
  const code = await layTable(mum);
  await toCoop(kid);
  await touchCode(kid, code);
  await big(mum);
  await big(kid);
  await everybodyReady(mum, kid);
  await expect.poll(() => touchSomething(kid), { timeout: 20_000 }).toBe(true);

  await kid.reopen();
  await expect.poll(() => kid.do((g) => g.stores.party.getState().code)).toBe(code);
  await toCoop(kid);
  await expect(mark(kid, 'coop-play')).toBeVisible();

  await kid.do((g) => g.offline(true));
  await expect(kid.text('Wick is looking for the line...')).toBeVisible({ timeout: 10_000 });
  await kid.picture('tunnel', { also: ['small'], languages: ['en'] });
  await kid.do((g) => g.offline(false));
  await expect(mark(kid, 'coop-play')).toBeVisible();
  await expect.poll(() => touchSomething(kid), { timeout: 30_000 }).toBe(true);
  expect(await over(mum)).toBeNull();

  // the child has to go: the guests are as happy with one table neighbour less
  await kid.do((g) => g.nav.back());
  await kid.tap('Leave');
  await expect.poll(() => kid.do((g) => g.state().screen)).not.toBe('coop');
  expect(await playToTheEnd(mum)).toEqual(['won']);
  await mark(mum, 'coop-done').click();
  await expect.poll(() => mum.do((g) => g.state().screen)).not.toBe('coop');
  expect(await mum.do((g) => g.stores.party.getState().code)).toBeNull();
});

test('a wrong code, a stranger, and no line', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(240_000);
  await grownUp(mum);
  const code = await layTable(mum);
  const stranger = await anotherPhone({ age: 'adult' });
  await makeFriends(stranger, THREE);
  await signUp(stranger);
  await notesAreGone(stranger);
  await toCoop(stranger);
  await touchCode(stranger, code === 'BBBB' ? 'CCCC' : 'BBBB');
  await expect(stranger.text('Nobody has these pictures. Look at them once more.')).toBeVisible();
  await stranger.picture('wrong-code', { also: ['small'] });
  await touchSigns(stranger, code);
  await expect(stranger.text(/Only family and friends sit at this table/)).toBeVisible();
  await stranger.picture('stranger', { also: ['small'] });
  expect(await mum.do((g) => g.stores.party.getState().members.length)).toBe(1);

  // the same pictures, and now they are friends
  await becomeFriends(mum, stranger);
  await touchSigns(stranger, code);
  await expect(mark(stranger, 'coop-table')).toBeVisible();
  await stranger.do((g) => g.stores.party.getState().leave());
  await expect(mark(stranger, 'coop-door')).toBeVisible();

  await stranger.do((g) => g.offline(true));
  await expect(stranger.text('This needs a connection. Alone it works without one.')).toBeVisible({ timeout: 15_000 });
  await stranger.picture('door-no-line', { also: ['small'] });
  await stranger.do((g) => g.offline(false));
  await expect(mark(stranger, 'lay-table')).toBeEnabled({ timeout: 30_000 });
});

/** Four people whose names are as long as names can be. Nobody of them exists: only this phone sees them. */
const LONG = ['Marshmallow Hedgehog 88', 'Sprinkling Dragonfly 74', 'Whispering Salamander 9'];
const LOOKS = ['#7cc6e8', '#a5d06b', '#d79ae0'];
async function fourChairs(
  game: Game,
  {
    stage = 'ch-04',
    match,
    ready = [],
    emotes = true,
  }: { stage?: string; match?: Match | undefined; ready?: number[]; emotes?: boolean } = {},
): Promise<string> {
  const me = await game.do((g) => g.state().session.playerId!);
  const others = LONG.map((nickname, i) => ({
    playerId: `them-${i}`,
    nickname,
    avatar: { ...DEFAULT_AVATAR, color: LOOKS[i]! },
    level: 7,
    host: false,
  }));
  await game.do(
    (g, { others, stage, match, ready, emotes }) => {
      const { party } = g.stores;
      const [mine] = party.getState().members;
      const members = [{ ...mine!, nickname: 'Butterscotch Woodpecker 100'.slice(0, 22) }, ...others] as PartyMember[];
      party.setState({
        members,
        coop: {
          stage,
          ready: ready.map((seat) => members[seat]!.playerId),
          lane: 0,
          match: match ?? null,
          events: [],
          result: null,
        },
      });
      if (emotes)
        party.setState({
          emotes: [{ from: 'them-1', id: 'cheer', at: g.now() }],
        } as unknown as Parameters<typeof party.setState>[0]);
    },
    { others, stage, match, ready, emotes },
  );
  return me;
}
const lanes = (me: string, uids: readonly string[]) =>
  [me, 'them-0', 'them-1', 'them-2'].map((playerId, lane) => ({
    playerId,
    name: playerId,
    snacks: 2,
    team: THREE.map((speciesId, i) => ({
      uid: lane ? `u-${lane}-${i}` : uids[i]!,
      speciesId: lane ? THREE[(i + lane) % 3]! : speciesId,
      level: 9,
      hearts: 1,
    })),
  }));

/** What the server says while the other three cheer, until the first guest sits down. */
function untilMoved(start: Match): Array<{ match: Match; events: MatchEvent[] }> {
  const steps: Array<{ match: Match; events: MatchEvent[] }> = [];
  let match = start;
  for (let turn = 0; turn < 200; turn++) {
    const lane = 1 + (turn % 3);
    const action = autoAction(match, lane);
    const step = action && playMatch(match, action);
    if (!step) continue;
    steps.push(step);
    match = step.match;
    if (step.events.some(({ type }) => type === 'foe.next')) return steps;
  }
  throw new Error('nobody has moved the guest');
}

test('four chairs with long names', async ({ game }) => {
  test.setTimeout(300_000);
  await grownUp(game, THREE, { level: 9, hearts: 1 });
  await layTable(game);
  await expect(mark(game, 'my-team')).toBeVisible();
  await expect(mark(game, 'coop-ready')).toBeVisible();
  await stopTime(game);
  await fourChairs(game, { ready: [0, 1, 3] });
  await game.picture('four-table', { also: ['small', 'tablet'] });
  await goOn(game);
  await mark(game, 'emotes').click();
  await expect(mark(game, 'emote-tray')).toBeVisible();
  await game.picture('emotes', { also: ['small'] });
  await mark(game, 'emotes').click();

  const uids = await game.do((g) => Object.keys(g.state().player.creatures));
  const me = await game.do((g) => g.state().session.playerId!);
  const { foes } = content.realms[0]!.stages.find(({ id }) => id === 'ch-04')!.match!;
  const match = createMatch({ seed: 7, foes, lanes: lanes(me, uids) }, content);
  await fourChairs(game, { match, ready: [0, 1, 2, 3] });
  await expect(mark(game, 'coop-play')).toBeVisible();
  await expect(mark(game, 'match-cheer')).toBeEnabled({ timeout: 15_000 });
  await stopTime(game);
  await game.do((g) => g.stores.party.setState({ emotes: [{ from: 'them-1', id: 'cheer', at: 1 }] } as never));
  await game.picture('four-play', { also: ['small', 'tablet'] });
  await goOn(game);
  await mark(game, 'emotes').click();
  await game.picture('four-emotes', { also: ['small'] });
  await mark(game, 'emotes').click();

  await takeTime(game, 1);
  await holdTime(game);
  await mark(game, 'match-cheer').click();
  for (let step = 0; step < 50 && !(await mark(game, 'match-ring').count()); step++) await pass(game, 0.2);
  await pass(game, 1);
  await game.picture('four-ring', { also: ['small'] });

  // the others are quicker: the ring opens again, and nobody hears that something was late
  const quicker = untilMoved(match);
  await game.do((g, steps) => {
    const { party } = g.stores;
    for (const step of steps) party.setState({ coop: { ...party.getState().coop!, ...step } });
  }, quicker);
  await expect(mark(game, 'match-ring-opens')).toBeVisible();
  await expect(mark(game, 'match-ring')).toHaveCount(0);
  await game.picture('four-ring-opens', { languages: ['en'] });
});

/** The last word of the server, as this phone hears it. */
const endsWith = (game: Game, won: boolean) =>
  game.do((g, won) => {
    const { party } = g.stores;
    const coop = party.getState().coop!;
    const match = structuredClone(coop.match!);
    match.log++;
    match.status = won ? 'won' : 'lost';
    if (won) {
      match.foe = match.foes.length - 1;
      for (const one of match.foes) Object.assign(one, { resting: true, courage: 0 });
    }
    party.setState({ coop: { ...coop, match, events: [{ type: 'end', won }] } });
  }, won);

test('they are not tired yet, and an end that nobody has seen', async ({ game }) => {
  test.setTimeout(240_000);
  await grownUp(game, [...THREE, 'flaplet'], { level: 9, hearts: 1 });
  await layTable(game);
  await expect(mark(game, 'coop-ready')).toBeVisible();
  const uids = await game.do((g) => Object.keys(g.state().player.creatures));
  const me = await game.do((g) => g.state().session.playerId!);
  const { foes } = content.realms[0]!.stages.find(({ id }) => id === 'ch-04')!.match!;
  const match = createMatch({ seed: 7, foes, lanes: lanes(me, uids) }, content);
  await fourChairs(game, { match, emotes: false });
  await expect(mark(game, 'coop-play')).toBeVisible();
  await endsWith(game, false);
  await expect(mark(game, 'coop-lost')).toBeVisible({ timeout: 20_000 });
  await game.picture('lost', { also: ['small', 'tablet'] });

  await mark(game, 'coop-again').click();
  await expect(mark(game, 'coop-ready')).toBeVisible();
  await fourChairs(game, { match, emotes: false });
  await expect(mark(game, 'coop-play')).toBeVisible();
  // the tunnel has swallowed the end: the server only says that nothing is open any more
  await game.do((g) => g.stores.party.setState({ coop: null }));
  await expect(mark(game, 'coop-over')).toBeVisible();
  await game.picture('over', { also: ['small'] });

  // the guardian of this stage waits outside, because the Cheer-Off was not its last goal
  await mark(game, 'coop-again').click();
  await expect(mark(game, 'coop-ready')).toBeVisible();
  const [globe] = content.realms;
  const def = globe!.stages.find(({ goals }) => goals.some(({ kind }, i) => kind === 'match' && i < goals.length - 1))!;
  const guests = def.match!.foes;
  await fourChairs(game, {
    stage: def.id,
    match: createMatch({ seed: 7, foes: guests, lanes: lanes(me, uids) }, content),
    emotes: false,
  });
  await expect(mark(game, 'coop-play')).toBeVisible();
  await endsWith(game, true);
  await expect(mark(game, 'coop-won')).toBeVisible({ timeout: 20_000 });
  await game.do(
    (g, { realm, stage, goals, bonus }) => {
      const { player } = g.stores.game.getState();
      const here = player.realms[realm]!;
      const progress = { goals, bonus, cleared: false, stars: 0 } as unknown as (typeof here.stages)[string];
      const realms = { ...player.realms, [realm]: { ...here, stages: { ...here.stages, [stage]: progress } } };
      g.stores.game.setState({ player: { ...player, realms } });
    },
    {
      realm: globe!.id,
      stage: def.id,
      goals: def.goals.map((goal) => (goal.kind === 'match' ? 1 : 0)),
      bonus: (def.bonus ?? []).map(() => 0),
    },
  );
  await expect(mark(game, 'thanks-step')).toBeVisible();
  await game.picture('won-step', { also: ['small'] });
  await mark(game, 'coop-done').click();
  await expect.poll(() => game.do((g) => g.state().screen)).not.toBe('coop');
});

test('four friends on their rugs and cushions', async ({ game }) => {
  test.setTimeout(300_000);
  await grownUp(game, THREE, { level: 9, hearts: 1 });
  await layTable(game);
  await expect(mark(game, 'coop-ready')).toBeVisible();
  await game.reopen({ stage: true });
  await expect.poll(() => game.do((g) => g.stores.party.getState().code)).not.toBeNull();
  await toCoop(game);
  await expect(mark(game, 'coop-ready')).toBeVisible();
  const uids = await game.do((g) => Object.keys(g.state().player.creatures));
  const me = await game.do((g) => g.state().session.playerId!);
  const { foes } = content.realms[0]!.stages.find(({ id }) => id === 'ch-04')!.match!;
  await fourChairs(game, { match: createMatch({ seed: 7, foes, lanes: lanes(me, uids) }, content) });
  await expect(mark(game, 'coop-play')).toBeVisible();
  await game.everythingOnStage();
  await game.picture('stage', { also: ['small'], languages: ['en'] });
  await endsWith(game, true);
  await expect(mark(game, 'coop-won')).toBeVisible({ timeout: 20_000 });
  await game.everythingOnStage();
  await game.picture('stage-won', { also: ['small'], languages: ['en'] });
});

test('the own friends rest, and the postman is asleep', async ({ game }) => {
  test.setTimeout(240_000);
  await grownUp(game, THREE, { level: 9, hearts: 1 });
  await layTable(game);
  await expect(mark(game, 'coop-ready')).toBeVisible();
  const uids = await game.do((g) => Object.keys(g.state().player.creatures));
  const me = await game.do((g) => g.state().session.playerId!);
  const { foes } = content.realms[0]!.stages.find(({ id }) => id === 'ch-04')!.match!;
  const match = createMatch({ seed: 7, foes, lanes: lanes(me, uids) }, content);
  const { match: later } = playMatch(match, { do: 'cheer', lane: 1, timing: 1 })!;
  later.lanes[0]!.phase = 'out';
  for (const one of later.lanes[0]!.team) {
    one.courage = 0;
    one.resting = true;
  }
  await fourChairs(game, { match: later, ready: [0, 1, 2, 3], emotes: false });
  await expect(mark(game, 'coop-rest')).toBeVisible();
  await game.picture('rest', { also: ['small', 'tablet'] });

  await game.do((g) => g.offline(true));
  await expect(mark(game, 'coop-away')).toBeVisible({ timeout: 20_000 });
  await game.picture('away', { also: ['small'] });
  await mark(game, 'coop-home').click();
  await game.at('globe');
});

test('the largest letters on the smallest phone', async ({ game }) => {
  test.setTimeout(300_000);
  await grownUp(game, [...THREE, 'flaplet'], { level: 9, hearts: 1 });
  await game.page.setViewportSize(SIZES.small);
  await game.do((g) => g.letters(2));
  await toCoop(game);
  await expect(mark(game, 'know-code')).toBeVisible();
  await game.picture('large-door');
  await mark(game, 'know-code').click();
  await game.picture('large-pad');
  await game.do((g) => g.nav.back());
  await mark(game, 'lay-table').click();
  await expect(mark(game, 'coop-ready')).toBeVisible();
  await fourChairs(game, { emotes: false });
  await game.picture('large-table');

  const uids = await game.do((g) => Object.keys(g.state().player.creatures));
  const me = await game.do((g) => g.state().session.playerId!);
  const { foes } = content.realms[0]!.stages.find(({ id }) => id === 'ch-04')!.match!;
  const match = createMatch({ seed: 7, foes, lanes: lanes(me, uids) }, content);
  await fourChairs(game, { match, emotes: false });
  await expect(mark(game, 'match-cheer')).toBeEnabled({ timeout: 15_000 });
  await game.picture('large-play');
  match.lanes[0]!.phase = 'out';
  await fourChairs(game, { match: { ...match, log: match.log + 2 }, emotes: false });
  await expect(mark(game, 'coop-rest')).toBeVisible();
  await game.picture('large-rest');
  await endsWith(game, false);
  await expect(mark(game, 'coop-lost')).toBeVisible({ timeout: 20_000 });
  await game.picture('large-lost');
});
