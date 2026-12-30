/**
 * On a phone the fingers live on another thread than the app, and what one of them says to the other waits until it has time. A browser has only
 * one thread, so no browser test sees that. Here both have a queue, and the app may be as busy as the test likes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Way {
  to: number;
  done: ((finished: boolean) => void) | undefined;
}
interface Touches {
  changedTouches: Array<{ id: number; x: number }>;
}
interface Pan {
  onTouchesDown(event: Touches): void;
  onTouchesMove(event: Touches): void;
  onTouchesUp(event: Touches): void;
  onActivate(): void;
  onUpdate(event: { velocityX: number }): void;
  onDeactivate(event: { velocityX: number; canceled: boolean }): void;
  onFinalize(): void;
}

const phone = vi.hoisted(() => ({
  /** What the fingers have told the app, and what the app has told the fingers. */
  toApp: [] as Array<() => void>,
  toFingers: [] as Array<() => void>,
  inApp: true,
  ways: new Map<object, { to: number; done: ((finished: boolean) => void) | undefined }>(),
  hooks: [] as unknown[],
  at: 0,
  effects: [] as Array<() => void>,
  pan: null as unknown,
}));

vi.mock('react', () => {
  const kept = <T>(make: () => T): T => {
    const place = phone.at++;
    if (!(place in phone.hooks)) phone.hooks[place] = make();
    return phone.hooks[place] as T;
  };
  return {
    useRef: (current: unknown) => kept(() => ({ current })),
    useCallback: (work: unknown) => kept(() => work),
    useState: (first: unknown) => {
      const box = kept(() => {
        const state = { value: first, set: (next: unknown) => void (state.value = next) };
        return state;
      });
      return [box.value, box.set];
    },
    useEffect: (work: () => void, needs: unknown[]) => {
      const last = kept(() => ({ needs: null as unknown[] | null }));
      if (last.needs?.every((one, i) => one === needs[i])) return;
      last.needs = needs;
      phone.effects.push(work);
    },
  };
});
vi.mock('react-native-reanimated', () => ({
  Easing: { quad: null, out: () => null, inOut: () => null },
  withTiming: (to: number, _how: unknown, done?: Way['done']) => ({ to, done }),
  useSharedValue: (first: number) => {
    const place = phone.at++;
    if (!(place in phone.hooks)) {
      let now: unknown = first;
      const shared = {
        get value() {
          return now;
        },
        set value(next: unknown) {
          const put = (): void => {
            const before = phone.ways.get(shared);
            phone.ways.delete(shared);
            before?.done?.(false);
            if (typeof next === 'object' && next && 'done' in next) phone.ways.set(shared, next as Way);
            else now = next;
          };
          if (phone.inApp) phone.toFingers.push(put);
          else put();
        },
      };
      phone.hooks[place] = shared;
    }
    return phone.hooks[place];
  },
}));
vi.mock('react-native-worklets', () => ({
  scheduleOnRN: (work: (...all: unknown[]) => void, ...all: unknown[]) => phone.toApp.push(() => work(...all)),
}));
vi.mock('react-native-gesture-handler', () => ({ usePanGesture: (pan: unknown) => pan }));
vi.mock('../../src/ui/index.ts', async () => ({
  ...(await import('../../src/ui/course.ts')),
  feel: { page: vi.fn() },
  useTheme: () => ({ calm: false }),
  glide: (to: number, _calm: boolean, _spring: string, done: () => void) => ({
    to,
    done: (finished: boolean) => void (finished && phone.toApp.push(done)),
  }),
}));

// here nothing is drawn, so this is a function like any other
import { goesOver } from '../../src/features/album/turning.ts';
import { useTurning as openBook } from '../../src/features/album/use-turning.ts';

const PAGES = 6;
let book: ReturnType<typeof openBook>;
let bound = { first: 0, pages: PAGES };

function draw(): void {
  phone.at = 0;
  book = openBook(bound.first, bound.pages, 400);
  phone.pan = book.drag;
  for (const work of phone.effects.splice(0)) work();
}
/** The app has time again, and hears everything in its order. */
function appWakes(): void {
  phone.inApp = true;
  while (phone.toApp.length) phone.toApp.shift()!();
  draw();
}
function fingersHear(): void {
  phone.inApp = false;
  while (phone.toFingers.length) phone.toFingers.shift()!();
}
/** Whatever moves arrives. */
function pagesLand(): void {
  phone.inApp = false;
  for (const [shared, { to, done }] of [...phone.ways]) {
    phone.ways.delete(shared);
    (shared as { value: number }).value = to;
    done?.(true);
  }
}
function rest(): void {
  for (let i = 0; i < 20; i++) {
    appWakes();
    fingersHear();
    pagesLand();
  }
  appWakes();
}
/** What the gesture tells about the fingers on the glass, in the order of the library. It begins when their middle has moved 14 points. */
const glass = {
  fingers: new Map<number, { from: number; x: number }>(),
  begun: false,
  tell(work: (pan: Pan) => void): void {
    phone.inApp = false;
    work(phone.pan as Pan);
  },
  down(id: number, x: number): void {
    glass.fingers.set(id, { from: x, x });
    glass.tell((pan) => pan.onTouchesDown({ changedTouches: [{ id, x }] }));
  },
  move(id: number, x: number, velocityX = 0): void {
    glass.fingers.get(id)!.x = x;
    const all = [...glass.fingers.values()];
    const middle = all.reduce((sum, one) => sum + one.x - one.from, 0) / all.length;
    const begins = !glass.begun && Math.abs(middle) > 14;
    glass.begun ||= begins;
    glass.tell((pan) => {
      pan.onTouchesMove({ changedTouches: [{ id, x }] });
      if (begins) pan.onActivate();
      if (glass.begun) pan.onUpdate({ velocityX });
    });
  },
  up(id: number, velocityX = 0, canceled = false): void {
    const { x } = glass.fingers.get(id)!;
    glass.fingers.delete(id);
    glass.tell((pan) => {
      if (!canceled) pan.onTouchesUp({ changedTouches: [{ id, x }] });
      if (glass.fingers.size) return;
      if (glass.begun) pan.onDeactivate({ velocityX, canceled });
      glass.begun = false;
      pan.onFinalize();
    });
  },
};
/** One finger on the glass, by its way since the touch. */
const START = 500;
const touches = (way: 1 | -1): void => {
  glass.down(0, START);
  goes(-20 * way, -200 * way);
};
const goes = (...places: number[]): void => {
  for (const place of places) glass.move(0, START + place);
};
const lets = (velocityX: number, canceled = false): void => glass.up(0, velocityX, canceled);
const swipe = (way: 1 | -1 = 1): void => {
  touches(way);
  lets(-900 * way);
};
/** A touch on an arrow. The app hears of it when it has time. */
const arrow = (way: 1 | -1 = 1): void => {
  const { turnBy } = book;
  phone.toApp.push(() => turnBy(way));
};

/** The page that somebody sees, what the line below says, and whether a sticker can be touched. */
const seen = () => {
  const { page, amount } = book.turn;
  const flat = book.next === null && (page.value !== book.at || amount.value === 0);
  return { page: book.at, says: book.aim, rests: flat && !book.isTurning() };
};
const onPage = (page: number) => ({ page, says: page, rests: true });

describe('leafing on a phone that is busy', () => {
  function openAt(first: number, pages: number): void {
    bound = { first, pages };
    phone.toApp.length = 0;
    phone.toFingers.length = 0;
    phone.ways.clear();
    phone.hooks.length = 0;
    phone.effects.length = 0;
    phone.inApp = true;
    glass.fingers.clear();
    glass.begun = false;
    draw();
    rest();
  }
  beforeEach(() => openAt(0, PAGES));

  it('counts three quick fingers', () => {
    for (let i = 0; i < 3; i++) swipe();
    rest();
    expect(seen()).toEqual(onPage(3));
  });

  it('counts three quick touches on the arrow', () => {
    for (let i = 0; i < 3; i++) arrow();
    rest();
    expect(seen()).toEqual(onPage(3));
  });

  it('counts an arrow and the fingers after it, and the book does not get stuck between two pages', () => {
    arrow();
    swipe();
    rest();
    expect(seen()).toEqual(onPage(2));
    arrow();
    swipe();
    swipe();
    rest();
    expect(seen()).toEqual(onPage(5));
  });

  it('gives the page back to a finger that still holds it when the app hears of the arrow', () => {
    arrow();
    touches(1);
    appWakes();
    fingersHear();
    goes(-210);
    lets(-900);
    rest();
    expect(seen()).toEqual(onPage(2));
  });

  it('stays on the last page when the arrow was quicker there', () => {
    for (let i = 0; i < PAGES - 2; i++) swipe();
    rest();
    arrow();
    swipe();
    rest();
    expect(seen()).toEqual(onPage(PAGES - 1));
    swipe(-1);
    rest();
    expect(seen()).toEqual(onPage(PAGES - 2));
  });

  it('turns three pages for three fingers that slow down before they leave the glass', () => {
    // the speeds with which three fingers of the browser lost a page: they had only ever gone forwards
    for (const velocityX of [206_152, 1_758, 2_933]) {
      touches(1);
      goes(-203);
      lets(velocityX);
    }
    rest();
    expect(seen()).toEqual(onPage(3));
  });

  it('keeps the page of a finger that comes back quickly, however far it was', () => {
    for (const velocityX of [900, -900]) {
      touches(1);
      goes(-150);
      lets(velocityX);
      rest();
      expect(seen()).toEqual(onPage(0));
    }
  });

  /** What one finger does, and the page on which the book lies afterwards. It has begun on the third one. */
  const after = (from: number, velocityX: number, ...places: number[]): number => {
    openAt(from, PAGES);
    glass.down(0, START);
    goes(...places);
    lets(velocityX);
    rest();
    expect(seen()).toEqual(onPage(book.at));
    return book.at;
  };

  it('knows where a finger has begun, also when a slow phone hears of it only once on its way', () => {
    // nothing between the touch and the end, and no speed: two points are not enough for one
    expect(after(2, 0, -210)).toBe(3);
    expect(after(2, 0, 210)).toBe(1);
  });

  it('gives a finger that trembles the page that it pulls', () => {
    // it has just begun, and rolls back by one point
    expect(after(2, -900, -15, -14, -90, -200)).toBe(3);
    // it begins to the right, and goes far to the left
    expect(after(2, -900, 20, 45, 10, -60, -200)).toBe(3);
    // the same where there is no page on the right
    expect(after(0, -900, 20, 45, 10, -60, -200)).toBe(1);
    expect(after(PAGES - 1, 900, -20, -45, -10, 60, 200)).toBe(PAGES - 2);
    // and one that ends where it began wants none
    expect(after(2, 0, 20, 45, 10, 0)).toBe(2);
    expect(after(0, 0, 20, 45, 200)).toBe(0);
    expect(after(PAGES - 1, 0, -20, -200)).toBe(PAGES - 1);
  });

  it('turns no page when the phone takes the finger away', () => {
    touches(1);
    lets(-2_000, true);
    rest();
    expect(seen()).toEqual(onPage(0));
    // and the next one counts again
    swipe();
    rest();
    expect(seen()).toEqual(onPage(1));
  });

  it('does not call a finger quick that has rested before it lets go', () => {
    const clock = vi.spyOn(performance, 'now');
    glass.down(0, START);
    goes(-20, -60);
    const { value } = clock.mock.results.at(-1)!;
    clock.mockReturnValue(value + 900);
    lets(-1_400);
    clock.mockRestore();
    rest();
    expect(seen()).toEqual(onPage(0));
  });

  it('turns a page for each of two hands, although the second one comes before the first has gone', () => {
    glass.down(0, 500);
    glass.move(0, 300, -900);
    for (let i = 1; i < 4; i++) {
      glass.down(i, 500);
      glass.move(i, 480, -900);
      glass.up(i - 1);
      glass.move(i, 300, -900);
    }
    glass.up(3, -900);
    rest();
    expect(seen()).toEqual(onPage(4));
  });

  it('turns one page for two fingers that pull together, and for one beside a thumb that holds the phone', () => {
    glass.down(0, 500);
    glass.down(1, 420);
    for (const way of [20, 100, 200]) for (const [id, from] of [500, 420].entries()) glass.move(id, from - way, -900);
    glass.up(0);
    glass.move(1, 215);
    glass.up(1, -900);
    rest();
    expect(seen()).toEqual(onPage(1));

    glass.down(0, 40);
    glass.down(1, 500);
    for (const x of [460, 380, 300]) glass.move(1, x);
    glass.up(1);
    rest();
    // the thumb is still there, and rolls a little
    glass.move(0, 45);
    expect(seen()).toEqual(onPage(2));
    glass.up(0);
    rest();
    expect(seen()).toEqual(onPage(2));
  });

  it('gives a finger nothing more when an arrow has turned its page', () => {
    touches(1);
    appWakes();
    arrow();
    appWakes();
    fingersHear();
    goes(-210);
    lets(-900);
    rest();
    expect(seen()).toEqual(onPage(1));
  });

  /** Eight things in a row that come to a small hand. The same ones every time. */
  function* chances() {
    let seed = 7;
    const dice = (sides: number): number => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % sides;
    };
    for (let round = 0; round < 400; round++) {
      const story: string[] = [];
      let sum = 0;
      const play = (): void => {
        for (let i = 0; i < 8; i++) {
          const way = dice(3) ? 1 : -1;
          const what = ['arrow', 'swipe', 'the app wakes', 'the fingers hear', 'the pages land'][dice(5)]!;
          story.push(what === 'arrow' || what === 'swipe' ? `${what} ${way}` : what);
          if (what === 'arrow' || what === 'swipe') sum += way;
          if (what === 'arrow') arrow(way);
          else if (what === 'swipe') swipe(way);
          else if (what === 'the app wakes') appWakes();
          else if (what === 'the fingers hear') fingersHear();
          else pagesLand();
        }
        rest();
      };
      yield { play, sum: () => sum, story };
    }
  }

  it('loses no touch, in whatever order arrows and fingers come, and however long the app is busy', () => {
    for (const { play, sum, story } of chances()) {
      openAt(20, 40);
      play();
      expect(seen(), story.join(', ')).toEqual(onPage(20 + sum()));
    }
  });

  it('also comes to rest where the book ends', () => {
    for (const { play, story } of chances()) {
      play();
      expect(seen(), story.join(', ')).toEqual(onPage(seen().page));
    }
  });
});

describe('where a finger is going', () => {
  it('counts for whoever is quick, and the page itself for whoever is slow', () => {
    const on = { way: 1, edge: 0 } as const;
    const back = { way: -1, edge: 0 } as const;
    for (const speed of [900, -900]) {
      expect(goesOver(on, speed, 0.1)).toBe(true);
      expect(goesOver(back, speed, 0.9)).toBe(false);
    }
    for (const slow of [on, back]) {
      expect(goesOver(slow, 100, 0.3)).toBe(false);
      expect(goesOver(slow, 100, 0.4)).toBe(true);
    }
  });
});
