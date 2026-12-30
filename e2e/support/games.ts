/**
 * The eight soothing games in a browser: time that passes only when the test says so, and a hand for every game that does what a child does.
 *
 *   await holdTime(game);
 *   await pass(game, 1.5);                                     one and a half seconds, on a busy computer, too
 *   for await (const moment of play(game, { spec }))           the hand stops where something is worth a picture
 *     await game.picture(`${spec.id}-${moment}`);
 *
 * The games count drawn frames, and a busy computer draws only few of them. With held time every run is the same run, and a picture shows the
 * same moment in both languages. The hands know things by their English names, as a screen reader says them.
 */
import type { MiniGameId, MiniGameSpec, Vec2 } from '@game/core';
import { Rng } from '@game/core';
import type { Locator } from '@playwright/test';
import { lullaby } from '../../apps/mobile/src/games/models/lullaby.ts';
import { MOVES } from '../../apps/mobile/src/games/models/row.ts';
import { tippyTap } from '../../apps/mobile/src/games/models/tippy-tap.ts';
import { LULLABY } from '../../apps/mobile/src/games/numbers.ts';
import type { Game } from './game.ts';
import { doubleTap } from './voice.ts';

/** One drawn picture stands for so much time, as on a very tired phone. From 100 on the games would count less than has passed. */
const FRAME_MS = 80;

declare global {
  interface Window {
    /** Held time: lets so many milliseconds pass and answers when they are drawn. */
    letPass?(ms: number): Promise<void>;
    /** The time runs on by itself, from where it stands. */
    letGo?(): void;
  }
}

/** From now on time stands still in the app. Everything is still drawn, so a new language or another size can be seen. */
export const holdTime = (game: Game): Promise<void> =>
  game.page.evaluate(async (frame) => {
    const draw = window.requestAnimationFrame.bind(window);
    const clock = performance.now.bind(performance);
    let now = await new Promise<number>(draw);
    let held = true;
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
      if (held) draw(keepDrawing);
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
    window.letGo = () => {
      held = false;
      const behind = clock() - now;
      performance.now = () => clock() - behind;
      window.requestAnimationFrame = (then) => draw((stamp) => then(stamp - behind));
    };
  }, FRAME_MS);
/** The time runs again, for whatever comes after the game. */
export const letTimeRun = (game: Game): Promise<void> => game.page.evaluate(() => window.letGo!());

/** So many seconds pass in the app. */
export const pass = (game: Game, seconds: number): Promise<void> =>
  game.page.evaluate((ms) => window.letPass!(ms), seconds * 1000);

export interface Played {
  spec: MiniGameSpec;
  /** With big buttons: touches things instead of the gesture. */
  big?: boolean;
  /** With a screen reader: hears the names of things, and never knows where they are. */
  reader?: boolean;
}
/** shows = the game shows what has to be repeated. plays = in the middle of it, each hand comes here once. */
export type Moment = 'shows' | 'plays';
type Hand = (game: Game, played: Played) => AsyncGenerator<Moment>;

const seen = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
/** Is there still something to play with? */
const plays = (game: Game): Promise<boolean> => seen(game, 'game-glass').isVisible();

async function middleOf(thing: Locator): Promise<Vec2> {
  const box = await thing.first().boundingBox();
  if (!box) throw new Error(`Nothing to be seen of ${thing}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** A touch at the place of something. The glass above it takes the finger. */
export async function touch(game: Game, thing: Locator): Promise<void> {
  const { x, y } = await middleOf(thing);
  await game.page.mouse.click(x, y);
}
const tap = (game: Game, thing: Locator, reader = false): Promise<void> =>
  reader ? doubleTap(thing) : touch(game, thing);
/** The finger lies down on something and stays there. */
async function layOn(game: Game, thing: Locator): Promise<Vec2> {
  const at = await middleOf(thing);
  await game.page.mouse.move(at.x, at.y);
  await game.page.mouse.down();
  return at;
}

/** A child holds the phone with both hands: one thumb lies at the edge of the glass until the end, and the other hand plays. */
export async function restAThumb(game: Game): Promise<void> {
  const { x, y, height } = (await seen(game, 'game-glass').boundingBox())!;
  const hand = await game.page.context().newCDPSession(game.page);
  await hand.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + 14, y: y + height * 0.7 }],
  });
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
  async *'big-breaths'(game, { big, reader }) {
    const { mouse } = game.page;
    const pad = game.control('Hold here to breathe in');
    const { x, y } = await middleOf(pad);
    await mouse.move(x, y);
    let holds = false;
    for (let turn = 0; await plays(game); turn++) {
      const inward = await game.text('Breathe in').isVisible();
      if (inward !== holds) {
        if (reader) await doubleTap(pad);
        else {
          if (inward || big) await mouse.down();
          if (!inward || big) await mouse.up();
        }
        holds = inward;
      }
      if (turn === 7) yield 'plays';
      await pass(game, 0.3);
    }
    await mouse.up();
  },

  /** Rubs from side to side, or pats without any hurry. */
  async *'warm-heart'(game, { big, reader }) {
    const { mouse } = game.page;
    const heart = game.control('A cold little heart');
    const pats = big || reader;
    const { x, y } = pats ? await middleOf(heart) : await layOn(game, heart);
    for (let turn = 1; await plays(game); turn++) {
      if (pats) await tap(game, heart, reader);
      else for (const side of [48, -48]) await mouse.move(x + side, y + (turn % 3) * 6);
      if (turn === (pats ? 6 : 11)) yield 'plays';
      await pass(game, pats ? 0.7 : 0.35);
    }
    await mouse.up();
  },

  /** Rests. With big buttons it does not even do that. */
  async *statue(game, { big, reader }) {
    const hand = game.control('Rest a finger here');
    if (!big) await (reader ? doubleTap(hand) : layOn(game, hand));
    await pass(game, 2);
    yield 'plays';
    while (await plays(game)) await pass(game, 0.5);
    await game.page.mouse.up();
  },

  async *'night-lights'(game, { reader }) {
    const order = yield* watch(game);
    for (const [i, choice] of order.entries()) {
      await tap(game, game.control(/ lantern$/).nth(choice), reader);
      await pass(game, 0.4);
      if (i === 1) yield 'plays';
    }
  },

  /** Lets the sky fill for a while, then pops everything that laughs. */
  async *'tickle-bubbles'(game, { reader }) {
    const laughs = game.control('A laughing bubble');
    await tap(game, reader ? laughs : seen(game, 'bubble'), reader);
    await pass(game, 1.7);
    yield 'plays';
    const glass = (await seen(game, 'game-glass').boundingBox())!;
    while (reader && (await plays(game))) {
      // with big buttons only the one with a cold may be there for a moment
      if (await laughs.isVisible()) await doubleTap(laughs);
      await pass(game, 0.5);
    }
    while (await plays(game)) {
      for (const bubble of await seen(game, 'bubble').all()) {
        const box = await bubble.boundingBox({ timeout: 500 }).catch(() => null);
        if (!box || box.y < glass.y || box.y + box.height > glass.y + glass.height) continue;
        await game.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        break;
      }
      await pass(game, 0.2);
    }
  },

  /** The first touch starts the rhythm, then one touch in every beat. */
  async *'tippy-tap'(game, { spec, big = false, reader }) {
    const { gap, steps } = tippyTap.begin(spec, new Rng(0), big);
    const feet = game.control('Two feet that want to hop');
    await tap(game, feet, reader);
    for (let hop = 1; hop <= steps; hop++) {
      await pass(game, gap - 0.16);
      if (hop === 2) yield 'plays';
      await pass(game, 0.16);
      await tap(game, feet, reader);
    }
  },

  /** Swipes over the picture, every second time from the arrow on the other side. With big buttons it presses the arrows. */
  async *copycat(game, { big, reader }) {
    const { mouse } = game.page;
    const order = yield* watch(game);
    const arrow = (move: number): Locator => seen(game, `game-${MOVES[move]!}`);
    const ways: readonly Vec2[] = [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ];
    for (const [i, move] of order.entries()) {
      // the arrows are ordinary buttons
      if (reader) await arrow(move).dispatchEvent('click');
      else if (big) await touch(game, arrow(move));
      else {
        const { x, y } = await middleOf(i % 2 ? arrow((move + 2) % 4) : seen(game, 'game-glass'));
        await mouse.move(x, y);
        await mouse.down();
        for (const far of [20, 45, 70]) await mouse.move(x + ways[move]!.x * far, y + ways[move]!.y * far);
        await mouse.up();
      }
      await pass(game, 0.25);
      if (i === 1) yield 'plays';
      await pass(game, 0.25);
    }
  },

  /** From side to side, slowly. With big buttons to the moon and to the star. */
  async *lullaby(game, { spec, big = false, reader }) {
    const { mouse } = game.page;
    const { slow, steps } = lullaby.begin(spec, new Rng(0), big);
    const [half, parts] = [LULLABY.way * 0.6, 8];
    const moon = game.control('A moon that wants to be rocked');
    for (let swing = 0; reader && (await plays(game)); swing++) {
      await doubleTap(moon);
      if (swing === 2) yield 'plays';
      await pass(game, slow * 1.15);
    }
    if (reader) return;
    const { x, y } = big ? { x: 0, y: 0 } : await layOn(game, moon);
    let side = -1;
    if (!big) await mouse.move(x - half, y);
    for (let swing = 0; swing <= steps && (await plays(game)); swing++) {
      side = -side;
      if (big) {
        await touch(game, seen(game, swing % 2 ? 'game-star' : 'game-moon'));
        await pass(game, 0.6);
        if (swing === 2) yield 'plays';
        await pass(game, Math.max(slow, LULLABY.sways) - 0.55);
        continue;
      }
      for (let part = 1; part <= parts; part++) {
        await mouse.move(x + side * half * ((part * 2) / parts - 1), y);
        await pass(game, (slow * 1.15) / parts);
      }
      if (swing === 2) yield 'plays';
    }
    await mouse.up();
  },
};

/** Plays until the end. Whoever only wants to get through does nothing at the moments. */
export async function* play(game: Game, played: Played): AsyncGenerator<Moment> {
  yield* HANDS[played.spec.id](game, played);
  // a small joy, then the game goes away
  while (await plays(game)) await pass(game, 0.3);
}
