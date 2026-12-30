import type { GltfAccessor, GltfBufferView, GltfJson, GltfMaterial, GltfTextureRef } from './json.ts';
import { CHUNK_BIN, CHUNK_JSON, FLOAT, I16, MAGIC, U8, U16, U32 } from './json.ts';
import type { GlbDocument, GlbMaterial, GlbTexture, MeshPart } from './types.ts';

const VERTEX = 34962;
const ELEMENT = 34963;
const encoder = new TextEncoder();

/** Collects binary data; every view starts on a 4-byte border as glTF demands. */
class Binary {
  private readonly chunks: Uint8Array[] = [];
  private length = 0;
  readonly views: GltfBufferView[] = [];
  readonly accessors: GltfAccessor[] = [];
  /** The same array used twice is stored once: masks of one face share their points, clips their time lines. */
  private readonly known = new Map<ArrayBufferView, Map<string, number>>();
  private stream: number | undefined;

  view(data: ArrayBufferView, target?: number): number {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    this.views.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, ...(target ? { target } : {}) });
    this.chunks.push(bytes);
    const rest = (4 - (bytes.length % 4)) % 4;
    if (rest) this.chunks.push(new Uint8Array(rest));
    this.length += bytes.length + rest;
    return this.views.length - 1;
  }

  /** Appends to one common view: hundreds of small key frame tracks would cost more JSON than data. */
  private append(data: ArrayBufferView): { bufferView: number; byteOffset: number } {
    if (this.stream === undefined || this.stream !== this.views.length - 1) {
      this.views.push({ buffer: 0, byteOffset: this.length, byteLength: 0 });
      this.stream = this.views.length - 1;
    }
    const view = this.views[this.stream]!;
    const byteOffset = this.length - view.byteOffset!;
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const rest = (4 - (bytes.length % 4)) % 4;
    this.chunks.push(bytes);
    if (rest) this.chunks.push(new Uint8Array(rest));
    this.length += bytes.length + rest;
    view.byteLength = byteOffset + bytes.length;
    return { bufferView: this.stream, byteOffset };
  }

  accessor(
    data: Float32Array | Uint8Array | Uint16Array | Uint32Array | Int16Array,
    type: GltfAccessor['type'],
    opts: { target?: number; normalized?: boolean; range?: boolean; stream?: boolean } = {},
  ): number {
    const kinds = this.known.get(data) ?? new Map<string, number>();
    this.known.set(data, kinds);
    const kind = `${type} ${opts.target} ${opts.normalized}`;
    const same = kinds.get(kind);
    if (same !== undefined) return same;
    kinds.set(kind, this.accessors.length);
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const componentType =
      data instanceof Float32Array
        ? FLOAT
        : data instanceof Uint32Array
          ? U32
          : data instanceof Uint16Array
            ? U16
            : data instanceof Int16Array
              ? I16
              : U8;
    const place = opts.stream ? this.append(data) : { bufferView: this.view(data, opts.target) };
    const a: GltfAccessor = { ...place, componentType, count: data.length / size, type };
    if (!Number.isInteger(a.count)) throw new Error(`Accessor of type ${type} has ${data.length} values`);
    if (opts.normalized) a.normalized = true;
    if (opts.range) {
      const min = Array<number>(size).fill(Number.POSITIVE_INFINITY);
      const max = Array<number>(size).fill(Number.NEGATIVE_INFINITY);
      for (let i = 0; i < data.length; i++) {
        const k = i % size;
        const v = data[i]!;
        if (v < min[k]!) min[k] = v;
        if (v > max[k]!) max[k] = v;
      }
      a.min = min;
      a.max = max;
    }
    this.accessors.push(a);
    return this.accessors.length - 1;
  }

  bytes(): Uint8Array {
    const out = new Uint8Array(this.length);
    let at = 0;
    for (const c of this.chunks) {
      out.set(c, at);
      at += c.length;
    }
    return out;
  }
}

/** Turns need no more than 16 bits: the error is below a hundredth of a degree, the clips are half as big. */
const shorts = (turns: Float32Array): Int16Array =>
  Int16Array.from(turns, (v) => Math.round(Math.min(1, Math.max(-1, v)) * 32767));

const ref = (index: number | undefined): GltfTextureRef | undefined => (index === undefined ? undefined : { index });

function material(m: GlbMaterial): GltfMaterial {
  const base = ref(m.baseColorTexture);
  const rough = ref(m.metallicRoughnessTexture);
  const occlusion = ref(m.occlusionTexture);
  const emissive = ref(m.emissiveTexture);
  return {
    name: m.name,
    pbrMetallicRoughness: {
      baseColorFactor: m.baseColor ?? [1, 1, 1, 1],
      metallicFactor: m.metallic ?? (rough ? 1 : 0),
      roughnessFactor: m.roughness ?? (rough ? 1 : 0.8),
      ...(base ? { baseColorTexture: base } : {}),
      ...(rough ? { metallicRoughnessTexture: rough } : {}),
    },
    ...(m.normalTexture !== undefined
      ? { normalTexture: { index: m.normalTexture, ...(m.normalScale !== undefined ? { scale: m.normalScale } : {}) } }
      : {}),
    ...(occlusion ? { occlusionTexture: occlusion } : {}),
    ...(emissive ? { emissiveTexture: emissive } : {}),
    ...(m.emissive ? { emissiveFactor: m.emissive } : {}),
    ...(m.alphaMode && m.alphaMode !== 'OPAQUE' ? { alphaMode: m.alphaMode } : {}),
    ...(m.alphaMode === 'MASK' ? { alphaCutoff: m.alphaCutoff ?? 0.5 } : {}),
    ...(m.doubleSided ? { doubleSided: true } : {}),
    ...(m.unlit ? { extensions: { KHR_materials_unlit: {} } } : {}),
  };
}

const wrapOf = ({ wrap }: GlbTexture): number => (wrap === 'repeat' ? 10497 : 33071);

/** Turns a document into the bytes of a .glb file. */
export function writeGlb(doc: GlbDocument): Uint8Array {
  const bin = new Binary();
  const wraps = [...new Set(doc.textures.map(wrapOf))];
  const optional = <T extends object>(on: boolean, value: () => T): T | Record<string, never> => (on ? value() : {});

  const primitive = (p: MeshPart) => ({
    attributes: {
      POSITION: bin.accessor(p.positions, 'VEC3', { target: VERTEX, range: true }),
      ...(p.normals ? { NORMAL: bin.accessor(p.normals, 'VEC3', { target: VERTEX }) } : {}),
      ...(p.uvs ? { TEXCOORD_0: bin.accessor(p.uvs, 'VEC2', { target: VERTEX }) } : {}),
      ...(p.colors ? { COLOR_0: bin.accessor(p.colors, 'VEC4', { target: VERTEX, normalized: true }) } : {}),
      ...(p.joints ? { JOINTS_0: bin.accessor(p.joints, 'VEC4', { target: VERTEX }) } : {}),
      ...(p.weights ? { WEIGHTS_0: bin.accessor(p.weights, 'VEC4', { target: VERTEX, normalized: true }) } : {}),
    },
    indices: bin.accessor(p.indices, 'SCALAR', { target: ELEMENT }),
    material: p.material,
    ...(p.targets?.length
      ? {
          targets: p.targets.map((t) => ({
            POSITION: bin.accessor(t.positions, 'VEC3', { target: VERTEX, range: true }),
            ...(t.normals ? { NORMAL: bin.accessor(t.normals, 'VEC3', { target: VERTEX }) } : {}),
          })),
        }
      : {}),
  });

  const json: GltfJson = {
    asset: { version: '2.0', generator: '@game/glb', ...(doc.extras ? { extras: doc.extras } : {}) },
    ...optional(
      doc.materials.some((m) => m.unlit),
      () => ({ extensionsUsed: ['KHR_materials_unlit'] }),
    ),
    scene: 0,
    scenes: [{ nodes: doc.roots }],
    nodes: doc.nodes.map((n) => ({
      name: n.name,
      ...(n.translation ? { translation: n.translation } : {}),
      ...(n.rotation ? { rotation: n.rotation } : {}),
      ...(n.scale ? { scale: n.scale } : {}),
      ...(n.children?.length ? { children: n.children } : {}),
      ...(n.mesh !== undefined ? { mesh: n.mesh } : {}),
      ...(n.skin !== undefined ? { skin: n.skin } : {}),
    })),
    ...optional(doc.meshes.length > 0, () => ({
      meshes: doc.meshes.map((m) => ({
        name: m.name,
        primitives: m.parts.map(primitive),
        ...(m.parts[0]?.targets?.length ? { extras: { targetNames: m.parts[0].targets.map((t) => t.name) } } : {}),
      })),
    })),
    ...optional(doc.skins.length > 0, () => ({
      skins: doc.skins.map((s) => ({
        name: s.name,
        joints: s.joints,
        inverseBindMatrices: bin.accessor(s.inverseBind, 'MAT4'),
      })),
    })),
    ...optional(doc.materials.length > 0, () => ({ materials: doc.materials.map(material) })),
    ...optional(doc.textures.length > 0, () => ({
      textures: doc.textures.map((t, i) => ({ name: t.name, source: i, sampler: wraps.indexOf(wrapOf(t)) })),
      images: doc.textures.map((t) => ({ name: t.name, mimeType: t.mime, bufferView: bin.view(t.data) })),
      samplers: wraps.map((wrap) => ({ magFilter: 9729, minFilter: 9987, wrapS: wrap, wrapT: wrap })),
    })),
    ...optional(doc.animations.length > 0, () => ({
      animations: doc.animations.map((a) => {
        return {
          name: a.name,
          samplers: a.channels.map((c) => ({
            input: bin.accessor(c.times, 'SCALAR', { range: true, stream: true }),
            output:
              c.path === 'rotation'
                ? bin.accessor(shorts(c.values), 'VEC4', { normalized: true, stream: true })
                : bin.accessor(c.values, c.path === 'weights' ? 'SCALAR' : 'VEC3', { stream: true }),
            // a straight line between two keys is what the standard takes for granted: not saying so saves 1 % of a creature
            ...(c.interpolation === 'STEP' ? { interpolation: c.interpolation } : {}),
          })),
          channels: a.channels.map((c, i) => ({ sampler: i, target: { node: c.node, path: c.path } })),
        };
      }),
    })),
  };
  const body = bin.bytes();
  json.accessors = bin.accessors;
  json.bufferViews = bin.views;
  json.buffers = [{ byteLength: body.length }];

  const text = encoder.encode(JSON.stringify(json));
  const jsonLength = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + jsonLength + 8 + body.length);
  const head = new DataView(out.buffer);
  head.setUint32(0, MAGIC, true);
  head.setUint32(4, 2, true);
  head.setUint32(8, out.length, true);
  head.setUint32(12, jsonLength, true);
  head.setUint32(16, CHUNK_JSON, true);
  out.set(text, 20);
  out.fill(0x20, 20 + text.length, 20 + jsonLength);
  head.setUint32(20 + jsonLength, body.length, true);
  head.setUint32(24 + jsonLength, CHUNK_BIN, true);
  out.set(body, 28 + jsonLength);
  return out;
}
