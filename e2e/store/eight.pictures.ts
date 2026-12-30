/**
 * The eight pictures of docs/store/PICTURES.md, one state each. A state that looks poor gets another hour, other friends or another place for the
 * camera, never another rule: everything here can be played.
 */
import { content } from '@game/content';
import type { MoodId, SpeciesId } from '@game/core';
import { DEFAULT_AVATAR, nickname, strandsOf } from '@game/core';
import { personalPlace } from '@game/globe';
import type { Locator } from '@playwright/test';
import { LEGAL } from '../../apps/mobile/src/generated/legal.ts';
import { EDGE } from '../../apps/mobile/src/meet/edge.ts';
import { signUp } from '../support/family.ts';
import type { Game } from '../support/game.ts';
import { expect, test } from '../support/game.ts';
import { goOn, stopTime } from '../support/meet.ts';
import { closer, pull } from './camera.ts';
import type { Finger } from './shoot.ts';
import { begin, noFileMissing, pixelsPerPoint, shoot, shootKitchen } from './shoot.ts';

const known = (id: SpeciesId) => content.speciesById.get(id)!;
const part = (game: Game, id: string | RegExp): Locator => game.page.getByTestId(id).filter({ visible: true });

/** Who stands in which picture. The other pictures have no model. */
const CAST: Record<string, readonly SpeciesId[]> = {
  1: ['soxolo'],
  2: ['snoozle', 'plumpo', 'blankito'],
  3: ['snoozle', 'mallowink', 'plumpo', 'soxolo'],
  4: ['quiltimoth'],
  5: ['blankito'],
};
test.beforeEach(({ game }, info) => {
  noFileMissing(game);
  const number = Number.parseInt(info.title, 10);
  begin(number, CAST[number] ?? []);
});

/** Out for a walk together, in front of the painted sky: the 3D picture comes when everything is ready for it. */
async function outside(game: Game, at: string): Promise<void> {
  await pixelsPerPoint(game, 1);
  await game.open({ age: 'adult', at });
  await game.do(async (g) => {
    g.sandbox(true);
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    // a frog and a raincoat: the keeper is easy to find, also in a small picture
    g.stores.game.setState(({ player }) => {
      const { equipped } = player.wardrobe;
      const wardrobe = { ...player.wardrobe, equipped: { ...equipped, hat: 'hat-frog', outfit: 'outfit-raincoat' } };
      return { player: { ...player, wardrobe } };
    });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
}
/** The same phone, now with the 3D picture in its best quality. */
async function lightsOn(game: Game): Promise<void> {
  await game.reopen({ stage: true });
  await game.do((g) => {
    g.sandbox(true);
    g.quality('high');
  });
}
/** Nobody is in a hurry here: with three pixels per point a machine without a graphics card draws each of them for seconds. `longer` in seconds of the stage. */
const everything = (game: Game, longer: number): Promise<void> => game.everythingOnStage({ longer, seconds: 300 });

/** Somebody sits in the Mist. calm = it has got everything it needs, and only the ribbon is missing. */
async function meet(game: Game, who: SpeciesId, { calm = false } = {}): Promise<void> {
  await game.do(
    (g, { id, mood, calm }) => {
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      if (!calm) return;
      g.run({ type: 'purify.feeling', guess: mood });
      const now = () => g.stores.game.getState().player.encounter;
      while (now()?.phase === 'soothe') g.run({ type: 'purify.round', charm: now()!.charms[0]!, score: 1 });
    },
    { id: who, mood: known(who).mood, calm },
  );
  await game.at('encounter');
}

/** The dice lay three faces on the table. In every set the same ones, and three that nobody mixes up in a small picture. */
const FACES = ['grumpy', known('quiltimoth').mood, 'silly'] as const satisfies readonly MoodId[];

/** What it also does when somebody touches it. */
async function laugh(game: Game): Promise<void> {
  await game.do((g) => {
    const key = g.touchables().flatMap(({ tap }) => (tap?.on === 'creature' ? [tap.key] : []))[0]!;
    g.cue({ cue: 'clip', key, clip: 'happy' });
    g.cue({ cue: 'hearts', key });
  });
  await game.page.waitForTimeout(400);
}

test('1 · born from a sock', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await meet(game, 'soxolo', { calm: true });
  await lightsOn(game);
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await everything(game, 0.5);
  // the big button draws the ribbon by itself: a finger needs fifty steps, and each of them waits for a picture of the stage
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true }));
  await part(game, 'ribbon-hold-1').hover();
  await game.page.mouse.down();
  await expect.poll(async () => (await game.state()).player.encounter).toBeNull();
  await game.page.mouse.up();
  await expect(part(game, 'encounter-card')).toBeVisible();
  await stopTime(game);
  await game.do((g) => g.stores.device.getState().change({ bigButtons: false }));
  await closer(game, 1.4, 0.2);
  await everything(game, 2);
  await shoot(game, 1, { pose: () => laugh(game) });
});

/** Every globe has houses in other colours and trees in other places. In this one they leave the street free. */
const SALT = 'tukcT4K16BtOgbTnGk2Asw';
/** A street of the invented town that runs west, with a well at its end and lights in the windows. */
const STREET = { x: -127.1, y: 111.9, heading: 273 };
/**
 * Meters from the keeper: `ahead` along the street, `side` to the right. Nobody sits on a street, so five meters is the nearest there is. The camera
 * turns to whoever is nearest, and that is the one on the left.
 */
const AROUND = {
  upright: { left: { ahead: 18, side: -5.3 }, right: { ahead: 20, side: 5.2 }, well: { ahead: 27, side: -5.2 } },
  // as wide as it is high: the way ahead lies behind the day at the upper edge, and there is room to both sides
  square: { left: { ahead: 11, side: -6 }, right: { ahead: 14, side: 5.2 }, well: { ahead: 14, side: -9 } },
};

test('2 · the globe', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await game.do(async (g, salt) => {
    await g.place(400);
    await g.services.secure.set('globe', JSON.stringify({ ...g.stores.device.getState().globe!, salt }));
    g.parent(false);
    const friend = g.befriend('snoozle');
    g.run({ type: 'creature.buddy', uid: friend.uid });
  }, SALT);
  await lightsOn(game);
  // until the town has arrived the globe is a meadow, and there the same seed means another place
  await expect
    .poll(() => game.do((g) => Boolean(g.stores.world.getState().map?.attribution)), { timeout: 60_000 })
    .toBe(true);
  const { map, pos } = await game.do(async (g, { x, y, heading }) => {
    g.stores.world.setState({ pos: { x, y } });
    await g.move('steps');
    await g.walk(6, heading);
    // whoever sits here by chance has been met already, and half of the day is over
    const met = g
      .state()
      .world.near.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    g.stores.game.setState(({ player }) => {
      const claims = { ...player.claims, ...Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER])) };
      // as far as a family comes in this time, and no present that waits in one set and not in the other
      const outing = { ...player.outing!, activeMs: player.outing!.daylightMs * 0.55, meters: 640 };
      const quests = { ...player.quests, walk: player.quests.walk.map((quest) => ({ ...quest, claimed: true })) };
      return { player: { ...player, personal: [], walkWell: null, claims, outing, quests } };
    });
    const { map, pos } = g.stores.world.getState();
    return { map: map!, pos: pos! };
  }, STREET);
  const { width, height } = game.page.viewportSize()!;
  const around = width > height ? AROUND.square : AROUND.upright;
  const turn = (STREET.heading * Math.PI) / 180;
  /** The place of a creature comes out of its seed: which one leads to this spot? */
  const seedAt = ({ ahead, side }: { ahead: number; side: number }) => {
    const x = pos.x + ahead * Math.sin(turn) + side * Math.cos(turn);
    const y = pos.y + ahead * Math.cos(turn) - side * Math.sin(turn);
    const away = (seed: number) => {
      const place = personalPlace(map, pos, seed);
      return Math.hypot(place.x - x, place.y - y);
    };
    return Array.from({ length: 1200 }, (_, i) => i + 1).reduce((best, seed) =>
      away(seed) < away(best) ? seed : best,
    );
  };
  await game.do(
    (g, { left, right, well }) => {
      g.call('plumpo', { placeSeed: left });
      g.call('blankito', { placeSeed: right });
      const now = g.now();
      const walkWell = { id: 'w-picture', placeSeed: well, bornAt: now, expiresAt: now + 3_600_000 };
      g.stores.game.setState(({ player }) => ({ player: { ...player, walkWell } }));
    },
    { left: seedAt(around.left), right: seedAt(around.right), well: seedAt(around.well) },
  );
  // the keeper turns round to us: a face says more than the back of a hat
  await game.do((g, heading) => g.stores.world.setState({ headingDeg: heading }), (STREET.heading + 150) % 360);
  // it has come a long way, and a new part of the town is drawn. The camera takes its time
  await everything(game, 9);
  // it looks at the one on the left. A little to the right, and nobody is cut in half at the edge
  await pull(game, width > height ? -40 : -20, 0, 0.42);
  await everything(game, 0.5);
  // "An invented town, not a real map" is for people who test, and it speaks only English
  await game.page.getByText(map.attribution).evaluateAll((notes) => {
    for (const note of notes) (note as HTMLElement).style.visibility = 'hidden';
  });
  await shoot(game, 2, { keeper: true });
});

test('3 · the campfire', async ({ game }) => {
  await outside(game, '2026-05-30T20:30');
  await game.do(async (g, friends) => {
    await g.walk(840, 45);
    for (const id of friends) g.befriend(id);
  }, CAST[3]!);
  await lightsOn(game);
  await game.do((g) => g.nav.push('campfire'));
  await expect(part(game, 'campfire-home')).toBeVisible();
  await everything(game, 0.5);
  // from "Our steps" to "Who we met"
  await game.tap('Next');
  await closer(game, 1.4, 0.2);
  // a little to the left of the middle: from here nobody hides behind the keeper or the fire
  await pull(game, 45, 0, 0.2);
  await pull(game, 0, 50, 0.2);
  await everything(game, 2);
  await shoot(game, 3);
});

test('4 · how it feels', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await meet(game, 'quiltimoth');
  await game.do((g, faces) => {
    g.stores.game.setState(({ player }) => ({
      player: { ...player, encounter: { ...player.encounter!, feelings: [...faces] } },
    }));
  }, FACES);
  await lightsOn(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  await everything(game, 2);
  // "Ask each other" what? Its face has to be free
  await shoot(game, 4, { clear: { left: 0.4, right: 0.6, top: 0.27, bottom: 0.41, below: 176 } });
});

/** Two fingers begin at their ends of the ribbon and stop in the middle of their way. They stay on the glass. */
async function halfADuet(game: Game, who: SpeciesId, share: number): Promise<Finger[]> {
  await part(game, 'ribbon-hands').click();
  const glass = part(game, 'ribbon-glass');
  await expect(glass).toBeVisible();
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await game.page.waitForTimeout(1_000);
  const { x: left, y: top, width } = (await glass.boundingBox())!;
  const size = width - EDGE * 2;
  const ways = strandsOf(known(who).seal, true).map((line) =>
    line.map(({ x, y }) => ({ x: left + EDGE + x * size, y: top + EDGE + y * size })),
  );
  const at = (step: number) =>
    ways.map((way, id) => ({ ...way[Math.round(((way.length - 1) * share * step) / STEPS)]!, id }));
  const hand = await game.page.context().newCDPSession(game.page);
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0).slice(0, 1) });
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let step = 1; step <= STEPS; step++)
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(step) });
  // one big, one small
  return at(STEPS).map(({ x, y }, i) => ({ x, y, radius: i ? 22 : 34 }));
}
const STEPS = 14;

test('5 · one ribbon, two fingers', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await meet(game, 'blankito', { calm: true });
  await lightsOn(game);
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await everything(game, 2);
  const fingers = await halfADuet(game, 'blankito', 0.6);
  await stopTime(game);
  await shoot(game, 5, { fingers });
  await goOn(game);
});

test('6 · a real kitchen', async ({ page }) => {
  await shootKitchen(page);
});

test('7 · a festival', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    await g.festival('home-lights');
    g.run({ type: 'flag', key: 'seen:festival:home-lights', value: Number(g.time().slice(0, 4)) });
    g.nav.push('festival');
  });
  await game.at('festival');
  await shoot(game, 7);
});

/** From the lists of the game, and in every set the same family. */
const [GROWN_UP, CHILD] = [nickname(26), nickname(7)];

test('8 · the rules', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g, name) => {
    g.stores.game.setState(({ player }) => ({
      player: { ...player, profile: { ...player.profile, nickname: name } },
    }));
  }, GROWN_UP);
  await signUp(game);
  // a child that does not look like its mother: two different faces on one page
  const id = await game.do(
    async (g, kid) => {
      g.parent(true);
      const { playerId } = await g.services.net.call('POST /v1/family/kids', { body: kid });
      await g.stores.session.getState().refresh();
      return playerId;
    },
    {
      nickname: CHILD,
      ageBand: 'kid' as const,
      avatar: {
        ...DEFAULT_AVATAR,
        hair: 'curly' as const,
        hairColor: 'black' as const,
        skin: 's5' as const,
        color: '#2fa79b',
      },
      consentVersion: LEGAL.en['parental-consent'].version,
    },
  );
  await game.do((g, playerId) => {
    g.grownUp('yes');
    g.nav.push('safety', { playerId });
  }, id);
  await expect(part(game, 'rule-day')).toBeVisible();
  await shoot(game, 8);
});
