/**
 * Decides what is on stage. Screens hand in wishes, the newest one wins. A new set needs a scene change: the curtain of mist
 * closes, the old set goes, the new one is built and the curtain opens when everything is there. Changes inside the same set
 * (less mist, another focus) reach the set at once. No React and no engine in here.
 */
import { createStore } from 'zustand/vanilla';
import type { Unsubscribe } from '../contracts/services.ts';
import type { StageCue, StageScene, StageTap } from '../contracts/stage.ts';
import type { Margins } from './camera/shots.ts';
import { NO_MARGINS } from './camera/shots.ts';

export type Phase = 'open' | 'closing' | 'building' | 'opening';

export interface StageState {
  /** What stands on the stage. */
  scene: StageScene;
  /** Name of the set. React rebuilds everything when it changes. */
  set: string;
  /** Counts the scene changes: the same set can be built twice. */
  visit: number;
  /** Where the next scene will look, while the curtain closes. */
  next: StageScene | null;
  phase: Phase;
  margins: Margins;
  /** Nobody can see the stage (app in the background, full page above it, AR open). */
  covered: boolean;
  /** AR is open: the models of the stage make room for it. */
  away: boolean;
  /** There is no 3D view on this phone: nothing is built, so nobody waits. */
  absent: boolean;
}

export const CLOSE_MS = 420;
export const OPEN_MS = 650;
/** A set that is still not complete after this time is shown with soft placeholders. */
export const PATIENCE_MS = 3500;
/** Lets the engine draw a new set once behind the curtain: shaders are compiled in the first frame. */
const SETTLE_MS = 120;
const CUE_KEEPS_MS = 4000;

/** Scenes with the same name share one set. */
export function setOf(scene: StageScene): string {
  switch (scene.kind) {
    case 'encounter':
      return `encounter:${scene.realm}:${scene.creature.key}:${scene.creature.speciesId}`;
    case 'showcase':
      return `showcase:${scene.realm ?? ''}`;
    case 'glowup':
      return `glowup:${scene.from.key}:${scene.to}`;
    case 'match':
      return `match:${scene.realm}`;
    case 'photo':
      return `photo:${scene.realm}`;
    default:
      return scene.kind;
  }
}

interface Wish {
  id: number;
  scene: StageScene;
  margins: Margins;
}
type Listener<T> = (value: T) => void;

export function createDirector(first: StageScene = { kind: 'empty' }) {
  const store = createStore<StageState>(() => ({
    scene: first,
    set: setOf(first),
    visit: 0,
    next: null,
    phase: 'open',
    margins: NO_MARGINS,
    covered: false,
    away: false,
    absent: false,
  }));
  let wishes: Wish[] = [];
  let nextId = 1;
  let inPhase = 0;
  let clock = 0;
  /** What is still on its way, and since when. */
  const loading = new Map<symbol, number>();
  /** Everything that was asked for and is not there yet, also what nobody waits for. */
  const missing = new Map<symbol, { name: string; unseen: boolean }>();
  const cueListeners = new Set<Listener<StageCue>>();
  const tapListeners = new Set<Listener<StageTap>>();
  let waiting: Array<{ cue: StageCue; at: number }> = [];

  const wanted = (): Wish | undefined => wishes[wishes.length - 1];
  const enter = (phase: Phase, change: Partial<StageState> = {}): void => {
    inPhase = 0;
    store.setState({ phase, ...change });
  };
  const ready = (): boolean => {
    const { phase, absent } = store.getState();
    if (absent) return true;
    return (phase === 'open' || phase === 'opening') && loading.size === 0;
  };
  const deliver = (cue: StageCue): void => {
    for (const listener of [...cueListeners]) listener(cue);
  };

  /** Compares the newest wish with what is standing there. */
  function follow(): void {
    const wish = wanted();
    if (!wish) return;
    const state = store.getState();
    const set = setOf(wish.scene);
    if (state.absent)
      return void store.setState({ scene: wish.scene, set, margins: wish.margins, next: null, phase: 'open' });
    if (set === state.set) {
      const calledBack = state.phase === 'closing';
      if (state.scene !== wish.scene || state.margins !== wish.margins || calledBack) {
        store.setState({ scene: wish.scene, margins: wish.margins, next: null });
      }
      if (calledBack) enter('opening');
      return;
    }
    if (state.phase === 'building') build(wish);
    else if (state.phase !== 'closing') enter('closing', { next: wish.scene });
    else store.setState({ next: wish.scene });
  }

  function build(wish: Wish): void {
    waiting = waiting.filter((w) => clock - w.at < CUE_KEEPS_MS);
    enter('building', {
      scene: wish.scene,
      set: setOf(wish.scene),
      margins: wish.margins,
      next: null,
      visit: store.getState().visit + 1,
    });
  }

  return {
    store,
    ready,

    /** A screen wants this scene for as long as it has not called `end`. */
    wish(scene: StageScene, margins: Margins = NO_MARGINS) {
      const id = nextId++;
      wishes = [...wishes, { id, scene, margins }];
      follow();
      return {
        change(next: StageScene, area: Margins = NO_MARGINS): void {
          wishes = wishes.map((w) => (w.id === id ? { id, scene: next, margins: area } : w));
          follow();
        },
        end(): void {
          wishes = wishes.filter((w) => w.id !== id);
          follow();
        },
      };
    },

    /** Called once per frame, and by a slow timer while the engine sleeps. */
    step(ms: number): void {
      clock += ms;
      inPhase += ms;
      // a file that never answers must not lock the stage for ever
      for (const [mark, since] of loading) if (clock - since > PATIENCE_MS) loading.delete(mark);
      const { phase } = store.getState();
      if (phase === 'closing' && inPhase >= CLOSE_MS) {
        const wish = wanted();
        if (wish) build(wish);
        else enter('opening', { next: null });
      } else if (phase === 'building' && inPhase >= SETTLE_MS && (loading.size === 0 || inPhase >= PATIENCE_MS * 2)) {
        enter('opening');
      } else if (phase === 'opening' && inPhase >= OPEN_MS) {
        enter('open');
      }
      if (waiting.length > 0 && ready()) {
        const now = waiting;
        waiting = [];
        for (const { cue } of now) deliver(cue);
      }
    },

    /**
     * Something of the set is still being loaded. Call the result when it is there. waits = the curtain stays closed until then.
     * unseen = it is for later, nobody can see it in this set.
     */
    loading(waits = true, name = 'something', unseen = false): () => void {
      const mark = Symbol('loading');
      missing.set(mark, { name, unseen });
      if (waits) loading.set(mark, clock);
      return () => {
        loading.delete(mark);
        missing.delete(mark);
      };
    },
    /** Nothing at all is on its way any more. */
    complete: (): boolean => ready() && missing.size === 0,
    /** Names of what still has to come into the picture. The curtain opens earlier, but a picture for people to judge waits for the last one. */
    awaited: (): string[] => [...missing.values()].flatMap(({ name, unseen }) => (unseen ? [] : [name])),

    /** Effects that are asked for during a scene change wait for the new set. */
    cue(cue: StageCue): void {
      if (ready() && waiting.length === 0) deliver(cue);
      else waiting.push({ cue, at: clock });
    },
    onCue(listener: Listener<StageCue>): Unsubscribe {
      cueListeners.add(listener);
      return () => void cueListeners.delete(listener);
    },

    tap(tap: StageTap): void {
      for (const listener of [...tapListeners]) listener(tap);
    },
    onTap(listener: Listener<StageTap>): Unsubscribe {
      tapListeners.add(listener);
      return () => void tapListeners.delete(listener);
    },

    /** The engine does not work on this phone. The game goes on without its picture: scenes count as ready, cues are gone at once. */
    missing(): void {
      store.setState({ absent: true });
      waiting = [];
      follow();
    },
    cover(covered: boolean): void {
      if (store.getState().covered !== covered) store.setState({ covered });
    },
    /** Frees the models while AR is open and builds the set again afterwards. */
    leave(away: boolean): void {
      const state = store.getState();
      if (state.away === away) return;
      if (away) store.setState({ away });
      else enter('building', { away, visit: state.visit + 1 });
    },
  };
}
export type Director = ReturnType<typeof createDirector>;

/** There is one stage in the app. */
export const director = createDirector();
