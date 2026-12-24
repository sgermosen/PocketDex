/** draft */
import type { PropSpec, RealmTheme } from '@game/core';
import type { GlbDocument } from '@game/glb';
import type { GlobeMap } from '../types.ts';
import { emptyDocument } from '@game/glb';
import { hash32 } from '@game/core';
import { groundOf } from '../map/ground.ts';
import { drawIsland } from './island.ts';
import { drawLayers, layersOf } from './layers.ts';
import { Mesh } from './mesh.ts';
import { paletteOf } from './palette.ts';
import { fillChunk, sitesIn } from './town.ts';

export function draftChunk(map: GlobeMap, theme: RealmTheme, _props: PropSpec[], x0: number, y0: number, detail: 0 | 1 | 2): { doc: GlbDocument; triangles: number; ms: number[] } {
  const ground = groundOf(map);
  const mesh = new Mesh();
  const glow = new Mesh();
  const seed = hash32(map.globe.salt, 'look');
  const p = paletteOf(theme);
  const l = layersOf(ground, x0, y0, 256, detail, seed);
  for (const _ of drawLayers(mesh, l, p, detail, seed)) void 0;
  const before = mesh.triangles;
  const chunk = { x0, y0, size: 256, detail };
  const sites = sitesIn(ground, chunk, l);
  for (const _ of fillChunk({ mesh, glow }, ground, chunk, l, p, sites, (x, y) => (l.grid.sample(l.patch, x, y) > 0 ? p.patch : p.ground))) void 0;
  const part = mesh.part(0);
  const lights = glow.part(1);
  void before;
  const doc = emptyDocument();
  doc.materials.push({ name: 'map', baseColor: [1, 1, 1, 1], metallic: 0, roughness: 0.95 });
  doc.materials.push({ name: 'glow', baseColor: [1, 1, 1, 1], metallic: 0, roughness: 1, unlit: true });
  if (part) doc.meshes.push({ name: 'map', parts: lights ? [part, lights] : [part] });
  doc.nodes.push({ name: 'map', mesh: 0 });
  doc.roots.push(0);
  return { doc, triangles: mesh.triangles + glow.triangles, ms: [before, sites.length] };
}

export function draftIsland(map: GlobeMap, theme: RealmTheme): GlbDocument {
  const mesh = new Mesh();
  drawIsland(mesh, groundOf(map), paletteOf(theme), hash32(map.globe.salt, 'look'));
  const doc = emptyDocument();
  doc.materials.push({ name: 'map', baseColor: [1, 1, 1, 1], metallic: 0, roughness: 0.95 });
  doc.meshes.push({ name: 'map', parts: [mesh.part(0)!] });
  doc.nodes.push({ name: 'map', mesh: 0 });
  doc.roots.push(0);
  return doc;
}
