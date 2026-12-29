/** Changes to finished documents: recolouring, dressing up and merging. Runs on the phone. */
import type { GlbDocument, GlbMesh, Rgba } from './types.ts';

const linear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** '#rrggbb' as the linear factor that glTF materials use. */
export function hexToLinear(hex: string, alpha = 1): Rgba {
  const n = Number.parseInt(hex.slice(1), 16);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a colour: ${hex}`);
  return [linear(((n >> 16) & 255) / 255), linear(((n >> 8) & 255) / 255), linear((n & 255) / 255), alpha];
}

/** Sets the colour of materials by name, for example { skin: '#e0a981', hair: '#5a3a28' }. */
export function recolour(doc: GlbDocument, colours: Record<string, string>): GlbDocument {
  return {
    ...doc,
    materials: doc.materials.map((m) => {
      const hex = colours[m.name];
      return hex ? { ...m, baseColor: hexToLinear(hex, m.baseColor?.[3] ?? 1) } : m;
    }),
  };
}

/**
 * Dresses a body: adds the meshes of other documents to its skeleton. Every part must be skinned to joints with
 * the same names as the body; it keeps its own bind matrices, so one hat fits a small and a tall head.
 */
export function dress(body: GlbDocument, parts: GlbDocument[]): GlbDocument {
  const out: GlbDocument = {
    ...body,
    nodes: body.nodes.map((n) => ({ ...n })),
    roots: [...body.roots],
    meshes: [...body.meshes],
    skins: [...body.skins],
    materials: [...body.materials],
    textures: [...body.textures],
  };
  const byName = new Map(out.nodes.map((n, i) => [n.name, i]));
  for (const part of parts) {
    const materialAt = out.materials.length;
    const textureAt = out.textures.length;
    const shift = (i: number | undefined): number | undefined => (i === undefined ? undefined : i + textureAt);
    out.textures.push(...part.textures);
    out.materials.push(
      ...part.materials.map((m) => {
        const copy = { ...m };
        for (const key of [
          'baseColorTexture',
          'metallicRoughnessTexture',
          'normalTexture',
          'occlusionTexture',
          'emissiveTexture',
        ] as const) {
          const moved = shift(m[key]);
          if (moved !== undefined) copy[key] = moved;
        }
        return copy;
      }),
    );
    for (const node of part.nodes) {
      if (node.mesh === undefined) continue;
      const mesh = part.meshes[node.mesh]!;
      const moved: GlbMesh = {
        name: mesh.name,
        parts: mesh.parts.map((p) => ({ ...p, material: p.material + materialAt })),
      };
      out.meshes.push(moved);
      let skin: number | undefined;
      if (node.skin !== undefined) {
        const s = part.skins[node.skin]!;
        const joints = s.joints.map((j) => {
          const name = part.nodes[j]!.name;
          const at = byName.get(name);
          if (at === undefined) throw new Error(`The body has no joint "${name}"`);
          return at;
        });
        out.skins.push({ ...s, joints });
        skin = out.skins.length - 1;
      }
      out.nodes.push({ name: node.name, mesh: out.meshes.length - 1, ...(skin !== undefined ? { skin } : {}) });
      out.roots.push(out.nodes.length - 1);
    }
  }
  return out;
}
