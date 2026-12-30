/**
 * Screens of the parade that need somebody or something first: a grown friend, a Cheer-Off that may begin, an open room of the grown-ups. Written
 * into the player and not given, because every present is announced with a note, and the notes would lie over the pictures.
 */
import type { AtlasPack, LatLng, SpeciesId, StageDef, StageId, StageProgress } from '@game/core';
import { BALANCE, newStageProgress, targetOf, unproject } from '@game/core';
import type { ScreenId, Screens } from '../contracts/nav.ts';
import { readLetters } from '../features/place-globe/letters.ts';
import { lengthOf } from '../features/place-globe/names.ts';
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

const signs = ['Calle del Búho', 'Grüne Straße', 'Rue des Châtaignes', 'Ulice Ježků', 'Cicha Łąka', 'Улица Ёлочка'];
/** Invented streets around a place, with the letters of half of Europe on their signs: a phone reads its fonts in another way than a browser. */
function streetsAround(center: LatLng, id: string): AtlasPack {
  const size = 3_600;
  const roads: AtlasPack['roads'] = [];
  const names: NonNullable<AtlasPack['names']> = [];
  for (let i = 1; i < 18; i++) {
    const c = i % 6 === 3 ? 'major' : 'street';
    const at = i * 200;
    roads.push({ c, p: [0, at, size, at + 160] }, { c, p: [at, 0, at - 160, size] });
    const [across, up] = [signs[i % signs.length]!, signs[(i + 3) % signs.length]!];
    const [near, far] = [size * 0.42, size * 0.58];
    names.push(
      { c, t: across, x: near, y: Math.round(at + near * 0.044), a: 3, l: 1_200 },
      { c, t: up, x: Math.round(at - far * 0.044), y: far, a: -87, l: 1_200 },
    );
  }
  const origin = unproject(center, { x: -size / 2, y: -size / 2 });
  const parks = [[1_930, 1_700, 2_100, 1_710, 2_090, 1_860, 1_925, 1_850]];
  const spots = [{ x: 1_700, y: 2_000, k: 'library' as const }];
  const attribution = 'An invented town, not a real map';
  return { id, origin, roads, names, parks, water: [], buildings: [], spots, attribution, fetchedAt: 0 };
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
    /**
     * The names of the streets. The last one here, because a globe stands after it. The emulator of GitHub translates an app for telephones, and
     * then Skia cannot reach its graphics card: the map stays empty there, so the letters are asked for. A simulator of the iPhone shows all of it.
     */
    'screen-place-map': async (g) => {
      const { device } = g.stores;
      // the globe stands, only its own streets do not come: there is no server here
      if (!device.getState().globe) await g.place().catch(() => undefined);
      const { center } = device.getState().globe!;
      let first: string | null = null;
      device.setState({
        lookAround: async (id) => {
          first ??= id;
          const pack = streetsAround(center, id);
          return id === first ? pack : { ...pack, roads: [], names: [], parks: [], spots: [] };
        },
      });
      await screen('placeGlobe')(g);
      const letters = await readLetters();
      const mute = signs.filter((sign) => !letters || lengthOf(sign, letters.advance) === null);
      if (mute.length) throw new Error(`This phone has no letters for ${mute.join(', ')}`);
    },
  };
};
