/**
 * Builds the map in small slices between two frames, the surroundings of the player first, and turns every piece into a file
 * for the engine. When the player has walked on, pieces that need more or fewer details are drawn again. A map that was
 * finished once comes back at once. Pure: clock and files come from outside.
 *
 * Everything in here is made from the family's own map. It stays in the memory and in the cache folder of this phone.
 */
import type { PropSpec, RealmTheme, Vec2 } from '@game/core';
import { hash32 } from '@game/core';
import type { GlbDocument } from '@game/glb';
import { writeGlb } from '@game/glb';
import type { Detail, GlobeMap, MapModelOptions, MapModelStep, PropPlacement } from '@game/globe';
import { mapModelSteps } from '@game/globe';
import { createStore } from 'zustand/vanilla';
import type { AssetSource } from '../../contracts/services.ts';

export interface MapPiece {
  /** Stays the same when the piece is drawn again with other details. */
  id: string;
  file: AssetSource;
  /** Middle of the piece in metres: x east, z south. */
  x: number;
  z: number;
  /** Lit windows: they shine by themselves. */
  glow: boolean;
}
export interface MapState {
  /** Stands for the globe and its dress. '' = nothing has been asked for yet. */
  key: string;
  pieces: MapPiece[];
  props: PropPlacement[];
  /** The surroundings of the player are there. */
  near: boolean;
  complete: boolean;
}
export interface MapWish {
  map: GlobeMap;
  theme: RealmTheme;
  props: readonly PropSpec[];
  /** How much this phone can draw. Another answer changes the pieces that stand there, not the whole map. */
  plan?: Pick<MapModelOptions, 'detailM' | 'maxTriangles'>;
}
export interface WorkTools {
  write(name: string, bytes: Uint8Array): Promise<AssetSource>;
  /** Deletes what begins with `name` up to its star, except what begins with one of `keep`. */
  discard(name: string, keep: readonly string[]): Promise<void>;
  /** Milliseconds. */
  now(): number;
}
interface Known {
  id: string;
  detail: Detail;
  triangles: number;
  drawnFrom?: Vec2;
}
interface Site {
  wish: MapWish;
  state: MapState;
  known: Map<string, Known>;
  /** Where the player was when the details were planned. */
  focus: Vec2;
  /** The level of the phone has changed since then. */
  outdated: boolean;
  steps: Generator<MapModelStep, unknown> | null;
  /** Documents that wait for their turn: turning a big one into bytes takes a slice of its own. */
  waiting: Array<{ piece: Omit<MapPiece, 'file'>; doc: GlbDocument }>;
  writing: number;
}

/**
 * Milliseconds for building in this picture. While the curtain is closed nobody sees a stutter. A map needs hundreds of small steps: a slow
 * phone draws few pictures, so it gets a share of each of them, otherwise its meadow would stay bare for the first minutes of a walk.
 */
export function sliceMs(lastPictureMs: number, hurry: boolean): number {
  const [least, share] = hurry ? [14, 0.3] : [3, 0.15];
  return Math.min(LONGEST_SLICE_MS, Math.max(least, share * lastPictureMs));
}
/** After a pause of the whole app the last picture has taken minutes. */
const LONGEST_SLICE_MS = 150;

const EMPTY: MapState = { key: '', pieces: [], props: [], near: false, complete: false };
export const ISLAND = 'island';
/** With so many pieces around the player the curtain may open. */
const NEAR_CHUNKS = 4;
/** After so many metres somebody checks whether other pieces need the details now. */
export const REPLAN_M = 45;
const WRITERS = 2;
/** Finished maps that wait on the shelf: the globe in the dress of today and in the one that it had before. */
const SHELF = 2;
/** The files of one map begin like this. */
const filesOf = (key: string): string => `map-${key}-`;

/** The meadow becomes the real town when its region has arrived: the same globe, another map. */
export function keyOf({ map, theme }: MapWish): string {
  const { roads, buildings, parks, water, places, radiusM, globe } = map;
  return hash32(
    globe.salt,
    radiusM,
    roads.length,
    buildings.length,
    parks.length,
    water.length,
    places.length,
    JSON.stringify(theme),
  ).toString(36);
}

export function createMapWork({ write, discard, now }: WorkTools) {
  const store = createStore<MapState>(() => EMPTY);
  let shelf: Site[] = [];
  let site: Site | null = null;

  /**
   * The streets around a home do not stay on this phone when the globe has gone from there. The copies of the 3D engine
   * follow when the app leaves the front (services/phone/leftovers.ts).
   */
  function tidy(): void {
    discard(
      'map-*',
      shelf.map(({ state }) => filesOf(state.key)),
    ).catch((error: unknown) => console.warn('Old pieces of a map could not be deleted', error));
  }

  const show = (which: Site, change: Partial<MapState>): void => {
    which.state = { ...which.state, ...change };
    if (which === site) store.setState(which.state, true);
  };
  const plan = (which: Site, focus: Vec2): void => {
    const { map, theme, props } = which.wish;
    which.focus = { x: focus.x, y: focus.y };
    which.outdated = false;
    const shown = [...which.known.values()];
    which.steps = mapModelSteps(map, theme, props, {
      focus: which.focus,
      splitGlow: true,
      ...which.wish.plan,
      ...(shown.length ? { shown } : {}),
    });
  };
  /** A map that is just being built is finished first: the next walk() looks at it once more. */
  const update = (which: Site, { plan: next }: MapWish): void => {
    const { detailM, maxTriangles } = which.wish.plan ?? {};
    if (detailM === next?.detailM && maxTriangles === next?.maxTriangles) return;
    which.wish = { ...which.wish, ...(next ? { plan: next } : {}) };
    which.outdated = which.known.size > 0 || which.steps !== null;
  };
  const checkComplete = (which: Site): void => {
    const complete = !which.steps && which.waiting.length === 0 && which.writing === 0;
    if (complete !== which.state.complete || (complete && !which.state.near))
      show(which, { complete, near: which.state.near || complete });
  };

  function put(which: Site, piece: MapPiece): void {
    const pieces = [...which.state.pieces.filter((old) => old.id !== piece.id), piece];
    const chunks = pieces.filter((one) => !one.glow && one.id !== ISLAND).length;
    show(which, {
      pieces,
      near: which.state.near || (chunks >= NEAR_CHUNKS && pieces.some((one) => one.id === ISLAND)),
    });
  }
  function send(which: Site): void {
    const { piece, doc } = which.waiting.shift()!;
    which.writing++;
    write(`${filesOf(which.state.key)}${piece.id.replace(':', '_')}.glb`, writeGlb(doc))
      .then((file) => put(which, { ...piece, file }))
      .catch((error: unknown) => console.warn('A piece of the map could not be saved', error))
      .finally(() => {
        which.writing--;
        checkComplete(which);
        // it was still on its way to the disk when the globe left
        if (!shelf.includes(which)) tidy();
      });
  }

  function take(which: Site, step: MapModelStep): void {
    if (step.kind === 'ground') which.waiting.push({ piece: { id: ISLAND, x: 0, z: 0, glow: false }, doc: step.doc });
    else if (step.kind === 'props') show(which, { props: step.props });
    else if (step.kind === 'chunk') {
      const { id, centre, detail, triangles, drawnFrom, doc, glow } = step.chunk;
      which.known.set(id, { id, detail, triangles, ...(drawnFrom ? { drawnFrom } : {}) });
      const at = { x: centre.x, z: -centre.y };
      if (doc.meshes.length) which.waiting.push({ piece: { id, ...at, glow: false }, doc });
      const lit = `${id}-lit`;
      if (glow) which.waiting.push({ piece: { id: lit, ...at, glow: true }, doc: glow });
      else if (which.state.pieces.some((piece) => piece.id === lit))
        show(which, { pieces: which.state.pieces.filter((piece) => piece.id !== lit) });
    }
  }

  return {
    store,
    /** Shows this globe in this dress. Asking again for the same one costs nothing. A globe that stands somewhere else now is forgotten. */
    show(wish: MapWish, focus: Vec2): void {
      const key = keyOf(wish);
      if (site?.state.key === key) return update(site, wish);
      site = shelf.find((old) => old.state.key === key) ?? {
        wish,
        state: { ...EMPTY, key },
        known: new Map(),
        focus,
        outdated: false,
        steps: null,
        waiting: [],
        writing: 0,
      };
      const { salt } = wish.map.globe;
      const before = shelf;
      shelf = [site, ...before.filter((old) => old !== site && old.wish.map.globe.salt === salt)].slice(0, SHELF);
      store.setState(site.state, true);
      // the first time there may be something from the last time that somebody has played
      if (before.length === 0 || before.some((old) => !shelf.includes(old))) tidy();
      update(site, wish);
      if (!site.state.complete && !site.steps && site.known.size === 0) plan(site, focus);
    },
    /** The player has moved. */
    walk(to: Vec2): void {
      if (!site || site.steps) return;
      if (site.outdated || Math.hypot(to.x - site.focus.x, to.y - site.focus.y) >= REPLAN_M) plan(site, to);
    },
    /** Works for about this long. Something is always done, however short the time is. */
    step(ms: number): void {
      const which = site;
      if (!which || (!which.steps && which.waiting.length === 0)) return;
      const end = now() + ms;
      do {
        if (which.waiting.length > 0 && which.writing < WRITERS) {
          send(which);
        } else if (which.steps && which.waiting.length < WRITERS) {
          const { done, value } = which.steps.next();
          if (done) {
            which.steps = null;
            checkComplete(which);
            return;
          }
          take(which, value as MapModelStep);
        } else return;
      } while (now() < end);
    },
    get busy(): boolean {
      return site !== null && (site.steps !== null || site.waiting.length > 0 || site.writing > 0);
    },
  };
}
export type MapWork = ReturnType<typeof createMapWork>;
