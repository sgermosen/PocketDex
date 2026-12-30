/**
 * The shots of the film, each of them played by the rules of the game: `npm run store:film` (make-film.ts) plays them and cuts them together.
 * One small sock is the hero of all of them: whoever sees the film for the first time has 25 seconds to get to know somebody.
 */
import { join } from 'node:path';
import { content } from '@game/content';
import type { MoodId, SpeciesId } from '@game/core';
import { miniGameFor, softSpotsFor, strandsOf } from '@game/core';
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
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  }, language);
}

/** A short touch in the middle of something. */
const tap = (at: Spot, from: number): Stroke => ({ from, to: from + 140, at: () => at });

/** The dice lay three faces on the table. Three that nobody mixes up on a small phone. */
const FACES = ['sleepy', hero.mood, 'grumpy'] as const satisfies readonly MoodId[];

test('meeting', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await camera.open(AFTERNOON);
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

/** All rounds but the last one are over. calm = also this one. */
async function soothe(game: Game, { calm }: { calm: boolean }): Promise<void> {
  await game.do(
    (g, { id, mood, soft, calm }) => {
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      const now = () => g.stores.game.getState().player.encounter;
      while (now()?.phase === 'soothe' && (calm || now()!.round < now()!.rounds)) {
        const { charms } = now()!;
        // before the camera runs nobody plays so well that nothing is left to do
        const charm = charms.find((one) => soft.includes(one) === calm) ?? charms[0]!;
        const done = g.run({ type: 'purify.round', charm, score: calm ? 1 : 0.3 });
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
  await camera.open(AFTERNOON);
  console.log('opened');
  await game.at('encounter');
  await camera.everybody(1);
  console.log('all there');
  const { charms } = (await game.state()).player.encounter!;
  const soft = softSpotsFor(hero).find((one) => charms.includes(one))!;
  await film(camera, 'choose', { strokes: [tap(await camera.spot(`charm-${soft}`), 550)] });
  await camera.pass(0.5);
  const { helper } = (await game.state()).player.profile;
  console.log('game');
  for await (const _ of play(game, { spec: miniGameFor(hero.mood, helper, hero.rarity) }));
  await film(camera, 'answer');
});

test('ribbon', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, AFTERNOON);
  await soothe(game, { calm: true });
  await camera.open(AFTERNOON);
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

test('campfire', async ({ game }) => {
  const camera = await cameraOf(game);
  await outside(game, EVENING);
  await game.do(
    async (g, friends) => {
      await g.walk(840, 45);
      for (const id of friends) g.befriend(id);
    },
    ['snoozle', 'mallowink', 'plumpo', HERO] as SpeciesId[],
  );
  await camera.open(EVENING);
  await camera.everybody();
  await game.do((g) => g.nav.push('campfire'));
  await camera.pass(0.5);
  await camera.everybody(1.5);
  await film(camera, 'campfire', { strokes: [tap(await camera.spot('campfire-home'), 1_000)] });
});
