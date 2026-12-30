import type { GltfJson, GltfPrimitive } from './json.ts';
import { CHUNK_BIN, CHUNK_JSON, FLOAT, I8, I16, MAGIC, U16, U32 } from './json.ts';
import type { GlbChannel, GlbDocument, GlbMaterial, MeshPart, Quat, Rgba, Vec3 } from './types.ts';

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as const;

/** Splits a .glb file into its JSON and binary part. */
export function splitGlb(bytes: Uint8Array): { json: GltfJson; bin: Uint8Array } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || view.getUint32(0, true) !== MAGIC) throw new Error('Not a GLB file');
  let json: GltfJson | null = null;
  let bin = new Uint8Array(0);
  for (let at = 12; at + 8 <= bytes.length; ) {
    const length = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const chunk = bytes.subarray(at + 8, at + 8 + length);
    if (kind === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(chunk)) as GltfJson;
    else if (kind === CHUNK_BIN) bin = chunk as Uint8Array<ArrayBuffer>;
    at += 8 + length;
  }
  if (!json) throw new Error('GLB file without JSON');
  return { json, bin };
}

/** Reads a .glb file that uses the features of GlbDocument (as written by writeGlb and by common exporters). */
export function readGlb(bytes: Uint8Array): GlbDocument {
  const { json, bin } = splitGlb(bytes);

  /** Values of an accessor. Integers stay as they are, normalized or not. */
  const raw = (index: number): { values: number[]; normalized: boolean; componentType: number } => {
    const a = json.accessors![index]!;
    const size = SIZE[a.type];
    const width =
      a.componentType === FLOAT || a.componentType === U32
        ? 4
        : a.componentType === U16 || a.componentType === I16
          ? 2
          : 1;
    const values = Array<number>(a.count * size).fill(0);
    if (a.bufferView === undefined) return { values, normalized: !!a.normalized, componentType: a.componentType };
    const v = json.bufferViews![a.bufferView]!;
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const stride = v.byteStride ?? width * size;
    const data = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
    for (let i = 0; i < a.count; i++) {
      for (let k = 0; k < size; k++) {
        const at = start + i * stride + k * width;
        values[i * size + k] =
          a.componentType === FLOAT
            ? data.getFloat32(at, true)
            : a.componentType === U32
              ? data.getUint32(at, true)
              : a.componentType === U16
                ? data.getUint16(at, true)
                : a.componentType === I16
                  ? data.getInt16(at, true)
                  : a.componentType === I8
                    ? data.getInt8(at)
                    : data.getUint8(at);
      }
    }
    return { values, normalized: !!a.normalized, componentType: a.componentType };
  };
  const floats = (index: number): Float32Array => {
    const r = raw(index);
    const scale = !r.normalized
      ? 1
      : r.componentType === U16
        ? 1 / 65535
        : r.componentType === I16
          ? 1 / 32767
          : r.componentType === I8
            ? 1 / 127
            : r.componentType === FLOAT
              ? 1
              : 1 / 255;
    return scale === 1 ? Float32Array.from(r.values) : Float32Array.from(r.values, (x) => Math.max(-1, x * scale));
  };
  /** 0-255 bytes from any colour or weight encoding. */
  const bytes255 = (index: number): Uint8Array => {
    const r = raw(index);
    const scale = r.componentType === FLOAT ? 255 : r.componentType === U16 ? 255 / 65535 : 1;
    return Uint8Array.from(r.values, (x) => Math.round(Math.min(255, Math.max(0, x * scale))));
  };

  const part = (p: GltfPrimitive, targetNames: string[]): MeshPart => {
    const a = p.attributes;
    const positions = floats(a['POSITION']!);
    const count = positions.length / 3;
    const index = p.indices === undefined ? Array.from({ length: count }, (_, i) => i) : raw(p.indices).values;
    let colors = a['COLOR_0'] === undefined ? undefined : bytes255(a['COLOR_0']);
    if (colors && colors.length === count * 3) {
      const rgb = colors;
      colors = Uint8Array.from({ length: count * 4 }, (_, i) =>
        i % 4 === 3 ? 255 : rgb[Math.floor(i / 4) * 3 + (i % 4)]!,
      );
    }
    return {
      positions,
      ...(a['NORMAL'] !== undefined ? { normals: floats(a['NORMAL']) } : {}),
      ...(a['TEXCOORD_0'] !== undefined ? { uvs: floats(a['TEXCOORD_0']) } : {}),
      ...(colors ? { colors } : {}),
      ...(a['JOINTS_0'] !== undefined ? { joints: Uint8Array.from(raw(a['JOINTS_0']).values) } : {}),
      ...(a['WEIGHTS_0'] !== undefined ? { weights: bytes255(a['WEIGHTS_0']) } : {}),
      indices: count > 65535 ? Uint32Array.from(index) : Uint16Array.from(index),
      material: p.material ?? 0,
      ...(p.targets?.length
        ? {
            targets: p.targets.map((t, i) => ({
              name: targetNames[i] ?? `target${i}`,
              positions: floats(t['POSITION']!),
              ...(t['NORMAL'] !== undefined ? { normals: floats(t['NORMAL']) } : {}),
            })),
          }
        : {}),
    };
  };

  const image = (texture: number): number => json.textures![texture]!.source ?? 0;
  const materials = (json.materials ?? [{ name: 'default' }]).map((m, i): GlbMaterial => {
    const pbr = m.pbrMetallicRoughness ?? {};
    return {
      name: m.name ?? `material${i}`,
      baseColor: (pbr.baseColorFactor ?? [1, 1, 1, 1]) as Rgba,
      metallic: pbr.metallicFactor ?? 1,
      roughness: pbr.roughnessFactor ?? 1,
      ...(pbr.baseColorTexture ? { baseColorTexture: image(pbr.baseColorTexture.index) } : {}),
      ...(pbr.metallicRoughnessTexture ? { metallicRoughnessTexture: image(pbr.metallicRoughnessTexture.index) } : {}),
      ...(m.normalTexture
        ? { normalTexture: image(m.normalTexture.index), normalScale: m.normalTexture.scale ?? 1 }
        : {}),
      ...(m.occlusionTexture ? { occlusionTexture: image(m.occlusionTexture.index) } : {}),
      ...(m.emissiveTexture ? { emissiveTexture: image(m.emissiveTexture.index) } : {}),
      ...(m.emissiveFactor ? { emissive: m.emissiveFactor as Vec3 } : {}),
      ...(m.alphaMode ? { alphaMode: m.alphaMode } : {}),
      ...(m.alphaCutoff !== undefined ? { alphaCutoff: m.alphaCutoff } : {}),
      ...(m.doubleSided ? { doubleSided: true } : {}),
      ...(m.extensions?.['KHR_materials_unlit'] ? { unlit: true } : {}),
    };
  });

  const samplerOf = new Map((json.textures ?? []).map((t) => [t.source ?? 0, t.sampler]));
  return {
    nodes: (json.nodes ?? []).map((n, i) => ({
      name: n.name ?? `node${i}`,
      ...(n.translation ? { translation: n.translation as Vec3 } : {}),
      ...(n.rotation ? { rotation: n.rotation as Quat } : {}),
      ...(n.scale ? { scale: n.scale as Vec3 } : {}),
      ...(n.children ? { children: [...n.children] } : {}),
      ...(n.mesh !== undefined ? { mesh: n.mesh } : {}),
      ...(n.skin !== undefined ? { skin: n.skin } : {}),
    })),
    roots: [...(json.scenes?.[json.scene ?? 0]?.nodes ?? [])],
    meshes: (json.meshes ?? []).map((m, i) => ({
      name: m.name ?? `mesh${i}`,
      parts: m.primitives.map((p) => part(p, m.extras?.targetNames ?? [])),
    })),
    skins: (json.skins ?? []).map((s, i) => ({
      name: s.name ?? `skin${i}`,
      joints: [...s.joints],
      inverseBind: floats(s.inverseBindMatrices!),
    })),
    materials,
    textures: (json.images ?? []).map((im, i) => {
      const v = json.bufferViews![im.bufferView!]!;
      const sampler = json.samplers?.[samplerOf.get(i) ?? -1];
      return {
        name: im.name ?? `texture${i}`,
        mime: im.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png',
        data: bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength),
        wrap: sampler?.wrapS === 33071 ? 'clamp' : 'repeat',
      };
    }),
    animations: (json.animations ?? []).map((a, i) => ({
      name: a.name ?? `clip${i}`,
      channels: a.channels
        .filter(
          (c) => c.target.node !== undefined && ['translation', 'rotation', 'scale', 'weights'].includes(c.target.path),
        )
        .map((c): GlbChannel => {
          const s = a.samplers[c.sampler]!;
          return {
            node: c.target.node!,
            path: c.target.path as GlbChannel['path'],
            times: floats(s.input),
            values: floats(s.output),
            interpolation: s.interpolation === 'STEP' ? 'STEP' : 'LINEAR',
          };
        }),
    })),
    ...(json.asset.extras ? { extras: json.asset.extras } : {}),
  };
}
