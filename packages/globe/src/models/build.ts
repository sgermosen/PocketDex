/** The whole map as 3D documents: all at once, or piece by piece with pauses in between. */
import type { PropSpec, RealmTheme, Vec2 } from '@game/core';
import { distance, hash32 } from '@game/core';
import type { GlbDocument } from '@game/glb';
import { emptyDocument } from '@game/glb';
import { groundOf } from '../map/ground.ts';
import type { GlobeMap, MapChunk, MapModels, PropPlacement } from '../types.ts';
import type { ModelLook } from './chunk.ts';
import { chunkSteps, documentOf } from './chunk.ts';
import { drawIsland } from './island.ts';
import { Mesh } from './mesh.ts';
import { paletteOf } from './palette.ts';
import type { ChunkPlan, PlanOptions } from './plan.ts';
import { Budget, cellsOf, LAZY_M } from './plan.ts';
import { propSteps } from './props.ts';

export interface MapModelOptions extends ModelLook, PlanOptions {
  /** Where the player is: chunks around get all details and come first. The middle of the globe if left out. */
  focus?: Vec2;
  /**
   * What is on the screen already. When the player has walked on, only the chunks that need more or fewer details are
   * drawn again, and neither the island nor the props.
   */
  shown?: ReadonlyArray<Pick<MapChunk, 'id' | 'detail' | 'triangles' | 'drawnFrom'>>;
}

export type MapModelStep =
  /** Nothing new yet: a good moment for a pause. */
  | { kind: 'work' }
  | { kind: 'ground'; doc: GlbDocument }
  | { kind: 'props'; props: PropPlacement[] }
  | { kind: 'chunk'; chunk: MapChunk; left: number };

const WORK: MapModelStep = { kind: 'work' };
/** A chunk that did not get all of its details is only drawn again when the player comes this close to it. */
const STALE_NEAR_M = 60;

/** The island below the chunks, its raised edge and the hills outside. */
export function islandModel(map: GlobeMap, theme: RealmTheme, look: ModelLook = {}): GlbDocument {
  const mesh = new Mesh(look.unlit);
  drawIsland(mesh, groundOf(map), paletteOf(theme), hash32(map.globe.salt, 'look'));
  return documentOf('island', mesh.part(0), null, look);
}

function finish<T>(steps: Generator<unknown, T>): T {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value as T;
  }
}

/** One chunk without pauses. */
export const buildChunk = (
  map: GlobeMap,
  theme: RealmTheme,
  plan: ChunkPlan,
  focus?: Vec2,
  look?: ModelLook,
): MapChunk => finish(chunkSteps(map, theme, plan, focus, look));

/** Yields finished pieces, the closest ones first, and pauses of work in between. Every step takes a few milliseconds. */
export function* mapModelSteps(
  map: GlobeMap,
  theme: RealmTheme,
  props: readonly PropSpec[],
  options: MapModelOptions = {},
): Generator<MapModelStep, MapModels> {
  const { focus = { x: 0, y: 0 }, shown } = options;
  const known = new Map(shown?.map((c) => [c.id, c]));
  const ground = known.size ? emptyDocument() : islandModel(map, theme, options);
  if (!known.size) yield { kind: 'ground', doc: ground };
  const cells = cellsOf(map, focus);
  const budget = new Budget(cells.length, options);
  const chunks: MapChunk[] = [];
  let placed: PropPlacement[] = [];
  for (const [i, cell] of cells.entries()) {
    const old = known.get(cell.id);
    const plan = budget.next(cell, old);
    const stale = old?.drawnFrom && cell.distance < STALE_NEAR_M && distance(old.drawnFrom, focus) > LAZY_M;
    if (old && plan.keep && !stale) {
      budget.spend(old.triangles);
      continue;
    }
    const steps = chunkSteps(map, theme, plan, focus, options);
    let step = steps.next();
    while (!step.done) {
      yield WORK;
      step = steps.next();
    }
    budget.spend(step.value.triangles);
    chunks.push(step.value);
    yield { kind: 'chunk', chunk: step.value, left: cells.length - i - 1 };
    // the surroundings of the player are complete: now the decoration
    if (!known.size && i === Math.min(3, cells.length - 1)) {
      const place = propSteps(map, props);
      let next = place.next();
      while (!next.done) {
        yield WORK;
        next = place.next();
      }
      placed = next.value;
      yield { kind: 'props', props: placed };
    }
  }
  return { ground, chunks, props: placed };
}

/** Everything at once: for tests, tools and small globes. */
export const buildMapModels = (
  map: GlobeMap,
  theme: RealmTheme,
  props: readonly PropSpec[],
  options?: MapModelOptions,
): MapModels => finish(mapModelSteps(map, theme, props, options));
