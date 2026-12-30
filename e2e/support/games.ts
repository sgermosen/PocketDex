/**
 * The eight soothing games in a browser: time that passes only when the test says so, and a hand for every game that does what a child does.
 *
 *   await holdTime(game);
 *   await pass(game, 1.5);                                     one and a half seconds, on a busy computer, too
 *   for await (const moment of play(game, { spec }))           the hand stops where something is worth a picture
 *     await game.picture(`${spec.id}-${moment}`);
 *
 * The games count drawn frames, and a busy computer draws only few of them. With held time every run is the same run, and a picture shows the
 * same moment in both languages. The hands know things by their English names, as a screen reader says them. They play with the mouse, or
 * with a finger beside a thumb that rests on the glass: `play(game, { spec, finger: await besideAThumb(game) })`.
 */
import type { MiniGameId, MiniGameSpec, Vec2 } from '@game/core';
import { Rng } from '@game/core';
import type { Locator, Mouse } from '@playwright/test';
import { lullaby } from '../../apps/mobile/src/games/models/lullaby.ts';
import { MOVES } from '../../apps/mobile/src/games/models/row.ts';
import { tippyTap } from '../../apps/mobile/src/games/models/tippy-tap.ts';
import { LULLABY } from '../../apps/mobile/src/games/numbers.ts';
import type { Game } from './game.ts';

/** One drawn picture stands for so much time, as on a very tired phone. From 100 on the games would count less than has passed. */
const FRAME_MS = 80;

declare global {
  interface Window {
    /** Held time: lets so many milliseconds pass and answers when they are drawn. */
    letPass?(ms: number): Promise<void>;
  }
}

/** From now on time stands still in the app. Everything is still drawn, so a new language or another size can be seen. */
export const holdTime = (game: Game): Promise<void> =>
  game.page.evaluate(async (frame) => {
    const draw = window.requestAnimationFrame.bind(window);
    let now = await new Promise<number>(draw);
    let left = 0;
    let drawn = now;
    let passed: (() => void) | null = null;
    /** Once for every drawn picture, whoever asks first. */
    const turn = (stamp: number): void => {
      if (stamp === drawn) return;
      drawn = stamp;
      if (left <= 0) {
        passed?.();
        passed = null;
      }
      const step = Math.min(frame, left);
      left -= step;
      now += step;
    };
    const keepDrawing = (stamp: number): void => {
      turn(stamp);
      draw(keepDrawing);
    };
    draw(keepDrawing);
    performance.now = () => now;
    window.requestAnimationFrame = (then) =>
      draw((stamp) => {
        turn(stamp);
        then(now);
      });
    window.letPass = (ms) =>
      new Promise((done) => {
        left = ms;
        passed = done;
      });
  }, FRAME_MS);

/** So many seconds pass in the app. */
export const pass = (game: Game, seconds: number): Promise<void> =>
  game.page.evaluate((ms) => window.letPass!(ms), seconds * 1000);

/** What touches the glass: the mouse, or a finger. */
export type Finger = Pick<Mouse, 'move' | 'down' | 'up' | 'click'>;
export interface Played {
  spec: MiniGameSpec;
  /** With big buttons: touches things instead of the gesture. */
  big?: boolean;
  /** Left out: the mouse. */
  finger?: Finger;
}
/** shows = the game shows what has to be repeated. plays = in the middle of it, each hand comes here once. */
export type Moment = 'shows' | 'plays';
type Hand = (game: Game, played: Played, finger: Finger) => AsyncGenerator<Moment>;

const seen = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
/** Is there still something to play with? */
const plays = (game: Game): Promise<boolean> => seen(game, 'game-glass').isVisible();

async function middleOf(thing: Locator): Promise<Vec2> {
  const box = await thing.first().boundingBox();
  if (!box) throw new Error(`Nothing to be seen of ${thing}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** A touch at the place of something. The glass above it takes the finger. */
export async function touch(finger: Finger, thing: Locator): Promise<void> {
  const { x, y } = await middleOf(thing);
  await finger.click(x, y);
}
/** The finger lies down on something and stays there. */
async function layOn(finger: Finger, thing: Locator): Promise<Vec2> {
  const at = await middleOf(thing);
  await finger.move(at.x, at.y);
  await finger.down();
  return at;
}

/** A child holds the phone with both hands: one thumb lies at the edge of the glass all the time, and a finger beside it plays. */
export async function besideAThumb(game: Game): Promise<Finger> {
  const glass = (await seen(game, 'game-glass').boundingBox())!;
  // whoever lifts a finger lifts all of the same hand, so each of them has its own
  const [left, right] = [await handOf(game), await handOf(game)];
  await left('touchStart', { x: glass.x + 14, y: glass.y + glass.height * 0.7, id: 0 });
  let at = { x: 0, y: 0, id: 1 };
  let rests = false;
  const finger: Finger = {
    async move(x, y) {
      at = { ...at, x, y };
      if (rests) await right('touchMove', at);
    },
    async down() {
      rests = true;
      await right('touchStart', at);
    },
    async up() {
      if (rests) await right('touchEnd');
      rests = false;
    },
    async click(x, y) {
      await finger.move(x, y);
      await finger.down();
      await finger.up();
    },
  };
  return finger;
}
async function handOf({ page }: Game) {
  const hand = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...touchPoints: Array<Vec2 & { id: number }>) =>
    hand.send('Input.dispatchTouchEvent', { type, touchPoints });
}

/** Watches what is shown, and remembers it, until it is the child's turn. */
async function* watch(game: Game): AsyncGenerator<Moment, number[]> {
  const order: number[] = [];
  let before = '';
  while (!(await seen(game, 'game-again').isVisible())) {
    const [shown] = await game.page.getByTestId(/^game-shows-/).all();
    const now = (await shown?.getAttribute('data-testid')) ?? '';
    // between two of them there is always a pause, so the same one twice is two
    if (now && !before) {
      order.push(Number(now.replace('game-shows-', '')));
      if (order.length === 2) {
        await pass(game, 0.15);
        yield 'shows';
      }
    }
    before = now;
    await pass(game, 0.1);
  }
  return order;
}

const HANDS: Record<MiniGameId, Hand> = {
  /** Holds as long as the lantern says "in". With big buttons it only touches when the word changes. */
  async *'big-breaths'(game, { big }, finger) {
    const pad = await middleOf(game.control('Hold here to breathe in'));
    await finger.move(pad.x, pad.y);
    let holds = false;
    for (let turn = 0; await plays(game); turn++) {
      const inward = await game.text('Breathe in').isVisible();
      if (inward !== holds) {
        if (inward || big) await finger.down();
        if (!inward || big) await finger.up();
        holds = inward;
      }
      if (turn === 7) yield 'plays';
      await pass(game, 0.3);
    }
    await finger.up();
  },

  /** Rubs from side to side, or pats without any hurry. */
  async *'warm-heart'(game, { big }, finger) {
    const heart = game.control('A cold little heart');
    const { x, y } = big ? await middleOf(heart) : await layOn(finger, heart);
    for (let turn = 1; await plays(game); turn++) {
      if (big) await finger.click(x, y);
      else for (const side of [48, -48]) await finger.move(x + side, y + (turn % 3) * 6);
      if (turn === (big ? 6 : 11)) yield 'plays';
      await pass(game, big ? 0.7 : 0.35);
    }
    await finger.up();
  },

  /** Rests. With big buttons it does not even do that. */
  async *statue(game, { big }, finger) {
    if (!big) await layOn(finger, game.control('Rest a finger here'));
    await pass(game, 2);
    yield 'plays';
    while (await plays(game)) await pass(game, 0.5);
    await finger.up();
  },

  async *'night-lights'(game, _, finger) {
    const order = yield* watch(game);
    for (const [i, choice] of order.entries()) {
      await touch(finger, game.control(/ lantern$/).nth(choice));
      await pass(game, 0.4);
      if (i === 1) yield 'plays';
    }
  },

  /** Lets the sky fill for a while, then pops everything that laughs. */
  async *'tickle-bubbles'(game, _, finger) {
    await touch(finger, seen(game, 'bubble'));
    await pass(game, 1.7);
    yield 'plays';
    const glass = (await seen(game, 'game-glass').boundingBox())!;
    while (await plays(game)) {
      for (const bubble of await seen(game, 'bubble').all()) {
        const box = await bubble.boundingBox({ timeout: 500 }).catch(() => null);
        if (!box || box.y < glass.y || box.y + box.height > glass.y + glass.height) continue;
        await finger.click(box.x + box.width / 2, box.y + box.height / 2);
        break;
      }
      await pass(game, 0.2);
    }
  },

  /** The first touch starts the rhythm, then one touch in every beat. */
  async *'tippy-tap'(game, { spec, big = false }, finger) {
    const { gap, steps } = tippyTap.begin(spec, new Rng(0), big);
    const feet = game.control('Two feet that want to hop');
    await touch(finger, feet);
    for (let hop = 1; hop <= steps; hop++) {
      await pass(game, gap - 0.16);
      if (hop === 2) yield 'plays';
      await pass(game, 0.16);
      await touch(finger, feet);
    }
  },

  /** Swipes over the picture, or presses the arrows. */
  async *copycat(game, { big }, finger) {
    const order = yield* watch(game);
    const { x, y } = await middleOf(seen(game, 'game-glass'));
    const ways: readonly Vec2[] = [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ];
    for (const [i, move] of order.entries()) {
      if (big) await seen(game, `game-${MOVES[move]!}`).click();
      else {
        await finger.move(x, y);
        await finger.down();
        for (const far of [20, 45, 70]) await finger.move(x + ways[move]!.x * far, y + ways[move]!.y * far);
        await finger.up();
      }
      await pass(game, 0.25);
      if (i === 1) yield 'plays';
      await pass(game, 0.25);
    }
  },

  /** From side to side, slowly. With big buttons to the moon and to the star. */
  async *lullaby(game, { spec, big = false }, finger) {
    const { slow, steps } = lullaby.begin(spec, new Rng(0), big);
    const [half, parts] = [LULLABY.way * 0.6, 8];
    const { x, y } = big ? { x: 0, y: 0 } : await layOn(finger, game.control('A moon that wants to be rocked'));
    let side = -1;
    if (!big) await finger.move(x - half, y);
    for (let swing = 0; swing <= steps && (await plays(game)); swing++) {
      side = -side;
      if (big) {
        await seen(game, swing % 2 ? 'game-star' : 'game-moon').click();
        await pass(game, 0.6);
        if (swing === 2) yield 'plays';
        await pass(game, Math.max(slow, LULLABY.sways) - 0.55);
        continue;
      }
      for (let part = 1; part <= parts; part++) {
        await finger.move(x + side * half * ((part * 2) / parts - 1), y);
        await pass(game, (slow * 1.15) / parts);
      }
      if (swing === 2) yield 'plays';
    }
    await finger.up();
  },
};

/** Plays until the end. Whoever only wants to get through does nothing at the moments. */
export async function* play(game: Game, played: Played): AsyncGenerator<Moment> {
  yield* HANDS[played.spec.id](game, played, played.finger ?? game.page.mouse);
  // a small joy, then the game goes away
  while (await plays(game)) await pass(game, 0.3);
}
