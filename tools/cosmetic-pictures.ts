/**
 * A picture of every hat, outfit, backpack and lantern, for the wardrobe and the stall. The app builds these things out of code
 * (apps/mobile/src/stage/keeper), so the same code stands in the studio here, in the light of all stickers.
 *
 *   npm run assets:cosmetics        writes build/assets/cosmetics/<id>.webp, only what has changed
 *
 * Ribbons, footprints and glass are effects: the app draws them from their colours (apps/mobile/src/ui/icons/cosmetics.ts).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rawContent } from '@game/content';
import type { CosmeticDef } from '@game/core';
import { DEFAULT_AVATAR, SKIN_TONES } from '@game/core';
import type { GlbDocument, MeshPart } from '@game/glb';
import { writeGlb } from '@game/glb';
import { modeller, toLinear } from '../apps/mobile/src/stage/clay/kit.ts';
import { buildOf } from '../apps/mobile/src/stage/keeper/build.ts';
import type { HatStand } from '../apps/mobile/src/stage/keeper/hats.ts';
import { HATS, hatStand } from '../apps/mobile/src/stage/keeper/hats.ts';
import { hatPlace, keeperFigure } from '../apps/mobile/src/stage/keeper/keeper.ts';
import { J } from '../apps/mobile/src/stage/keeper/moves.ts';
import { LANTERNS, PACKS } from '../apps/mobile/src/stage/keeper/things.ts';
import { sha256 } from '../packages/creature-factory/src/node/hash.ts';
import { bundleProduct, PagePool } from '../packages/creature-factory/src/node/pages.ts';
import { isStarted } from './started.mjs';

const OUT = fileURLToPath(new URL('../build/assets/cosmetics/', import.meta.url));

interface View {
  yaw: number;
  pitch: number;
}
const VIEWS: Record<string, View> = {
  hat: { yaw: -22, pitch: 14 },
  outfit: { yaw: -22, pitch: 12 },
  // what matters is on their back
  pack: { yaw: 158, pitch: 12 },
  lantern: { yaw: -22, pitch: 12 },
};
/** On the phone a light shines at night. In the bright studio the same light would only be a pale spot. */
const EMBER: [number, number, number] = [0.3, 0.1, 0];
const DEEPER = [1, 0.85, 0.22, 1];
/** Things that cannot be recognised from where all the others are seen. */
const OWN_VIEWS: Record<string, View> = {
  // rings are only rings from above
  'hat-flower': { yaw: -14, pitch: 24 },
  'hat-leaf-wreath': { yaw: -14, pitch: 26 },
  'hat-paper-crown': { yaw: -22, pitch: 22 },
  'hat-kind-mask': { yaw: -12, pitch: 6 },
  // wings and tail
  'outfit-bee': { yaw: -34, pitch: 12 },
  'outfit-dragon': { yaw: -40, pitch: 12 },
};

/** Without the head, the hands and the lantern: only what hangs in the wardrobe. */
function clothesOf(part: MeshPart, skin: readonly number[]): MeshPart {
  const { joints, colors } = part;
  if (!joints || !colors) return part;
  const isSkin = (v: number): boolean => {
    // the shade of the shape makes it darker, but never another colour
    const [r, g, b] = skin.map((own, i) => colors[v * 4 + i]! / 255 / own) as [number, number, number];
    return Math.abs(g - r) < 0.02 && Math.abs(b - r) < 0.03;
  };
  const kept: number[] = [];
  for (let i = 0; i < part.indices.length; i += 3) {
    const v = part.indices[i]!;
    const joint = joints[v * 4]!;
    if (joint === J.head || joint === J.eyes || joint === J.lamp) continue;
    if ((joint === J.armL || joint === J.armR) && isSkin(v)) continue;
    kept.push(...part.indices.slice(i, i + 3));
  }
  return { ...part, indices: new Uint32Array(kept) };
}

const pointsOf = (document: GlbDocument): Float32Array[] =>
  document.meshes.flatMap((mesh) =>
    mesh.parts.map((part) => {
      const used = new Float32Array(part.indices.length * 3);
      part.indices.forEach((v, i) => used.set(part.positions.subarray(v * 3, v * 3 + 3), i * 3));
      return used;
    }),
  );
function boundsOf(document: GlbDocument): { min: number[]; max: number[] } {
  const [min, max] = [
    [1e9, 1e9, 1e9],
    [-1e9, -1e9, -1e9],
  ];
  for (const points of pointsOf(document))
    points.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3]!, v);
      max[i % 3] = Math.max(max[i % 3]!, v);
    });
  return { min, max };
}

/** On the ground in the middle, about one unit large: that is what the lights of the studio are made for. */
function inTheStudio(document: GlbDocument): GlbDocument {
  const { min, max } = boundsOf(document);
  const scale = 1 / Math.max(...max.map((v, i) => v - min[i]!));
  const from = [(min[0]! + max[0]!) / 2, min[1]!, (min[2]! + max[2]!) / 2];
  for (const { parts } of document.meshes)
    for (const part of parts) part.positions = part.positions.map((v, i) => (v - from[i % 3]!) * scale);
  return document;
}

/** Exactly where and as large as it is worn, because some patterns depend on it. */
function alone(id: string, slot: string): GlbDocument | null {
  const body = buildOf(DEFAULT_AVATAR);
  const kit = modeller();
  const [make, stand]: [((stand: HatStand) => void) | undefined, HatStand] =
    slot === 'hat'
      ? [HATS[id], hatStand(kit, hatPlace(body), body.head, 0)]
      : slot === 'pack'
        ? [PACKS[id], hatStand(kit, [0, body.arms - 0.065, -0.082], 0.122, 0)]
        : [LANTERNS[id], hatStand(kit, [body.hand[0], body.hand[1] - 0.012, body.hand[2] + 0.004], 0.128, 0)];
  if (!make) return null;
  make(stand);
  return inTheStudio(kit.document(id));
}
/** Worn by nobody, but still in the shape of somebody: at the size of a plate the head would take more room than the clothes. */
function dressed(id: string): GlbDocument {
  const avatar = { ...DEFAULT_AVATAR, body: 'tall' } as const;
  const figure = keeperFigure({ avatar, equipped: { outfit: id } });
  const skin = toLinear(SKIN_TONES[avatar.skin]);
  for (const mesh of figure.meshes) mesh.parts = mesh.parts.map((part) => clothesOf(part, skin));
  return figure;
}

export function modelOf({ id, slot }: Pick<CosmeticDef, 'id' | 'slot'>): Uint8Array | null {
  const document = slot === 'outfit' ? dressed(id) : alone(id, slot);
  if (!document) return null;
  for (const part of document.meshes.flatMap((mesh) => mesh.parts)) {
    const material = document.materials[part.material]!;
    if (material.name !== 'ember' || !part.colors) continue;
    material.emissive = EMBER;
    part.colors = part.colors.map((v, i) => v * DEEPER[i % 4]!);
  }
  document.extras = { bounds: boundsOf(document) };
  return writeGlb(document);
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const list = join(OUT, 'index.json');
  const before: Record<string, string> = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {};
  const studio = sha256(await bundleProduct());
  const now: Record<string, string> = {};
  const open: { id: string; glb: Uint8Array; view: View }[] = [];
  for (const cosmetic of rawContent.cosmetics) {
    const { id, slot, style } = cosmetic;
    if (!style.model) continue;
    const glb = modelOf(cosmetic);
    if (!glb) throw new Error(`${id} is in the content, but nobody has built it in apps/mobile/src/stage/keeper`);
    const view = OWN_VIEWS[id] ?? VIEWS[slot]!;
    now[id] = sha256(sha256(glb) + studio + JSON.stringify(view));
    if (now[id] !== before[id] || !existsSync(join(OUT, `${id}.webp`))) open.push({ id, glb, view });
  }
  for (const file of readdirSync(OUT))
    if (file.endsWith('.webp') && !(file.slice(0, -5) in now)) rmSync(join(OUT, file));

  if (open.length > 0) {
    const pool = await PagePool.open(1);
    try {
      for (const { id, glb, view } of open) {
        const shot = { size: 256, ...view };
        const { picture } = await pool.run('portrait', Buffer.from(glb).toString('base64'), shot, false);
        writeFileSync(join(OUT, `${id}.webp`), Buffer.from(picture, 'base64'));
      }
    } finally {
      await pool.close();
    }
  }
  writeFileSync(list, `${JSON.stringify(now, null, 1)}\n`);
  console.log(`Things to wear: ${Object.keys(now).length} pictures, ${open.length} of them new.`);
}

if (isStarted(import.meta.url)) await main();
