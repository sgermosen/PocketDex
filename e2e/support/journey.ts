/**
 * Short ways for tests: some friends, any stage of any globe, and a won Cheer-Off. For guests, because the server
 * believes only what was really played. A family takes all of it over with signUp afterwards.
 *
 *   test('the first Cheer-Off', async ({ game }) => {
 *     await game.open({ age: 'kid' });
 *     await makeFriends(game, ['fortling', 'plumpo', 'snoozle']);
 *     await goToStage(game, 'ch-04', { ready: true });
 *     await winCheerOff(game, 'ch-04');
 */
import { content } from '@game/content';
import type {
  Creature,
  MatchAction,
  RealmDef,
  RealmId,
  RealmProgress,
  SpeciesId,
  StageDef,
  StageId,
  StageProgress,
} from '@game/core';
import { autoAction, BALANCE, createMatch, newStageProgress, playMatch, soloSetup, targetOf } from '@game/core';
import type { Game } from './game.ts';
import { expect, PATIENCE } from './game.ts';

/** Notes about new friends and finished quests lie over every page for a moment, one after the other. Without a graphics card a moment is long. */
export const notesAreGone = (game: Game): Promise<void> =>
  expect(game.page.getByText(/moves into your garden|se muda a tu jardín|^Done: /)).toHaveCount(0, {
    timeout: 40_000 * PATIENCE,
  });

/** They win every Cheer-Off of the game: makeFriends(game, STRONG_TEAM, STRONG). */
export const STRONG_TEAM = ['soxolo', 'mallowink', 'cushtellan'];
export const STRONG = { level: BALANCE.creature.maxLevel, hearts: BALANCE.creature.hearts.length };

/**
 * Makes these friends and returns their ids in the same order. The first three are the team. Whoever has nobody yet and
 * asks for one of the three first friends gets it as a new player does, with a few levels and a heart to begin with.
 */
export async function makeFriends(
  game: Game,
  speciesIds: readonly SpeciesId[],
  { level, hearts = 0 }: { level?: number; hearts?: number } = {},
): Promise<string[]> {
  const love = BALANCE.creature.hearts[hearts - 1];
  const grown: Partial<Creature> = { ...(level ? { level } : {}), ...(love ? { love } : {}) };
  return game.do(
    (g, wanted) => {
      const store = g.stores.game;
      return wanted.speciesIds.map((speciesId) => {
        const before = store.getState().player.creatures;
        const isFirst = Object.keys(before).length === 0 && store.getState().content.starters.includes(speciesId);
        const result = isFirst
          ? g.run({ type: 'starter.choose', speciesId })
          : g.give([{ type: 'creature', speciesId }]);
        if (!result.ok) throw new Error(`${speciesId}: ${result.error} (${result.message})`);
        const { player } = store.getState();
        const friend = Object.values(player.creatures).find(({ uid }) => !before[uid])!;
        const creatures = { ...player.creatures, [friend.uid]: { ...friend, ...wanted.grown } };
        store.setState({ player: { ...player, creatures } });
        return friend.uid;
      });
    },
    { speciesIds, grown },
  );
}

/**
 * Stands in front of a stage: everything before it is cleared with one star, and its globe is the one that is placed.
 * ready: whatever has to be done before its Cheer-Off is done as well. done: the stage itself lies behind too.
 */
export async function goToStage(game: Game, id: StageId, { ready = false, done = false } = {}): Promise<void> {
  const globe = globeOf(id);
  const index = globe.stages.findIndex((stage) => stage.id === id);
  const { player } = await game.state();
  const realms: Record<RealmId, RealmProgress> = {};
  for (const one of content.realms.filter(({ order }) => order <= globe.order)) {
    const behind = one === globe ? index + (done ? 1 : 0) : one.stages.length;
    realms[one.id] = walkedTo(one, behind, player.realms[one.id], player.updatedAt);
    if (behind === one.stages.length)
      for (const next of content.realms.filter(({ unlockAfter }) => unlockAfter === one.id))
        realms[next.id] ??= { ...player.realms[next.id]!, unlocked: true };
  }
  if (ready) realms[globe.id]!.stages[id] = readyFor(globe.stages[index]!);
  await game.do(
    (g, here) => {
      const { player: now } = g.stores.game.getState();
      if (!now.guest) throw new Error('Only for guests: the server would not believe it');
      g.stores.game.setState({ player: { ...now, realm: here.realm, realms: { ...now.realms, ...here.realms } } });
      // only commands are saved
      const saved = g.run({ type: 'flag', key: 'ui:test', value: 1 });
      if (!saved.ok) throw new Error(saved.message);
    },
    { realm: globe.id, realms },
  );
}

/** Plays the Cheer-Off that is open by the rules, as somebody with a good ear, and wins it. */
export async function winCheerOff(game: Game, stage: StageId): Promise<void> {
  const def = globeOf(stage).stages.find((one) => one.id === stage)!;
  if (!def.match) throw new Error(`"${stage}" has no Cheer-Off`);
  const setup = soloSetup((await game.state()).player, def.match, stage);
  let match = createMatch(setup, content);
  const actions: MatchAction[] = [];
  while (match.status === 'running') {
    const action = autoAction(match, 0, 0.9)!;
    actions.push(action);
    match = playMatch(match, action)!.match;
  }
  if (match.status !== 'won')
    throw new Error(`The team is not strong enough for "${stage}": makeFriends(game, STRONG_TEAM, STRONG)`);
  const played = { type: 'match.finish', stage, seed: setup.seed, actions } as const;
  const result = await game.do((g, command) => g.run(command), played);
  if (!result.ok) throw new Error(`match.finish: ${result.error} (${result.message})`);
}

function globeOf(stage: StageId): RealmDef {
  const globe = content.realms.find(({ stages }) => stages.some(({ id }) => id === stage));
  if (!globe) throw new Error(`No globe has a stage "${stage}"`);
  return globe;
}

function walkedTo(globe: RealmDef, behind: number, before: RealmProgress | undefined, now: number): RealmProgress {
  const cleared = behind === globe.stages.length;
  return {
    unlocked: true,
    stage: behind,
    stages: Object.fromEntries(globe.stages.slice(0, behind).map((def) => [def.id, clearedOnce(def)])),
    cleared,
    ...(cleared ? { clearedAt: now } : {}),
    introSeen: behind > 0 || !!before?.introSeen,
  };
}

const untouched = (def: StageDef): StageProgress => newStageProgress(def.goals.length, def.bonus?.length ?? 0);
const clearedOnce = (def: StageDef): StageProgress => ({
  ...untouched(def),
  goals: def.goals.map(targetOf),
  cleared: true,
  stars: 1,
});
/** Goals behind the Cheer-Off, for example to help its guardian, stay open. */
function readyFor(def: StageDef): StageProgress {
  const match = def.goals.findIndex(({ kind }) => kind === 'match');
  if (match < 0) throw new Error(`"${def.id}" has no Cheer-Off that somebody could be ready for`);
  return { ...untouched(def), goals: def.goals.map((goal, i) => (i < match ? targetOf(goal) : 0)) };
}
