import { Rng } from '@game/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScreenDef, ScreenId, ScreenTable } from '../../src/contracts/nav.ts';
import type { Moves, Navigator, NavState } from '../../src/nav/create.ts';
import { createNav, hasArrived, hidesStage } from '../../src/nav/create.ts';
import * as pile from '../../src/nav/stack.ts';

const page = (rest: Partial<ScreenDef> = {}): ScreenDef => ({ component: () => null, presentation: 'full', ...rest });
const TABLE = {
  globe: page({ tab: 'globe' }),
  garden: page({ tab: 'garden' }),
  album: page({ tab: 'album' }),
  welcome: page(),
  creature: page(),
  species: page({ presentation: 'sheet' }),
  bag: page({ presentation: 'sheet' }),
  settings: page(),
  parents: page({ grownUp: true }),
  account: page({ grownUp: true }),
  legal: page(),
} as ScreenTable;
const PotTray = ({ params }: { params: { pot: number } }): string => `pot ${params.pot}`;
const Everybody = (): null => null;
const later = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

let answer: boolean;
let missing: ReturnType<typeof vi.fn<(id: ScreenId) => void>>;
let nav: Navigator;
let moves: Moves;
let state: () => NavState;
let store: ReturnType<typeof createNav>['store'];
const open = (): string[] => pile.alive(state().stack).map((one) => one.id);
const all = (): string[] => state().stack.map((one) => `${one.leaving ? '-' : ''}${one.id}`);
/** What the frame of the screens does when an animation is over. */
const finish = (): void => {
  for (const one of state().stack) if (one.leaving) moves.gone(one.key);
};

beforeEach(() => {
  answer = true;
  missing = vi.fn();
  const made = createNav({ table: () => TABLE, allow: async () => answer, missing });
  nav = made.nav;
  moves = made.moves;
  store = made.store;
  state = store.getState;
  nav.reset('globe');
});

describe('opening and closing', () => {
  it('starts at home', () => {
    expect(nav.current).toBe('globe');
    expect(open()).toEqual(['globe']);
  });

  it('puts screens on top of each other and takes them away again', () => {
    nav.push('settings');
    nav.push('species', { id: 'fortling' });
    expect(open()).toEqual(['globe', 'settings', 'species']);
    nav.back();
    expect(all()).toEqual(['globe', 'settings', '-species']);
    finish();
    nav.back();
    finish();
    expect(all()).toEqual(['globe']);
    nav.back();
    expect(open()).toEqual(['globe']);
  });

  it('ignores the second tap of a double tap, but not another creature', () => {
    nav.push('species', { id: 'fortling' });
    nav.push('species', { id: 'fortling' });
    expect(open()).toEqual(['globe', 'species']);
    nav.push('species', { id: 'plumpo' });
    expect(open()).toEqual(['globe', 'species', 'species']);
  });

  it('stays where it is when the open screen is asked for once more, without a wish', () => {
    nav.push('bag', { pocket: 'seeds' } as never);
    nav.push('bag');
    expect(open()).toEqual(['globe', 'bag']);
    expect(pile.front(state().stack)?.params).toEqual({ pocket: 'seeds' });
    // somewhere else in between: then it is a new way
    nav.push('settings');
    nav.push('bag');
    expect(open()).toEqual(['globe', 'bag', 'settings', 'bag']);
  });

  it('shows the last full screen and its sheets only', () => {
    nav.push('settings');
    nav.push('species', { id: 'fortling' });
    const shown = state().stack.filter((one) => pile.isShown(state().stack, one));
    expect(shown.map((one) => one.id)).toEqual(['settings', 'species']);
    expect(pile.floor(state().stack)?.id).toBe('settings');
  });

  it('forgets screens far below, but never the way home', () => {
    for (let i = 0; i < pile.DEEPEST + 5; i++) nav.push('species', { id: `friend-${i}` });
    expect(open()).toHaveLength(pile.DEEPEST);
    expect(open()[0]).toBe('globe');
    expect(pile.front(state().stack)?.params).toEqual({ id: `friend-${pile.DEEPEST + 4}` });
  });

  it('changes the big place with one screen left, and closes what lies on it', () => {
    nav.push('species', { id: 'fortling' });
    nav.reset('garden');
    expect(open()).toEqual(['garden']);
    // what can be seen plays its way out
    expect(all()).toEqual(['-globe', '-species', 'garden']);
    finish();
    nav.push('bag');
    nav.reset('garden');
    expect(all()).toEqual(['garden', '-bag']);
  });

  it('says so when a screen does not exist yet', () => {
    nav.push('shop');
    expect(missing).toHaveBeenCalledWith('shop');
    expect(open()).toEqual(['globe']);
    expect(nav.has('shop')).toBe(false);
    expect(nav.has('album')).toBe(true);
  });
});

describe('the way back of the phone', () => {
  it('closes the front screen, then goes home, then leaves the app', () => {
    nav.reset('garden');
    finish();
    nav.push('species', { id: 'fortling' });
    expect(nav.systemBack()).toBe(true);
    finish();
    expect(nav.systemBack()).toBe(true);
    finish();
    expect(open()).toEqual(['globe']);
    expect(nav.systemBack()).toBe(false);
  });

  it('does not lead out of the welcome into the game', () => {
    nav.reset('welcome');
    finish();
    expect(nav.systemBack()).toBe(false);
    expect(open()).toEqual(['welcome']);
    // a screen reader has a gesture of its own for "back", and that one never leaves the app
    nav.back();
    expect(open()).toEqual(['welcome']);
  });

  it('turns back a page inside of a screen before it closes everything', () => {
    nav.push('bag');
    const { key } = state().stack.at(-1)!;
    const [whom, picture] = [vi.fn(), vi.fn()];
    // the second page comes, and takes the place of the first one before that one lets go
    const leaveWhom = nav.inside(key, whom);
    const leavePicture = nav.inside(key, picture);
    leaveWhom();
    expect(nav.systemBack()).toBe(true);
    expect(picture).toHaveBeenCalledOnce();
    expect(whom).not.toHaveBeenCalled();
    expect(open()).toEqual(['globe', 'bag']);
    leavePicture();
    expect(nav.systemBack()).toBe(true);
    expect(open()).toEqual(['globe']);
  });

  it('closes a sheet with inner pages all the same when somebody pulls it down', () => {
    nav.push('bag');
    const turn = vi.fn();
    nav.inside(state().stack.at(-1)!.key, turn);
    nav.back();
    expect(turn).not.toHaveBeenCalled();
    expect(open()).toEqual(['globe']);
  });
});

describe('leave guards', () => {
  const keyOf = (id: ScreenId): number => state().stack.find((one) => one.id === id)!.key;

  it('keep a screen until the person agrees', async () => {
    nav.push('creature', { uid: 'c1' });
    let leave = false;
    nav.guard(keyOf('creature'), () => leave);
    nav.back();
    await later();
    expect(open()).toEqual(['globe', 'creature']);
    leave = true;
    nav.back();
    await later();
    expect(open()).toEqual(['globe']);
  });

  it('ask only once at a time', async () => {
    nav.push('creature', { uid: 'c1' });
    let settle: (yes: boolean) => void = () => undefined;
    const guard = vi.fn(() => new Promise<boolean>((done) => (settle = done)));
    nav.guard(keyOf('creature'), guard);
    nav.back();
    nav.back();
    expect(guard).toHaveBeenCalledTimes(1);
    settle(true);
    await later();
    expect(open()).toEqual(['globe']);
  });

  it('lead home from the only screen', async () => {
    nav.reset('creature', { uid: 'c1' });
    finish();
    nav.guard(keyOf('creature'), () => true);
    expect(nav.systemBack()).toBe(true);
    await later();
    expect(open()).toEqual(['globe']);
  });

  it('end with their screen', async () => {
    nav.push('creature', { uid: 'c1' });
    const release = nav.guard(keyOf('creature'), () => false);
    release();
    nav.back();
    expect(open()).toEqual(['globe']);
  });
});

describe('screens for grown-ups', () => {
  it('open only when a grown-up has agreed', async () => {
    answer = false;
    nav.push('parents');
    await later();
    expect(open()).toEqual(['globe']);
    answer = true;
    nav.push('parents');
    await later();
    expect(open()).toEqual(['globe', 'parents']);
    expect(state().stack.at(-1)?.grownUp).toBe(true);
  });

  it('close when the phone is given back', async () => {
    nav.push('settings');
    nav.push('parents');
    await later();
    moves.dropGrownUp();
    expect(open()).toEqual(['globe', 'settings']);
    const before = state().stack;
    moves.dropGrownUp();
    expect(state().stack).toBe(before);
  });
});

describe('the door of the grown-ups', () => {
  /** How often the door is locked, as useGrownUpDoor() does it. */
  let locked: number;
  beforeEach(() => {
    locked = 0;
    store.subscribe((now, before) => {
      if (pile.leftTheRoom(before.stack, now.stack)) locked++;
    });
  });
  const goIn = async (): Promise<void> => {
    nav.push('parents');
    await later();
    expect(open().at(-1)).toBe('parents');
    expect(locked).toBe(0);
  };

  it('is locked by whoever leaves the last page with "back"', async () => {
    await goIn();
    nav.back();
    expect(locked).toBe(1);
    // the page has played its way out: nothing happens a second time
    finish();
    expect(locked).toBe(1);
  });

  it('is locked by the way home, by the way back of the phone, and when the phone is given back', async () => {
    await goIn();
    nav.reset('globe');
    expect(locked).toBe(1);
    finish();
    nav.push('parents');
    await later();
    expect(nav.systemBack()).toBe(true);
    expect(locked).toBe(2);
    finish();
    nav.push('parents');
    await later();
    moves.dropGrownUp();
    expect(locked).toBe(3);
  });

  it('stays open from one room to the next, and is locked behind the last one', async () => {
    await goIn();
    nav.push('account');
    await later();
    nav.back();
    finish();
    expect(open()).toEqual(['globe', 'parents']);
    expect(locked).toBe(0);
    nav.back();
    expect(locked).toBe(1);
  });

  it('stays open below a page for everybody, and is locked when both go', async () => {
    await goIn();
    nav.push('legal', { text: 'privacy-notice' });
    expect(open()).toEqual(['globe', 'parents', 'legal']);
    nav.back();
    finish();
    expect(locked).toBe(0);
    nav.push('legal', { text: 'privacy-notice' });
    nav.reset('garden');
    expect(locked).toBe(1);
  });

  it('is no matter of pages for everybody', () => {
    nav.push('settings');
    nav.back();
    nav.reset('garden');
    expect(locked).toBe(0);
  });
});

describe('trays: sheets that belong to one screen', () => {
  const names = (): string[] => pile.alive(state().stack).map((one) => (one.tray ? `tray of ${one.id}` : one.id));

  it('open above their screen and have its name', () => {
    nav.reset('garden');
    finish();
    nav.tray(PotTray, { pot: 2 });
    expect(names()).toEqual(['garden', 'tray of garden']);
    expect(nav.current).toBe('garden');
    const tray = pile.front(state().stack)!;
    expect(tray).toMatchObject({ sheet: true, params: { pot: 2 }, tray: { component: PotTray, tall: false } });
    // the garden stays what is seen below it
    expect(pile.floor(state().stack)?.key).toBe(state().stack[0]!.key);
    expect(state().stack.every((one) => pile.isShown(state().stack, one))).toBe(true);
  });

  it('open once with a double tap, but another one may follow', () => {
    nav.tray(PotTray, { pot: 2 });
    nav.tray(PotTray, { pot: 2 });
    expect(names()).toEqual(['globe', 'tray of globe']);
    nav.tray(PotTray, { pot: 3 });
    expect(names()).toEqual(['globe', 'tray of globe', 'tray of globe']);
  });

  it('open without parameters, although they look like their own screen then', () => {
    nav.tray(Everybody);
    nav.tray(Everybody);
    expect(names()).toEqual(['globe', 'tray of globe']);
    nav.tray(PotTray, { pot: 1 }, { tall: true });
    expect(pile.front(state().stack)?.tray).toEqual({ component: PotTray, tall: true });
  });

  it('close with every way back, also at home, where the phone would put the app away', () => {
    nav.tray(Everybody);
    nav.back();
    expect(names()).toEqual(['globe']);
    finish();
    nav.tray(Everybody);
    expect(nav.systemBack()).toBe(true);
    finish();
    expect(names()).toEqual(['globe']);
    expect(nav.systemBack()).toBe(false);
  });

  it('go when somebody leaves for another place', () => {
    nav.tray(Everybody);
    nav.reset('garden');
    finish();
    expect(names()).toEqual(['garden']);
    // and also when the place is the same
    nav.tray(Everybody);
    nav.reset('garden');
    finish();
    expect(names()).toEqual(['garden']);
  });

  it('are still there after a look at another screen', () => {
    nav.reset('garden');
    finish();
    nav.tray(PotTray, { pot: 2 });
    nav.push('creature', { uid: 'c1' });
    expect(pile.isShown(state().stack, state().stack[1]!)).toBe(false);
    nav.back();
    finish();
    expect(names()).toEqual(['garden', 'tray of garden']);
    expect(pile.isShown(state().stack, state().stack[1]!)).toBe(true);
  });

  it('of the grown-ups go together with their page', async () => {
    nav.push('parents');
    await later();
    nav.tray(Everybody);
    expect(pile.front(state().stack)?.grownUp).toBe(true);
    moves.dropGrownUp();
    finish();
    expect(names()).toEqual(['globe']);
  });

  it('may ask before they close, and that does not hold their screen', async () => {
    nav.push('creature', { uid: 'c1' });
    nav.tray(Everybody);
    nav.guard(pile.front(state().stack)!.key, () => true);
    nav.back();
    await later();
    finish();
    expect(names()).toEqual(['globe', 'creature']);
    nav.back();
    expect(names()).toEqual(['globe']);
  });

  it('never stay behind when their screen is forgotten far below', () => {
    nav.push('creature', { uid: 'c1' });
    nav.tray(PotTray, { pot: 1 });
    nav.tray(PotTray, { pot: 2 });
    for (let i = 0; open().length < pile.DEEPEST; i++) nav.push('species', { id: `friend-${i}` });
    expect(names().slice(0, 4)).toEqual(['globe', 'creature', 'tray of creature', 'tray of creature']);
    nav.push('species', { id: 'one-more' });
    expect(names().slice(0, 2)).toEqual(['globe', 'species']);
    expect(names()).not.toContain('tray of creature');
  });

  it('do nothing before there is a screen', () => {
    const { nav: early, store } = createNav({ table: () => TABLE, allow: async () => true });
    early.tray(Everybody);
    expect(store.getState().stack).toEqual([]);
  });
});

describe('the stage behind the screens', () => {
  const key = (): number => pile.floor(state().stack)!.key;

  it('rests when a finished paper page covers it, and wakes up at once', () => {
    nav.reset('album');
    moves.cover(key(), true);
    // still fading in: the picture below is visible
    expect(hidesStage(state())).toBe(false);
    moves.settle(key());
    expect(hidesStage(state())).toBe(true);
    nav.push('species', { id: 'fortling' });
    expect(hidesStage(state())).toBe(true);
    nav.push('creature', { uid: 'c1' });
    expect(hidesStage(state())).toBe(false);
  });

  it('tells a screen when it stands still, and lets nobody wait in a sheet', () => {
    nav.push('garden');
    const garden = key();
    expect(hasArrived(state(), garden)).toBe(false);
    moves.settle(garden);
    expect(hasArrived(state(), garden)).toBe(true);
    nav.push('species', { id: 'fortling' });
    expect(hasArrived(state(), garden)).toBe(true);
    expect(hasArrived(state(), pile.front(state().stack)!.key)).toBe(true);
    // outside of any screen
    expect(hasArrived(state(), 0)).toBe(true);
  });

  it('does not count a page that is no longer in front', () => {
    const globe = key();
    nav.push('settings');
    moves.settle(globe);
    expect(state().settled).toBeNull();
  });
});

describe('a hand that touches whatever it finds, a hundred thousand times', () => {
  /** Only these ever become the only one: a big place, or the welcome. */
  const PLACES: ScreenId[] = ['globe', 'garden', 'album', 'welcome'];
  const PAGES: ScreenId[] = [...PLACES, 'creature', 'species', 'bag', 'settings', 'parents', 'account'];

  /** What is wrong with the pile, or nothing. */
  function wrong(): string | undefined {
    const { stack } = state();
    const now = pile.alive(stack);
    if (!now.length || now[0]!.sheet) return 'no page is left at the bottom';
    if (now.length > pile.DEEPEST) return 'too many are open';
    if (!pile.isShown(stack, pile.front(stack)!)) return 'the front one cannot be seen';
    if (new Set(stack.map((one) => one.key)).size < stack.length) return 'one is there twice';
    const strange = now.some((one, i) => one.tray && now.slice(0, i).findLast((other) => !other.tray)?.id !== one.id);
    return strange ? 'a tray lies on the page of somebody else' : undefined;
  }

  it('always finds a page, the way home, and closed rooms behind a grown-up who has gone', async () => {
    const chance = new Rng(28);
    const pick = <T>(list: readonly T[]): T => list[chance.int(0, list.length - 1)]!;
    const hands: Array<() => void> = [
      () => nav.push(pick(PAGES), { id: `friend-${chance.int(1, 3)}` } as never),
      () => nav.push(pick(PAGES)),
      () => nav.tray(PotTray, { pot: chance.int(1, 2) }),
      () => nav.tray(Everybody),
      nav.back,
      nav.systemBack,
      // some have slid out by now, some have not
      () => state().stack.forEach((one) => void (one.leaving && chance.chance(0.6) && moves.gone(one.key))),
      () => chance.chance(0.2) && nav.reset(pick(PLACES)),
      () => {
        answer = !answer;
      },
    ];
    for (let i = 0; i < 100_000; i++) {
      const given = chance.chance(0.05);
      if (given) moves.dropGrownUp();
      else pick(hands)();
      if (given && pile.alive(state().stack).some((one) => one.grownUp))
        expect.fail(`touch ${i}: a room is still open`);
      // the question for a grown-up is answered a moment later
      if (i % 3 === 0) await Promise.resolve();
      const fault = wrong();
      if (fault)
        expect.fail(
          `touch ${i}: ${fault}: ${pile
            .alive(state().stack)
            .map((one) => `${one.tray ? 'tray of ' : ''}${one.id}`)
            .join(', ')}`,
        );
    }
  });
});
