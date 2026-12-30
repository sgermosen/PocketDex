/** Draws one chunk of the map, step by step: ground, houses, trees, small things. */
import type { RealmTheme, Vec2 } from '@game/core';
import { hash32 } from '@game/core';
import type { GlbDocument, MeshPart } from '@game/glb';
import { emptyDocument } from '@game/glb';
import { groundOf } from '../map/ground.ts';
import type { GlobeMap, MapChunk } from '../types.ts';
import { drawSigns, drawTrees, drawTrifles, treeCost, treesIn } from './garden.ts';
import { drawFarLayers, drawLayers, layersOf } from './layers.ts';
import { Mesh } from './mesh.ts';
import { paletteOf } from './palette.ts';
import { patternOf } from './pattern.ts';
import type { ChunkPlan } from './plan.ts';
import { CHUNK_M } from './plan.ts';
import { drawTown, sitesIn } from './town.ts';
import type { HouseMeshes } from './toy.ts';

export interface ModelLook {
  /** Puts sunlight into the colours and marks the material as unlit: the cheapest way to show the map. */
  unlit?: boolean;
  /** Windows go into a document of their own (`MapChunk.glow`), for engines that paint a whole file with one material. */
  splitGlow?: boolean;
}

/** One document with up to two materials: "map" follows the light of the scene, "glow" shines by itself. */
export function documentOf(name: string, solid: MeshPart | null, glow: MeshPart | null, look: ModelLook): GlbDocument {
  const doc = emptyDocument();
  const parts: MeshPart[] = [];
  if (solid) {
    doc.materials.push({
      name: 'map',
      baseColor: [1, 1, 1, 1],
      metallic: 0,
      roughness: 0.95,
      ...(look.unlit ? { unlit: true } : {}),
    });
    parts.push({ ...solid, material: 0 });
  }
  if (glow) {
    parts.push({ ...glow, material: doc.materials.length });
    doc.materials.push({ name: 'glow', baseColor: [1, 1, 1, 1], metallic: 0, roughness: 1, unlit: true });
  }
  if (!parts.length) return doc;
  doc.meshes.push({ name, parts });
  doc.nodes.push({ name, mesh: 0 });
  doc.roots.push(0);
  return doc;
}

/** With so many triangles the ground is drawn as finely as it can be. */
const ROOMY = 12_000;
/** Kept free for flowers and waves. */
const TRIFLES_SHARE = 0.06;

export function* chunkSteps(
  map: GlobeMap,
  theme: RealmTheme,
  plan: ChunkPlan,
  focus: Vec2 = plan.centre,
  look: ModelLook = {},
): Generator<void, MapChunk> {
  const ground = groundOf(map);
  const seed = hash32(map.globe.salt, 'look');
  const p = paletteOf(theme);
  const { detail, limit } = plan;
  const pattern = patternOf(theme.floor?.pattern);
  const layers = yield* layersOf(ground, plan.x0, plan.y0, CHUNK_M, detail, pattern);
  const blank = (): Mesh => new Mesh(look.unlit);
  const to: HouseMeshes = { mesh: blank(), glow: new Mesh() };
  if (detail === 2) to.mesh = drawFarLayers(blank, layers, p, limit * 0.55);
  else yield* drawLayers(to.mesh, layers, p, detail, seed, limit > ROOMY);
  yield;
  if (detail === 0) yield* drawSigns(to.mesh, ground, plan, layers, p);
  yield;

  const room = (): number => limit - to.mesh.triangles - to.glow.triangles;
  const trees = yield* treesIn(ground, plan);
  const [least, most] = treeCost(trees, plan);
  const sites = yield* sitesIn(ground, plan, layers);
  yield;
  // houses first, but a park never loses all of its trees
  const kept = detail === 0 ? limit * TRIFLES_SHARE : 0;
  const complete = yield* drawTown(to, plan, sites, p, layers, room() - kept - Math.min(least, room() * 0.4), focus);
  yield;
  yield* drawTrees(to.mesh, ground, plan, trees, layers, p, seed, Math.min(most, room() - kept), focus);
  yield;
  const all = !detail && (yield* drawTrifles(to.mesh, ground, plan, layers, p, seed, limit - to.glow.triangles, focus));
  yield;

  const triangles = limit - room();
  const [solid, glow] = [to.mesh.part(0), to.glow.part(0)];
  const chunk: MapChunk = {
    id: plan.id,
    centre: plan.centre,
    detail,
    triangles,
    doc: documentOf(`chunk-${plan.id}`, solid, look.splitGlow ? null : glow, look),
  };
  if (detail === 0 && !(complete && all)) chunk.drawnFrom = { x: focus.x, y: focus.y };
  if (look.splitGlow && glow) chunk.glow = documentOf(`glow-${plan.id}`, null, glow, look);
  return chunk;
}
