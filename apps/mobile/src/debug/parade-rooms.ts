/**
 * Screens of the parade that need somebody or something first: a grown friend, a Cheer-Off that may begin, an open room of the grown-ups. Written
 * into the player and not given, because every present is announced with a note, and the notes would lie over the pictures.
 */
import type { SpeciesId, StageDef, StageId, StageProgress } from '@game/core';
import { BALANCE, newStageProgress, targetOf } from '@game/core';
import type { ScreenId, Screens } from '../contracts/nav.ts';
import type { GameControls } from './controls.ts';
import { together } from './parade-together.ts';

type Step = (g: GameControls) => unknown;
type Screen = <S extends ScreenId>(id: S, params?: Screens[S]) => Step;

const friendsOf = (g: GameControls) => Object.values(g.state().player.creatures);

/** Somebody of this kind with full hearts, and a purse for everything that it can wish for. */
function grown(g: GameControls, speciesId: SpeciesId): string {
  const uid = `parade-${speciesId}`;
  g.stores.game.setState(({ player }) => {
    const [model] = Object.values(player.creatures);
    const love = BALANCE.creature.hearts[BALANCE.creature.hearts.length - 1]!;
    const creatures = { ...player.creatures, [uid]: { ...model!, uid, speciesId, love, level: 12, prismatic: false } };
    const album = { ...player.album, [speciesId]: { seen: 1, purified: 1, prismatic: 0 } };
    return { player: { ...player, creatures, album, wallet: { ...player.wallet, thread: 900, buttons: 900 } } };
  });
  return uid;
}

/** Stands in front of a Cheer-Off: what lies before it on this globe is cleared, and what it asks for is done. */
function readyFor(g: GameControls, id: StageId): void {
  const { content, player } = g.stores.game.getState();
  const globe = content.realms.find(({ stages }) => stages.some((one) => one.id === id))!;
  const at = globe.stages.findIndex((one) => one.id === id);
  const progress = (def: StageDef, met: number): StageProgress => ({
    ...newStageProgress(def.goals.length, def.bonus?.length ?? 0),
    goals: def.goals.map((goal, i) => (i < met ? targetOf(goal) : 0)),
  });
  const stages: Record<StageId, StageProgress> = {};
  for (const one of globe.stages.slice(0, at))
    stages[one.id] = { ...progress(one, one.goals.length), cleared: true, stars: 1 };
  const def = globe.stages[at]!;
  stages[id] = progress(
    def,
    def.goals.findIndex(({ kind }) => kind === 'match'),
  );
  const realm = { ...player.realms[globe.id]!, unlocked: true, introSeen: true, stage: at, stages };
  g.stores.game.setState({ player: { ...player, realm: globe.id, realms: { ...player.realms, [globe.id]: realm } } });
}

export const rooms = (screen: Screen, friends: readonly SpeciesId[]): Record<string, Step> => {
  /** Behind the question for grown-ups. */
  const parents =
    (step: Step): Step =>
    (g) => {
      g.parent(true);
      return step(g);
    };
  const company = (g: GameControls): void => {
    if (friendsOf(g).length < 3) g.give(friends.map((speciesId) => ({ type: 'creature', speciesId })));
  };
  return {
    // on the way out
    'screen-ways': screen('ways'),
    'screen-handshake': screen('handshake'),
    'screen-campfire': (g) => {
      if (!g.state().player.outing) g.run({ type: 'outing.start', together: true });
      return screen('campfire')(g);
    },
    // a friend from near
    'screen-creature': (g) => {
      company(g);
      return screen('creature', { uid: grown(g, 'plumpo') })(g);
    },
    'screen-glowup': (g) => {
      company(g);
      return screen('glowUp', { uid: grown(g, 'snoozle') })(g);
    },
    // the journey
    'screen-stage': (g) => {
      readyFor(g, 'ch-04');
      return screen('stage', { id: 'ch-04' })(g);
    },
    'screen-match': (g) => {
      company(g);
      readyFor(g, 'ch-04');
      return screen('match', { stage: 'ch-04' })(g);
    },
    'screen-coop': (g) => {
      company(g);
      return screen('coop')(g);
    },
    'screen-story': screen('story', { beats: 'intro', realm: 'cozy-hollow' }),
    // together, as a guest reads it: a family account comes first
    'screen-friends': screen('friends'),
    'screen-trades': screen('trades'),
    'screen-gifts': screen('gifts'),
    // together, with a family, a friend and somebody who asks: letters, parcels, tables, questions
    'together-friends': together(screen('friends')),
    'together-parcel': together(screen('gifts')),
    'together-gift': together(screen('gifts', { to: 'p1' })),
    'together-tables': together(screen('trades')),
    'together-table': together(screen('trades', { id: 't1' })),
    'together-questions': together(parents(screen('approvals'))),
    // the rooms of the grown-ups
    'screen-parents': parents(screen('parents')),
    'screen-safety': parents(screen('safety')),
    'screen-report': parents(screen('report')),
    'screen-approvals': parents(screen('approvals')),
    'screen-store': parents(screen('familyStore')),
    'screen-register': parents(screen('account', { step: 'register' })),
    'screen-login': parents(screen('account', { step: 'login' })),
  };
};
