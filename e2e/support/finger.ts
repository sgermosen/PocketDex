/** Eyes, fingers, legs and a phone for somebody who plays the first day (tools/finger/play.ts), here in the browser. */
import type { Vec2 } from '@game/core';
import { BALANCE } from '@game/core';
import type { Hand, Legs, Phone } from '../../tools/finger/body.ts';
import type { Pane, Thing } from '../../tools/finger/reading.ts';
import type { Game, OpenOptions } from './game.ts';
import { PATIENCE } from './game.ts';

/** Runs in the page. Everything that has a name, words or an answer to a touch, in the order in which it is painted. */
function look(): Thing[] {
  const things: Thing[] = [];
  const PRESSED = 'button, a[href], [tabindex="0"]';
  const visit = (node: Element, around: number, hidden: boolean): void => {
    // whatever listens to gestures has a wrapper without a box of its own around it, and a browser calls such a wrapper invisible
    const seen = node.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    if (!seen && getComputedStyle(node).display !== 'contents') return;
    const quiet = hidden || node.getAttribute('aria-hidden') === 'true';
    const id = node.getAttribute('data-testid');
    const label = node.getAttribute('aria-label');
    const text = [...node.childNodes].map((one) => (one.nodeType === Node.TEXT_NODE ? one.nodeValue : '')).join('');
    const press = node.matches(PRESSED);
    let place = around;
    if (id || label || text.trim() || press) {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      place = things.length;
      things.push({
        in: around,
        at: [
          Math.max(0, left),
          Math.max(0, top),
          Math.min(window.innerWidth, right),
          Math.min(window.innerHeight, bottom),
        ],
        read: !quiet,
        ...(id && { id }),
        ...(label && { label }),
        ...(text.trim() && { text }),
        ...(press && { press }),
        ...(node.getAttribute('aria-disabled') === 'true' && { off: true }),
      });
    }
    for (const child of node.children) visit(child, place, quiet);
  };
  visit(document.body, -1, false);
  return things;
}

/** Where a finger is that has done this share of its way. Every piece takes the same time, as in Finger.java. */
function along(line: readonly Vec2[], share: number): Vec2 {
  const way = share * (line.length - 1);
  const from = line[Math.floor(way)]!;
  const to = line[Math.min(line.length - 1, Math.floor(way) + 1)]!;
  return { x: from.x + (to.x - from.x) * (way % 1), y: from.y + (to.y - from.y) * (way % 1) };
}
const PICTURE_MS = 16;

async function handOf({ page }: Game): Promise<Hand> {
  const glass = await page.context().newCDPSession(page);
  const looks = { count: 0, ms: 0 };
  return {
    looks,
    async look(): Promise<Pane[]> {
      const start = Date.now();
      const things = await page.evaluate(look);
      looks.count++;
      looks.ms += Date.now() - start;
      return [{ app: APP, system: false, things }];
    },
    async draw(ms, ...lines) {
      const touchPoints = (share: number) => lines.map((line, id) => ({ ...along(line, share), id }));
      for (let n = 1; n <= lines.length; n++)
        await glass.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints(0).slice(0, n) });
      for (const start = Date.now(); Date.now() - start < ms; await page.waitForTimeout(PICTURE_MS))
        await glass.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: touchPoints(Math.min(1, (Date.now() - start) / ms)),
        });
      await glass.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints(1) });
      await glass.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    end() {},
  };
}

/** Steps at once, then a rest. Whoever runs past somebody never meets them. */
const STEPS = 4;
const REST_MS = 100;

/** A child that walks twenty times as quickly as others. The clock of the game goes with every step. */
function legsOf(game: Game): Legs {
  const metres = STEPS * BALANCE.movement.strideM.kid;
  let done = 0;
  let going = false;
  let way = Promise.resolve();
  const walk = async (): Promise<void> => {
    while (going) {
      await game.do((g, more) => g.walk(more), metres);
      done += STEPS;
      await game.page.waitForTimeout(REST_MS);
    }
  };
  return {
    steps: () => done,
    walk() {
      if (going) return;
      going = true;
      way = walk();
    },
    async stand() {
      going = false;
      await way;
    },
    end() {
      going = false;
    },
  };
}

const APP = 'browser';
function phoneOf(game: Game, stage: boolean): Phone {
  const { width, height } = game.page.viewportSize()!;
  let closed = false;
  return {
    app: APP,
    width,
    height,
    density: 1,
    patience: 30_000 * PATIENCE,
    async open() {
      if (closed) await game.reopen({ stage });
      closed = false;
    },
    close() {
      closed = true;
    },
    back: () => game.do((g) => g.nav.back()),
    photo: () => game.page.screenshot(),
    busy: () => '',
    felt: () => [],
    gone: () => false,
  };
}

export const bodyOf = async (
  game: Game,
  { stage = false }: Pick<OpenOptions, 'stage'> = {},
): Promise<{ hand: Hand; legs: Legs; phone: Phone }> => ({
  hand: await handOf(game),
  legs: legsOf(game),
  phone: phoneOf(game, stage),
});
