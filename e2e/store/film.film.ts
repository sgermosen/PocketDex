/**
 * The shots of the film, each of them played by the rules of the game: `npm run store:film` (make-film.ts) plays them and cuts them together.
 * One small sock is the hero of all of them: whoever sees the film for the first time has 25 seconds to get to know somebody.
 */
import { join } from 'node:path';
import { content } from '@game/content';
import type { MoodId, SpeciesId } from '@game/core';
import { miniGameFor, softSpotsFor, strandsOf } from '@game/core';
import { personalPlace } from '@game/globe';
import { EDGE } from '../../apps/mobile/src/meet/edge.ts';
import type { Game } from '../support/game.ts';
import { expect, test } from '../support/game.ts';
import { play } from '../support/games.ts';
import { root } from '../support/ports.mjs';
import type { Spot, Stroke } from './film.ts';
import { Camera } from './film.ts';
import type { Language, ShotName } from './scenes.ts';
import { lengthOf } from './scenes.ts';

const HERO: SpeciesId = 'soxolo';
const hero = content.speciesById.get(HERO)!;
const AFTERNOON = '2026-05-30T17:30';
const EVENING = '2026-05-30T20:30';
/** The app is opened again a little later: its time never runs backwards. */
const LATER = { afternoon: '2026-05-30T17:35', evening: '2026-05-30T20:50' };

const language = (process.env.FILM_LANGUAGE ?? 'en') as Language;
const wanted = process.env.FILM_SHOTS?.split(',');
const draft = !!process.env.FILM_DRAFT;

async function cameraOf(game: Game): Promise<Camera> {
  const camera = new Camera(game, {
    folder: process.env.FILM_FOLDER ?? join(root, '.data/film/try', language),
    fps: draft ? 10 : 30,
    scale: draft ? 1 : 2,
    ...(wanted ? { wanted } : {}),
  });
  await camera.prepare();
  return camera;
}
const film = (camera: Camera, shot: ShotName, more: Parameters<Camera['take']>[2] = {}): Promise<void> =>
  camera.take(shot, lengthOf(shot), more);

/** Out for a walk together, before anything is filmed and in front of the painted sky. */
async function outside(game: Game, at: string): Promise<void> {
  await game.open({ age: 'adult', at });
  await game.do(async (g, locale) => {
    g.stores.device.getState().change({ locale, readAloud: false });
    g.sandbox(true);
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    // a frog and a raincoat: the keeper is easy to find, also on a small phone
    g.stores.game.setState(({ player }) => {
      const equipped = { ...player.wardrobe.equipped, hat: 'hat-frog', outfit: 'outfit-raincoat' };
      return { player: { ...player, wardrobe: { ...player.wardrobe, equipped } } };
    });
    // three charms on the table, and not five
    g.stores.game.setState(({ player }) => ({
      player: { ...player, profile: { ...player.profile, helper: 'classic' } },
    }));
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  }, language);
}

/** Whom the family has met today. */
const FRIENDS: SpeciesId[] = ['snoozle', 'mallowink', 'plumpo', HERO];

/** A short touch in the middle of something. */
const tap = (at: Spot, from: number): Stroke => ({ from, to: from + 140, at: () => at });

/** The dice lay three faces on the table. Three that nobody mixes up on a small phone. */
const FACES = ['sleepy', hero.mood, 'grumpy'] as const satisfies readonly MoodId[];

test('meeting', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await camera.open(LATER.afternoon);
  await camera.everybody();
  await game.do(
    (g, { id, faces }) => {
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      g.stores.game.setState(({ player }) => ({
        player: { ...player, encounter: { ...player.encounter!, feelings: [...faces] } },
      }));
    },
    { id: HERO, faces: FACES },
  );
  // whoever is in there has time until everybody has seen it
  await camera.beats(false);
  await camera.everybody(0.5);
  await film(camera, 'mist');
  await camera.beats(true);
  await camera.pass(2);
  await camera.everybody(0.6);
  await film(camera, 'feel', { strokes: [tap(await camera.spot(`feeling-${hero.mood}`), 2_300)] });
});

/** The Mist is half as thick, and one more charm is needed. calm = it has got everything. */
async function soothe(game: Game, { calm }: { calm: boolean }): Promise<void> {
  await game.do(
    (g, { id, mood, soft, calm }) => {
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      const now = () => g.stores.game.getState().player.encounter;
      while (now()?.phase === 'soothe' && (calm || now()!.mist > now()!.mistMax * 0.5)) {
        const { charms } = now()!;
        // before the camera runs nobody plays so well that nothing is left to do
        const charm = charms.find((one) => soft.includes(one) === calm) ?? charms[0]!;
        const done = g.run({ type: 'purify.round', charm, score: calm ? 1 : 0 });
        if (!done.ok) throw new Error(`${done.error}: ${done.message}`);
      }
    },
    { id: HERO, mood: hero.mood, soft: softSpotsFor(hero), calm },
  );
}

test('charm', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await soothe(game, { calm: false });
  await camera.open(LATER.afternoon);
  await game.at('encounter');
  await camera.everybody(1);
  const { charms } = (await game.state()).player.encounter!;
  const soft = softSpotsFor(hero).find((one) => charms.includes(one))!;
  await film(camera, 'choose', { strokes: [tap(await camera.spot(`charm-${soft}`), 750)] });
  await camera.pass(0.5);
  const { helper } = (await game.state()).player.profile;
  for await (const _ of play(game, { spec: miniGameFor(hero.mood, helper, hero.rarity) }));
  await film(camera, 'answer');
});

test('ribbon', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await soothe(game, { calm: true });
  await camera.open(LATER.afternoon);
  await game.at('encounter');
  await camera.everybody(1);
  await camera.play([tap(await camera.spot('ribbon-hands'), 0)], 1.2);
  await camera.everybody(0.5);
  const { x: left, y: top, width } = await camera.box('ribbon-glass');
  const size = width - EDGE * 2;
  // two people begin at their ends and meet in the middle. One big, one small
  const strokes = strandsOf(hero.seal, true).map((line, i): Stroke => {
    const way = line.map(({ x, y }) => ({ x: left + EDGE + x * size, y: top + EDGE + y * size }));
    return {
      from: 400 + i * 80,
      to: 2_500,
      radius: i ? 24 : 36,
      at(share) {
        const soft = share * share * (3 - 2 * share);
        const place = Math.min(1, soft * 1.02) * (way.length - 1);
        const [a, b] = [way[Math.floor(place)]!, way[Math.ceil(place)]!];
        const part = place % 1;
        return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
      },
    };
  });
  await film(camera, 'ribbon', { strokes });
  expect((await game.state()).player.encounter, 'the ribbon should be tied').toBeNull();
});

/** Whoever sits in the Mist peeks out when the keeper is nearer than 85 metres of the map (stage/globe/view.ts). */
const AWAY_M = 30;

/** Every globe has houses in other colours and trees in other places. In this one they leave the street free. */
const SALT = 'tukcT4K16BtOgbTnGk2Asw';
/** A town that nobody lives in, and the keeper on its way. `before` = metres until the camera runs. */
async function town(
  game: Game,
  camera: Camera,
  { x, y, heading, before }: { x: number; y: number; heading: number; before: number },
): Promise<void> {
  // until the town has arrived the globe is a meadow
  for (let i = 0; i < 100 && !(await game.do((g) => Boolean(g.stores.world.getState().map?.attribution))); i++)
    await camera.pass(0.2);
  await game.do(
    (g, pos) => {
      g.stores.world.setState({ pos });
      void g.move('steps');
    },
    { x, y },
  );
  await camera.pass(0.3);
  await game.do((g, { before, heading }) => void g.walk(before, heading), { before, heading });
  await camera.pass(1);
  // whoever sits here by chance has been met already
  await game.do((g) => {
    const { near, wells } = g.state().world;
    const met = near.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const { map } = g.stores.world.getState();
    console.log(
      'here',
      JSON.stringify({ near: near.length, wells: wells.length, met: met.length, note: map?.attribution }),
    );
    g.stores.game.setState(({ player }) => {
      const claims = { ...player.claims, ...Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER])) };
      const quests = { ...player.quests, walk: player.quests.walk.map((quest) => ({ ...quest, claimed: true })) };
      return { player: { ...player, personal: [], walkWell: null, claims, quests } };
    });
  });
}
/** "An invented town, not a real map" is for people who test, and it speaks only English. */
const withoutNote = (game: Game): Promise<void> =>
  game.page.getByText(/invented town/i).evaluateAll((notes) => {
    for (const note of notes) (note as HTMLElement).style.visibility = 'hidden';
  });

test('street', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await placeGlobe(game);
  await camera.open(LATER.afternoon);
  await town(game, camera, { x: -127.1, y: 111.9, heading: 273, before: 6 });
  await daylight(game, 0.45, 640);
  const seed = await seedAt(game, 273, { ahead: AWAY_M, side: 5.2 });
  await game.do((g, { id, placeSeed }) => void g.call(id, { placeSeed }), { id: HERO, placeSeed: seed });
  await camera.everybody(6);
  await withoutNote(game);
  await game.do((g) => void g.walk(12, 273, { live: true, speed: 2.4 }));
  await camera.pass(1.1);
  await film(camera, 'street');
});

test('garden', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await game.do((g, friends) => {
    for (const id of friends) g.befriend(id);
  }, FRIENDS);
  await camera.open(LATER.afternoon);
  await camera.everybody();
  await game.do((g) => g.nav.reset('garden'));
  await camera.pass(0.5);
  await camera.everybody(3);
  const sock = await game.do((g, id) => {
    const { uid } = Object.values(g.state().player.creatures).find(({ speciesId }) => speciesId === id)!;
    const { x, y } = g.touchables().find(({ tap }) => tap.on === 'creature' && tap.key === uid)!;
    return { x, y };
  }, HERO);
  await film(camera, 'garden', { strokes: [tap(sock, 700)] });
});

async function placeGlobe(game: Game): Promise<void> {
  await game.do(async (g, salt) => {
    await g.place(400);
    await g.services.secure.set('globe', JSON.stringify({ ...g.stores.device.getState().globe!, salt }));
    g.parent(false);
  }, SALT);
}
/** As far as a family comes in this time. `share` of the day is over. */
const daylight = (game: Game, share: number, meters: number): Promise<void> =>
  game.do(
    (g, { share, meters }) =>
      g.stores.game.setState(({ player }) => {
        const outing = { ...player.outing!, activeMs: player.outing!.daylightMs * share, meters };
        return { player: { ...player, outing } };
      }),
    { share, meters },
  );
/** The place of a creature comes out of its seed: which one leads to this spot, seen from the keeper? */
async function seedAt(game: Game, heading: number, { ahead, side }: { ahead: number; side: number }): Promise<number> {
  const { map, pos } = await game.do((g) => {
    const { map, pos } = g.stores.world.getState();
    return { map: map!, pos };
  });
  const turn = (heading * Math.PI) / 180;
  const x = pos.x + ahead * Math.sin(turn) + side * Math.cos(turn);
  const y = pos.y + ahead * Math.cos(turn) - side * Math.sin(turn);
  const away = (seed: number): number => {
    const place = personalPlace(map, pos, seed);
    return Math.hypot(place.x - x, place.y - y);
  };
  const seeds = Array.from({ length: 1200 }, (_, i) => i + 1);
  return seeds.reduce((best, seed) => (away(seed) < away(best) ? seed : best));
}

test('campfire', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, EVENING);
  await game.do(async (g, friends) => {
    await g.walk(840, 45);
    for (const id of friends) g.befriend(id);
  }, FRIENDS);
  await camera.open(LATER.evening);
  await camera.everybody();
  await game.do((g) => g.nav.push('campfire'));
  await camera.pass(0.5);
  await camera.everybody(1.5);
  await film(camera, 'campfire', { strokes: [tap(await camera.spot('campfire-home'), 1_000)] });
});
