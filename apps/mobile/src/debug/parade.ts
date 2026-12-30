/**
 * The app shows itself: one scene or screen after the other, and each of them waits for a picture. Nobody can reach into an app on an emulator the
 * way the tests do in the browser, so what has to happen is part of the bundle. Only with EXPO_PUBLIC_HARNESS=1 and a list in EXPO_PUBLIC_PARADE.
 * npm run look -- phone -g "garden|encounter" (tools/parade.mjs reads the log and takes the pictures)
 */
import { targetOf } from '@game/core';
import { AppState, Dimensions, Linking, Platform } from 'react-native';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { ScreenId, Screens } from '../contracts/nav.ts';
import type { KeeperLook, StageCreature, StageScene } from '../contracts/stage.ts';
import { navStore } from '../nav/nav.ts';
import { grownUpGate } from '../services/grown-up/gate.ts';
import type { GameControls } from './controls.ts';
import { rooms } from './parade-rooms.ts';
import { taken } from './taken.ts';

type Step = (g: GameControls) => unknown;

/** Is the question for grown-ups itself what the picture shows? */
let asksForReal = false;

const FRIENDS = ['snoozle', 'plumpo', 'fortling', 'flaplet', 'mallowink', 'blockle', 'pillowallop', 'lampkin'];
const friend = (speciesId: string): StageCreature => ({ key: speciesId, speciesId });
const keeper = (g: GameControls): KeeperLook => {
  const { profile, wardrobe } = g.state().player;
  return { avatar: profile.avatar, equipped: wardrobe.equipped };
};
const scene =
  (wanted: StageScene): Step =>
  (g) =>
    g.scene(wanted);
/** An emulator can be half a minute behind with what it was told to draw, so its drawing thread counts some pictures before one is taken. */
const drawn = (): Promise<void> =>
  new Promise((done) => {
    scheduleOnUI(() => {
      'worklet';
      let left = 6;
      const next = (): void => {
        left -= 1;
        if (left > 0) requestAnimationFrame(next);
        else scheduleOnRN(done);
      };
      requestAnimationFrame(next);
    });
  });
/** Nothing plays its way out any more: a sheet that comes while another one still goes down would be photographed as the other one. */
async function nobodyLeaves(): Promise<void> {
  for (let i = 0; i < 300 && navStore.getState().stack.some((one) => one.leaving); i++) await pause(200);
}
/** Alone above the globe, and with the time that a sheet needs to come up where the processor draws. */
const screen =
  <S extends ScreenId>(id: S, params?: Screens[S]): Step =>
  async ({ nav }) => {
    nav.reset('globe');
    await nobodyLeaves();
    (nav.push as (screen: ScreenId, params?: unknown) => void)(id, params);
    await pause(4_000);
  };

/** Its words are longer, and an accent on a capital letter stands above the line. */
const inSpanish =
  (step: Step): Step =>
  (g) => {
    g.stores.device.getState().change({ locale: 'es' });
    return step(g);
  };

function welcome({ nav }: GameControls): void {
  nav.reset('globe');
  nav.reset('welcome');
}

/** With the camera of the screen itself: only that one knows what the panels cover. */
async function goForAWalk(g: GameControls): Promise<void> {
  g.nav.reset('globe');
  if (!g.state().player.outing) g.run({ type: 'outing.start', together: true });
  await g.move('steps');
  await g.walk(40, 20);
}

/**
 * A page of the phone that nobody may photograph. The log says what the phone answers to that wish, because a picture that is empty can have other
 * reasons as well.
 */
async function codeOfTheGlobe(g: GameControls): Promise<void> {
  const { device } = g.services;
  if (device.hidden !== listening) {
    const real = device.hidden;
    listening = async (on) => {
      const is = await real(on);
      console.log(`The window shall be hidden: ${on}. It is: ${is}`);
      return is;
    };
    device.hidden = listening;
  }
  const { device: own } = g.stores;
  // without a server nobody knows the streets, which takes its time and is no matter here: the globe stands before they are asked for
  if (!own.getState().globe) await g.place().catch(() => undefined);
  // longer than the slowest emulator needs: the code covers itself when the rooms of the grown-ups close
  own.setState({ parentUntil: g.now() + 3_600_000 });
  await screen('gallery', { page: 'code' })(g);
}
let listening: GameControls['services']['device']['hidden'] | null = null;

/** Somebody outside opens the list of open apps and comes back. The next scene must not begin before that: a busy phone goes away half a minute late. */
const awayAndBack = (): Promise<void> =>
  new Promise((done) => {
    let gone = false;
    const watching = AppState.addEventListener('change', (state) => {
      if (state !== 'active') gone = true;
      else if (gone) {
        watching.remove();
        done();
      }
    });
  });

const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
/** An emulator draws on the processor: the first picture of a scene takes a minute, on the simulator of an iPhone six. Nobody is in a hurry here. */
const PATIENCE = Platform.OS === 'ios' ? 600_000 : 240_000;

/** Small names, the same as in e2e/stage.spec.ts where the scene is the same: then both pictures can lie side by side. */
export const PARADE: Record<string, Step> = {
  /** The first scene that the app ever shows, a minute later: what was only slow is there by then. */
  'title-late': async (g) => {
    g.scene({ kind: 'title', lit: false });
    await g.stage(PATIENCE, 1);
    await pause(60_000);
  },
  'title-dark': scene({ kind: 'title', lit: false }),
  'title-lit': scene({ kind: 'title', lit: true }),
  'globe-asleep': scene({ kind: 'globe', view: 'follow' }),
  'encounter-mist': scene({ kind: 'encounter', creature: friend('snoozle'), mist: 1, realm: 'cozy-hollow' }),
  'encounter-clear': scene({ kind: 'encounter', creature: friend('snoozle'), mist: 0, realm: 'cozy-hollow' }),
  'showcase-creature': scene({ kind: 'showcase', subject: { creature: friend('plumpo') }, realm: 'cozy-hollow' }),
  'showcase-keeper': (g) => g.scene({ kind: 'showcase', subject: { keeper: keeper(g) } }),
  match: scene({
    kind: 'match',
    realm: 'cozy-hollow',
    own: [friend('snoozle'), friend('plumpo'), friend('fortling')],
    ownActive: 0,
    foe: friend('flaplet'),
    resting: [],
  }),
  campfire: (g) => g.scene({ kind: 'campfire', friends: [friend('snoozle'), friend('plumpo')], keeper: keeper(g) }),
  'glowup-glow': scene({ kind: 'glowup', from: friend('snoozle'), to: 'duvetta', step: 'glow' }),
  'glowup-after': scene({ kind: 'glowup', from: friend('snoozle'), to: 'duvetta', step: 'after' }),
  photo: (g) =>
    g.scene({
      kind: 'photo',
      creatures: [friend('snoozle'), friend('plumpo'), friend('fortling')],
      realm: 'cozy-hollow',
      keeper: keeper(g),
    }),
  'globe-walk': goForAWalk,
  /** The flat ground is a sketch first. So much later the slowest phone has painted all of it. A page that arrives late would stop the steps again. */
  'globe-felt': async (g) => {
    g.nav.reset('globe');
    await pause(10_000);
    await goForAWalk(g);
    await pause(30_000);
  },
  'globe-overview': async (g) => {
    await goForAWalk(g);
    g.scene({ kind: 'globe', view: 'overview' });
  },
  /** For calm eyes mist comes and goes instead of the flight (stage/globe/Veil.tsx). What paints it runs nowhere else, and an app whose phone refuses it is gone. */
  'globe-calm': async (g) => {
    const { change } = g.stores.device.getState();
    change({ calmMotion: true });
    await goForAWalk(g);
    g.scene({ kind: 'globe', view: 'overview' });
    await g.stage(PATIENCE, 1);
    g.scene(null);
    await g.stage(PATIENCE, 1);
    change({ calmMotion: false });
  },
  /** From eight on it is quiet for children, and then the globe sleeps on its table. */
  'globe-evening': async (g) => {
    await g.setTime('19:15');
    await goForAWalk(g);
  },
  /** On a slow phone: soft flakes must not get a dark edge (stage/look/Seal.tsx). */
  'globe-snow': async (g) => {
    g.quality('low');
    g.weather('snow');
    await goForAWalk(g);
  },
  'globe-petals': async (g) => {
    g.quality('low');
    g.weather('petals');
    await goForAWalk(g);
  },
  garden: async (g) => {
    await g.setTime('15:00');
    g.give(FRIENDS.map((speciesId) => ({ type: 'creature', speciesId })));
    g.give([{ type: 'pot' }, { type: 'item', id: 'seed-small', qty: 1 }]);
    const pot = g.state().player.pots.at(-1);
    if (pot) g.run({ type: 'pot.plant', pot: pot.id, item: 'seed-small' });
    g.scene({ kind: 'garden' });
  },
  'screen-globe': (g) => g.nav.reset('globe'),
  'screen-album': screen('album'),
  'spanish-album': inSpanish(screen('album')),
  'spanish-parents': inSpanish((g) => {
    g.parent(true);
    return screen('parents')(g);
  }),
  'spanish-quests': inSpanish(screen('quests')),
  'spanish-settings': inSpanish(screen('settings')),
  'screen-species': screen('species', { id: 'snoozle' }),
  'screen-shop': screen('shop'),
  'screen-saga': screen('saga'),
  'screen-quests': screen('quests'),
  'screen-photo': screen('photo'),
  'screen-garden': (g) => g.nav.reset('garden'),
  'screen-family': (g) => g.nav.reset('family'),
  'screen-wardrobe': screen('wardrobe'),
  'screen-bag': screen('bag'),
  // mostly letters
  'screen-settings': screen('settings'),
  'screen-legal': screen('legal', { text: 'privacy-for-children' }),
  // full of words with a hyphen, which a phone keeps together with a sign that nobody may see (ui/text/hyphens.ts)
  'screen-hyphens': screen('legal', { text: 'privacy-notice' }),
  'screen-credits': screen('credits'),
  'screen-gallery': screen('gallery'),
  /** Without a server the map stays empty and says so. */
  'screen-place-globe': (g) => {
    g.parent(true);
    return screen('placeGlobe')(g);
  },
  // how a second phone comes into the family: for a guest, so nobody needs a server
  'screen-join': screen('joinFamily'),
  'screen-pair': screen('pairPhone'),
  ...rooms(screen, FRIENDS),
  /** The place of a globe as a code. Android refuses this picture: black is right, and a code in it is a fault. */
  'code-hidden': codeOfTheGlobe,
  /** The same page in the list of open apps: tools/parade.mjs presses that button. An empty card is right. */
  'code-list': codeOfTheGlobe,
  /** Any other page after it. This picture has to be there again. */
  'code-after': async (g) => {
    await screen('bag')(g);
    if (g.stores.device.getState().globe) await g.stores.device.getState().removeGlobe();
    g.parent(false);
  },
  /**
   * The product of two numbers, as a phone without a lock asks for it. Everywhere else the parade answers at once. An iPhone would ask for its own code
   * here, in a window that lies over every scene after it.
   */
  'question-grown-up': async (g) => {
    g.nav.reset('globe');
    await nobodyLeaves();
    asksForReal = true;
    void g.services.device.confirmGrownUp('Open the door', { question: true });
    await pause(4_000);
  },
  // the first five minutes, as far as they can be reached without a finger
  'welcome-keeper': welcome,
  'welcome-friends': (g) => {
    g.run({ type: 'flag', key: 'ui:welcome', value: 5 });
    welcome(g);
  },
  'welcome-door': async (g) => {
    g.run({ type: 'starter.choose', speciesId: 'plumpo' });
    welcome(g);
    await pause(5_000);
  },
  // the eight games as a meeting plays them, with a gesture
  'game-big-breaths': screen('gallery', { page: 'games/big-breaths' }),
  'game-warm-heart': screen('gallery', { page: 'games/warm-heart' }),
  'game-statue': screen('gallery', { page: 'games/statue' }),
  'game-night-lights': screen('gallery', { page: 'games/night-lights' }),
  'game-tickle-bubbles': screen('gallery', { page: 'games/tickle-bubbles' }),
  'game-tippy-tap': screen('gallery', { page: 'games/tippy-tap' }),
  'game-copycat': screen('gallery', { page: 'games/copycat' }),
  'game-lullaby': screen('gallery', { page: 'games/lullaby' }),
  // the posters of a whole year with their gates and guests, one screen after the other
  'posters-1': screen('gallery', { page: 'posters/1' }),
  'posters-2': screen('gallery', { page: 'posters/2' }),
  'posters-3': screen('gallery', { page: 'posters/3' }),
  'posters-4': screen('gallery', { page: 'posters/4' }),
  /** The first quest of the board is done: its picture rings, and its present waits. */
  'screen-quests-present': async (g) => {
    g.stores.game.setState(({ player }) => {
      const walk = player.quests.walk.map((quest, i) =>
        i === 0 ? { ...quest, progress: targetOf(quest.objective) } : quest,
      );
      return { player: { ...player, quests: { ...player.quests, walk } } };
    });
    await screen('quests')(g);
  },
  // on other days of the year, so behind everything that belongs to an ordinary one
  'screen-festival': async (g) => {
    await g.festival('home-lights');
    await screen('festival')(g);
  },
  /** Its first task has been walked: the eye is led to the present. */
  'screen-festival-present': async (g) => {
    await g.festival('kind-masks');
    await goForAWalk(g);
    await g.walk(700, 20);
    await screen('festival')(g);
  },
  /** Behind all other screens, because whoever is in the middle of a meeting is taken back to it from everywhere. */
  'screen-encounter': (g) => {
    if (!g.state().player.outing) g.run({ type: 'outing.start', together: true });
    g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('snoozle') }, mode: 'steps' });
    g.nav.reset('globe');
    g.nav.push('encounter');
  },
  /** The very last one, because it takes the player away. The hand with its label comes after four seconds. */
  'welcome-lantern': async (g) => {
    await g.stores.game.getState().forget();
    await pause(8_000);
  },
};

/** A camera that did not listen is hard to see in one picture, so the engine is asked. It has half a minute to get there. */
async function cameraIn(g: GameControls): Promise<string | null> {
  for (let i = 0; ; i++) {
    const off = g.camera();
    if (!off || (off.share < 0.05 && off.degrees < 3)) return null;
    if (i === 150)
      return `the camera of the engine stands ${off.metres.toFixed(2)} m and ${Math.round(off.degrees)} degrees away from its place`;
    await pause(200);
  }
}

const say = (words: string): void => console.log(`PARADE ${words}`);

export async function parade(g: GameControls, wanted: string): Promise<void> {
  // the rest of it is for nav/Backdrop.tsx
  const flat = wanted.startsWith('without 3D: ');
  const names = new RegExp(wanted.replace(/^without 3D: */, ''));
  const all = Object.entries(PARADE).filter(([name]) => names.test(name));
  // started again after the phone had closed it: tools/parade.mjs says where it stopped
  const from = (await Linking.getInitialURL())?.match(/\/\/parade\/([\w-]+)/)?.[1];
  const chosen = all.slice(
    Math.max(
      0,
      all.findIndex(([name]) => name === from),
    ),
  );
  while (!g.ready()) await pause(200);
  g.guest({ ageBand: 'kid' });
  g.sandbox(true);
  // a phone without a lock asks for the product of two numbers. Nobody is here to say it, and the question would lie over every screen after it
  grownUpGate.onChange(() => {
    const asked = grownUpGate.current();
    if (asked && !asksForReal) grownUpGate.answer(asked.factors[0] * asked.factors[1]);
  });
  await g.setTime('2026-05-30T15:00');
  say(`begins ${chosen.map(([name]) => name).join(' ')}`);
  // what the app hears when the phone unfolds (tools/parade.mjs)
  Dimensions.addEventListener('change', (now: { window: { width: number; height: number; fontScale: number } }) => {
    const { width, height, fontScale } = now.window;
    say(`window ${Math.round(width)} x ${Math.round(height)} points, letters ${fontScale.toFixed(1)}`);
  });
  for (const [name, step] of chosen) {
    const start = Date.now();
    try {
      asksForReal = false;
      grownUpGate.cancel();
      g.scene(null);
      g.quality('high');
      g.weather(null);
      if (g.stores.device.getState().locale !== 'en') g.stores.device.getState().change({ locale: 'en' });
      await step(g);
      await nobodyLeaves();
      const ready = await g.stage(PATIENCE, 1);
      if (!ready) say(`waits ${name} ${g.awaited().slice(0, 8).join(' ')}`);
      if (g.question() && !asksForReal) say(`stumbles ${name} the question for grown-ups lies over it`);
    } catch (error) {
      say(`stumbles ${name} ${error instanceof Error ? error.message : String(error)}`);
    }
    // a page tells the clock of the phone only when it has arrived that it is made of paper: first our own pictures, then those of the phone
    await Promise.race([drawn(), pause(PATIENCE)]);
    // the simulator of an iPhone draws one picture of the stage in about a minute, and tells nobody when it is there
    await pause(Platform.OS === 'ios' && !flat && !g.state().stageRests ? 75_000 : 1_500);
    await Promise.race([drawn(), pause(PATIENCE)]);
    const lost = await cameraIn(g);
    if (lost) say(`stumbles ${name} ${lost}`);
    const back = name === 'code-list' ? Promise.race([awayAndBack(), pause(PATIENCE)]) : null;
    // a poster hangs on a wall in the colours of its festival. In a dark one the clock of the phone is white
    const { stageRests, screen } = g.state();
    const ground = stageRests && screen !== 'festival' ? ', on paper' : '';
    say(`photo ${name} ${Math.round((Date.now() - start) / 1000)} s${ground}`);
    await back;
    await taken(name);
  }
  say('ends');
}
