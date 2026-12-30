/** Opens and closes screens. Knows the table of screens and asks for a grown-up where one is needed. No React in here. */
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { Nav, ScreenDef, ScreenId, ScreenTable, TrayOptions } from '../contracts/nav.ts';
import type { Entry, Stack } from './stack.ts';
import * as pile from './stack.ts';

/** true = the screen may be left. Ask the person if you like. */
export type LeaveGuard = () => boolean | Promise<boolean>;

export interface NavState {
  stack: Stack;
  /** Full screens that lie on the stage like a sheet of paper: nothing of the 3D picture is visible. */
  opaque: readonly number[];
  /** The full screen that has finished its way in. */
  settled: number | null;
}
export interface Navigator extends Nav {
  /** Is there such a screen in this build? */
  has(id: ScreenId): boolean;
  define(id: ScreenId): ScreenDef | undefined;
  /** The way back of the phone. false = nothing to close, the phone may put the app away. */
  systemBack(): boolean;
  guard(key: number, guard: LeaveGuard): () => void;
  /** This screen shows one of its inner pages now: the way back of the phone turns it back instead of closing everything. */
  inside(key: number, back: () => void): () => void;
}
export interface NavDeps {
  table: () => ScreenTable;
  /** Resolves with true when a grown-up has agreed. */
  allow(id: ScreenId): Promise<boolean>;
  /** Somebody wanted a screen that this build does not have. */
  missing?(id: ScreenId): void;
}

export const HOME: ScreenId = 'globe';
/** Nothing lies behind these: here the phone's back button leaves the app. */
const ENDS: ReadonlySet<ScreenId> = new Set([HOME, 'welcome']);

export function createNav({ table, allow, missing }: NavDeps): {
  nav: Navigator;
  store: StoreApi<NavState>;
  moves: Moves;
} {
  const store = createStore<NavState>(() => ({ stack: [], opaque: [], settled: null }));
  const guards = new Map<number, LeaveGuard>();
  /** Screens that show a page behind their first one, and where the way back of the phone leads from there. */
  const ways = new Map<number, () => void>();
  let nextKey = 1;
  let asking = false;

  const change = (step: (stack: Stack) => Stack): void => {
    const { stack } = store.getState();
    const next = step(stack);
    if (next === stack) return;
    const floor = pile.floor(next)?.key;
    store.setState((state) => ({
      stack: next,
      opaque: state.opaque.filter((key) => next.some((one) => one.key === key)),
      settled: state.settled === floor ? state.settled : null,
    }));
  };
  const defOf = (id: ScreenId): ScreenDef | undefined => table()[id] as ScreenDef | undefined;

  async function open(id: ScreenId, params: unknown, put: (stack: Stack, entry: Entry) => Stack): Promise<void> {
    const def = defOf(id);
    if (!def) return missing?.(id);
    const entry: Entry = {
      key: nextKey++,
      id,
      params,
      sheet: def.presentation === 'sheet',
      grownUp: def.grownUp ?? false,
      leaving: false,
    };
    if (entry.grownUp && !(await allow(id))) return;
    change((stack) => put(stack, entry));
  }

  /** The last open screen gives way to the globe: there is always a way home. */
  function close({ key, id }: Entry): void {
    if (pile.alive(store.getState().stack).length > 1) change((stack) => pile.pop(stack, key));
    else if (!ENDS.has(id)) nav.reset(HOME);
  }
  /** One question at a time: a second "back" while the first one is still being answered does nothing. */
  async function leave(top: Entry, guard: LeaveGuard): Promise<void> {
    if (asking) return;
    asking = true;
    try {
      if (await guard()) close(top);
    } finally {
      asking = false;
    }
  }

  const nav: Navigator = {
    push: (id: ScreenId, params?: unknown) => void open(id, params, pile.push),
    reset: (id: ScreenId, params?: unknown) => void open(id, params, pile.reset),
    tray(component: React.ComponentType<{ params: unknown }>, params?: unknown, { tall = false }: TrayOptions = {}) {
      const screen = pile.front(store.getState().stack);
      if (!screen) return;
      const { id, grownUp } = screen;
      const entry = { key: nextKey++, id, params, sheet: true, grownUp, leaving: false, tray: { component, tall } };
      change((stack) => pile.push(stack, entry));
    },
    back() {
      const top = pile.front(store.getState().stack);
      if (!top) return;
      const guard = guards.get(top.key);
      if (guard) void leave(top, guard);
      else close(top);
    },
    systemBack() {
      const { stack } = store.getState();
      const top = pile.front(stack);
      const inside = top && ways.get(top.key);
      if (inside) {
        inside();
        return true;
      }
      if (!top || (pile.alive(stack).length === 1 && ENDS.has(top.id) && !guards.has(top.key))) return false;
      nav.back();
      return true;
    },
    get current() {
      return pile.front(store.getState().stack)?.id ?? HOME;
    },
    has: (id) => defOf(id) !== undefined,
    define: defOf,
    guard(key, guard) {
      guards.set(key, guard);
      return () => {
        if (guards.get(key) === guard) guards.delete(key);
      };
    },
    inside(key, back) {
      ways.set(key, back);
      return () => {
        if (ways.get(key) === back) ways.delete(key);
      };
    },
  } as Navigator;

  const moves: Moves = {
    gone: (key) => {
      guards.delete(key);
      ways.delete(key);
      change((stack) => pile.gone(stack, key));
    },
    dropGrownUp: () => change(pile.dropGrownUp),
    settle: (key) => {
      if (pile.floor(store.getState().stack)?.key === key) store.setState({ settled: key });
    },
    cover: (key, on) =>
      store.setState(({ opaque }) => ({
        opaque: on ? [...opaque.filter((one) => one !== key), key] : opaque.filter((one) => one !== key),
      })),
  };
  return { nav, store, moves };
}

/** What only the frame of the screens does. */
export interface Moves {
  gone(key: number): void;
  dropGrownUp(): void;
  settle(key: number): void;
  cover(key: number, on: boolean): void;
}

/** A full screen has come in and stands still. A sheet and everything outside of a screen do not wait for anything. */
export const hasArrived = ({ stack, settled }: NavState, key: number): boolean =>
  settled === key || !stack.some((one) => one.key === key && !one.sheet);

/** Nothing of the stage is visible: it may rest. */
export function hidesStage({ stack, opaque, settled }: NavState): boolean {
  const floor = pile.floor(stack);
  return floor !== undefined && settled === floor.key && opaque.includes(floor.key);
}
