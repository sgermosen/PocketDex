/**
 * The visit in the real room, from the first look at the floor until the camera closes: what was found, where somebody stands and what Wick
 * says about it. The engine and the pretend room of the tests call the same inputs. No React and no engine in here, and no position in a log.
 */
import { createStore } from 'zustand/vanilla';
import type { ArMode } from '../../contracts/stage.ts';
import type { Engine } from '../director.ts';
import { director } from '../director.ts';
import type { Eye, FoundAnchor, Plane, Spot, SpotWish } from './floor.ts';
import { planeOf, spotFor, tableFor } from './floor.ts';

export type RoomState = 'closed' | 'searching' | 'here' | 'lost';
/** A line of Wick: ar.sign.<hint>, only "stand" is ar.stand. */
export type RoomHint =
  | 'search'
  | 'slower'
  | 'bare'
  | 'dark'
  | 'nothing'
  | 'stand'
  | 'lost'
  | 'tap'
  | 'tapMany'
  | 'table'
  | 'noTable'
  | 'snow';
/** left = a finger or the screen, eclipse = the moon covers the sun, walk = nobody stands still any more, fast = a car or a bicycle, broken = the phone cannot do it now. */
export type ClosedBy = 'left' | 'eclipse' | 'walk' | 'fast' | 'broken';

export interface RoomView {
  state: RoomState;
  hint: RoomHint | null;
  /** Who is shown. Stays until the curtain has closed. */
  mode: ArMode | null;
  /** Where they stand. Never moves once somebody is there. */
  spot: Spot | null;
  /** 1000 = a normal room. */
  light: number;
  /** The camera has sent its first message. */
  awake: boolean;
  closedBy: ClosedBy | null;
}

/** As the engine counts: 1 nothing, 2 limited, 3 normal; and why it is limited. */
const TRACKING = { nothing: 1, normal: 3 };
const REASONS: Record<number, RoomHint> = { 2: 'slower', 3: 'bare', 4: 'dark' };

export const NOTHING_FOUND_MS = 15_000;
export const RESTLESS_MS = 3_000;
export const WALKED_MS = 20_000;
export const LOST_MS = 2_000;
/** The phone finds a floor in many small pieces. The first one is often gone again a moment later. */
export const SURE_MS = 600;
/** The floor is found before the table that stands on it. Whoever looks at a table gets the globe on the table. */
export const SURE_OF_THE_CARPET_MS = 2_500;
/** One bad moment is no reason to say something, and every line stays long enough to be read aloud. */
const REASON_MS = 1_200;
const LINE_MS = 3_500;
const TAP_LINE_MS = 9_000;
/** The meeting waits until this is said. */
const TAP_LINE_OF_A_MEETING_MS = 5_000;
/** Below this light iPhones see nothing either, but only Android says so. */
const DARK = 120;

const WISHES: Record<Exclude<ArMode['mode'], 'tabletop'>, SpotWish> = {
  encounter: { near: 0.8, far: 2.5, wish: 1.2, space: 0.5 },
  photo: { near: 1.2, far: 2.5, wish: 2, space: 0.5 },
};

/** What Wick asks for first. */
const searches = (mode: ArMode | null): RoomHint => (mode?.mode === 'tabletop' ? 'table' : 'search');
const tapLine = (mode: ArMode | null): number => (mode?.mode === 'encounter' ? TAP_LINE_OF_A_MEETING_MS : TAP_LINE_MS);
/** Good news. It interrupts whatever he says. */
const ARRIVED: ReadonlySet<RoomHint | null> = new Set(['tap', 'tapMany', 'snow']);

const CLOSED: RoomView = {
  state: 'closed',
  hint: null,
  mode: null,
  spot: null,
  light: 1000,
  awake: false,
  closedBy: null,
};

export function createRoom(switchTo: (engine: Engine) => void) {
  const store = createStore<RoomView>(() => CLOSED);
  const planes = new Map<string, Plane>();
  let eye: Eye | null = null;
  let tracking = { state: TRACKING.nothing, reason: 1 };
  /** Milliseconds: in this state, with this trouble, restless, with a place in sight, since this line was said. */
  const since = { state: 0, trouble: 0, restless: 0, spot: 0, line: LINE_MS };
  let tapped = false;

  const get = store.getState;
  function enter(state: RoomState, change: Partial<RoomView> = {}): void {
    since.state = 0;
    store.setState({ state, ...change });
  }
  function hintNow(): RoomHint | null {
    const { state, light, hint, mode } = get();
    if (since.restless >= RESTLESS_MS) return 'stand';
    if (state === 'lost') return 'lost';
    if (state === 'here') {
      if (tapped || since.state >= tapLine(mode)) return null;
      if (mode?.mode === 'tabletop') return 'snow';
      return mode?.mode === 'photo' && mode.creatures.length > 1 ? 'tapMany' : 'tap';
    }
    const reason = REASONS[tracking.reason];
    const sure = since.trouble >= REASON_MS;
    // from one trouble into the next: the old line holds until the new one is sure
    if (reason && !sure && since.trouble > 0 && Object.values(REASONS).includes(hint as RoomHint)) return hint;
    const trouble = sure ? reason : undefined;
    const dark = trouble === 'dark' || light < DARK;
    if (dark) return 'dark';
    if (since.state >= NOTHING_FOUND_MS) return mode?.mode === 'tabletop' ? 'noTable' : 'nothing';
    return trouble ?? searches(mode);
  }
  function speak(ms: number): void {
    since.line += ms;
    const { hint } = get();
    const next = hintNow();
    if (next === hint) return;
    // a phone in small hands changes its mind all the time: only what matters interrupts
    const urgent = next === null || next === 'stand' || ARRIVED.has(next) || hint === 'stand';
    if (hint !== null && !urgent && since.line < LINE_MS) return;
    since.line = 0;
    store.setState({ hint: next });
  }
  function look(ms: number): void {
    const { mode } = get();
    let [spot, sure]: [Spot | null, number] = [null, SURE_MS];
    if (eye && mode && tracking.state === TRACKING.normal) {
      if (mode.mode === 'tabletop') {
        const table = tableFor(planes.values(), eye);
        spot = table?.spot ?? null;
        if (!table?.raised) sure = SURE_OF_THE_CARPET_MS;
      } else spot = spotFor(planes.values(), eye, WISHES[mode.mode]);
    }
    since.spot = spot ? since.spot + ms : 0;
    if (spot && since.spot >= sure) enter('here', { spot });
  }

  function close(closedBy: ClosedBy = 'left'): void {
    if (get().state === 'closed') return;
    // whoever stands there stays until the curtain has closed
    enter('closed', { hint: null, closedBy });
    switchTo('stage');
  }

  return {
    store,

    /** Only the hook calls this, after the entrance has said yes. */
    open(mode: ArMode): void {
      tapped = false;
      since.restless = 0;
      since.line = LINE_MS;
      // called back before the camera was gone: everything is still in its place
      const { awake, spot } = get();
      if (awake && spot) enter('here', { mode, hint: null, closedBy: null });
      else enter('searching', { mode, hint: searches(mode), spot: null, closedBy: null });
      switchTo('room');
    },
    /** Less Mist, another pose, one more friend: the picture goes on. */
    change(mode: ArMode): void {
      if (get().state !== 'closed') store.setState({ mode });
    },
    close,
    /** The engine has gone, and everything that it knew about this room with it. */
    forget(): void {
      planes.clear();
      eye = null;
      tracking = { state: TRACKING.nothing, reason: 1 };
      since.spot = 0;
      since.trouble = 0;
      const open = get().state !== 'closed';
      if (open) enter('searching', { spot: null, awake: false, light: 1000 });
      else store.setState({ ...CLOSED, closedBy: get().closedBy });
    },

    // ---------------------------------------------------------------- what the camera says

    tracking(state: number, reason: number): void {
      if (state !== tracking.state || reason !== tracking.reason) since.trouble = 0;
      tracking = { state, reason };
      if (!get().awake) store.setState({ awake: true });
    },
    found(anchor: FoundAnchor): void {
      const plane = planeOf(anchor);
      if (plane) planes.set(plane.id, plane);
      else planes.delete(anchor.anchorId);
    },
    gone(anchor: Pick<FoundAnchor, 'anchorId'>): void {
      planes.delete(anchor.anchorId);
    },
    eye(position: readonly number[], forward: readonly number[]): void {
      eye = { position: position as Eye['position'], forward: forward as Eye['forward'] };
    },
    light(intensity: number): void {
      // some phones measure for a second before they know
      if (!Number.isFinite(intensity) || intensity <= 0) return;
      // thirty reports in a second: only what an eye can see goes on
      if (Math.abs(intensity / get().light - 1) > 0.04) store.setState({ light: intensity });
    },
    /** A finger has touched the floor, or the glass: nobody has to be told any more. */
    touched(): void {
      tapped = true;
    },

    /** Time passes. `body` = what the feet do meanwhile. */
    step(ms: number, body: { calm: boolean; tooFast: boolean }): void {
      const { state } = get();
      if (state === 'closed') return;
      if (body.tooFast) return close('fast');
      since.restless = body.calm ? 0 : since.restless + ms;
      if (since.restless >= WALKED_MS) return close('walk');
      since.state += ms;
      const normal = tracking.state === TRACKING.normal;
      since.trouble = normal ? 0 : since.trouble + ms;
      if (state === 'searching') look(ms);
      else if (state === 'here' && since.trouble >= LOST_MS) enter('lost');
      else if (state === 'lost' && normal) {
        tapped = true;
        enter('here');
      }
      speak(ms);
    },
  };
}
export type Room = ReturnType<typeof createRoom>;

/** There is one camera, so there is one room. */
export const room = createRoom(director.switchTo);
export const roomStore = room.store;
