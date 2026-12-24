/** The whole map as 3D documents: all at once, or piece by piece with pauses in between. */
import type { PropSpec, RealmTheme, Vec2 } from '@game/core';
import type { GlbDocument } from '@game/glb';
import type { GlobeMap, MapChunk, MapModels, PropPlacement } from '../types.ts';
import type { ModelLook } from './chunk.ts';
import type { ChunkPlan, PlanOptions } from './plan.ts';
import { hash32 } from '@game/core';
import { groundOf } from '../map/ground.ts';
import { chunkSteps, documentOf } from './chunk.ts';
import { drawIsland } from './island.ts';
import { Mesh } from './mesh.ts';
import { paletteOf } from './palette.ts';
import { planChunks } from './plan.ts';
import { propPlacements } from './props.ts';

export interface MapModelOptions extends ModelLook, PlanOptions {
  /** Where the player is: chunks around get all details and come first. The middle of the globe if left out. */
  focus?: Vec2;
}

export type MapModelStep =
  /** Nothing new yet: a good moment for a pause. */
  | { kind: 'work' }
  | { kind: 'ground'; doc: GlbDocument }
  | { kind: 'props'; props: PropPlacement[] }
  | { kind: 'chunk'; chunk: MapChunk; left: number };

const WORK: MapModelStep = { kind: 'work' };

/** The island below the chunks, its raised edge and the hills outside. */
export function islandModel(map: GlobeMap, theme: RealmTheme, look: ModelLook = {}): GlbDocument {
  const mesh = new Mesh(look.unlit);
  drawIsland(mesh, groundOf(map), paletteOf(theme), hash32(map.globe.salt, 'look'));
  return documentOf('island', mesh.part(0), null, look);
}

/** One chunk without pauses. */
export function buildChunk(map: GlobeMap, theme: RealmTheme, plan: ChunkPlan, focus?: Vec2, look?: ModelLook): MapChunk {
  const steps = chunkSteps(map, theme, plan, focus, look);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Yields finished pieces, the closest ones first, and pauses of work in between. Every step takes a few milliseconds. */
export function* mapModelSteps(map: GlobeMap, theme: RealmTheme, props: readonly PropSpec[], options: MapModelOptions = {}): Generator<MapModelStep, MapModels> {
  const focus = options.focus ?? { x: 0, y: 0 };
  const ground = islandModel(map, theme, options);
  yield { kind: 'ground', doc: ground };
  const plans = planChunks(map, focus, options);
  const chunks: MapChunk[] = [];
  let placed: PropPlacement[] = [];
  for (const plan of plans) {
    const steps = chunkSteps(map, theme, plan, focus, options);
    let step = steps.next();
    while (!step.done) {
      yield WORK;
      step = steps.next();
    }
    chunks.push(step.value);
    yield { kind: 'chunk', chunk: step.value, left: plans.length - chunks.length };
    // the surroundings of the player are complete: now the decoration
    if (chunks.length === Math.min(4, plans.length)) {
      placed = propPlacements(map, props);
      yield { kind: 'props', props: placed };
    }
  }
  return { ground, chunks, props: placed };
}

/** Everything at once: for tests, tools and small globes. */
export function buildMapModels(map: GlobeMap, theme: RealmTheme, props: readonly PropSpec[], options: MapModelOptions = {}): MapModels {
  const steps = mapModelSteps(map, theme, props, options);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
