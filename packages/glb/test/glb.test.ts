import { describe, expect, it } from 'vitest';
import type { GlbDocument } from '../src/index.ts';
import { dress, emptyDocument, hexToLinear, readGlb, recolour, splitGlb, writeGlb } from '../src/index.ts';

/** One skinned triangle with everything that the game uses. */
function sample(name = 'body', joint = 'hips'): GlbDocument {
  const doc = emptyDocument();
  doc.materials.push({ name: 'skin', baseColor: [1, 0.5, 0.25, 1], roughness: 0.4, metallic: 0, baseColorTexture: 0 });
  doc.textures.push({ name: 'paint', mime: 'image/png', data: new Uint8Array([1, 2, 3, 4, 5]), wrap: 'clamp' });
  doc.meshes.push({
    name,
    parts: [
      {
        positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]),
        normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
        uvs: new Float32Array([0, 0, 1, 0, 0, 1]),
        colors: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]),
        joints: new Uint8Array(12),
        weights: new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]),
        indices: new Uint16Array([0, 1, 2]),
        material: 0,
        targets: [{ name: 'smile', positions: new Float32Array(9).fill(0.25) }],
      },
    ],
  });
  doc.nodes.push({ name: joint, translation: [0, 1, 0] }, { name: `${name}-mesh`, mesh: 0, skin: 0 });
  doc.roots.push(0, 1);
  doc.skins.push({
    name: 'rig',
    joints: [0],
    inverseBind: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, 0, 1]),
  });
  doc.animations.push({
    name: 'idle',
    channels: [
      {
        node: 0,
        path: 'rotation',
        times: new Float32Array([0, 1]),
        values: new Float32Array([0, 0, 0, 1, 0, 1, 0, 0]),
      },
    ],
  });
  doc.extras = { height: 2 };
  return doc;
}

describe('glb', () => {
  it('reads back exactly what it wrote', () => {
    const doc = sample();
    const again = readGlb(writeGlb(doc));
    expect(again.meshes[0]!.parts[0]).toEqual(doc.meshes[0]!.parts[0]);
    expect(again.skins).toEqual(doc.skins);
    expect(again.textures).toEqual(doc.textures);
    expect(again.animations[0]!.channels[0]!.values).toEqual(doc.animations[0]!.channels[0]!.values);
    expect(again.extras).toEqual({ height: 2 });
    expect(readGlb(writeGlb(again))).toEqual(again);
  });

  it('writes a valid container: length, padding and position bounds', () => {
    const bytes = writeGlb(sample());
    expect(new DataView(bytes.buffer).getUint32(8, true)).toBe(bytes.length);
    expect(bytes.length % 4).toBe(0);
    const { json, bin } = splitGlb(bytes);
    expect(json.buffers![0]!.byteLength).toBe(bin.length);
    for (const v of json.bufferViews!) expect(v.byteOffset! % 4).toBe(0);
    expect(json.accessors![0]!.max).toEqual([1, 2, 0]);
  });

  it('names the way between two keys only when it is a jump: the standard takes a straight line for granted', () => {
    const doc = sample();
    const [channel] = doc.animations[0]!.channels;
    const written = (interpolation?: 'LINEAR' | 'STEP') => {
      doc.animations[0]!.channels = [{ ...channel!, interpolation }];
      const bytes = writeGlb(doc);
      const { samplers } = splitGlb(bytes).json.animations![0]!;
      return [samplers[0]!.interpolation, readGlb(bytes).animations[0]!.channels[0]!.interpolation];
    };
    expect(written()).toEqual([undefined, 'LINEAR']);
    expect(written('LINEAR')).toEqual([undefined, 'LINEAR']);
    expect(written('STEP')).toEqual(['STEP', 'STEP']);
  });

  it('stores an array that is used twice only once and writes only the samplers that are used', () => {
    const doc = sample();
    const part = doc.meshes[0]!.parts[0]!;
    doc.meshes.push({ name: 'mask', parts: [{ ...part, uvs: new Float32Array([0, 0, 0.5, 0, 0, 0.5]) }] });
    const { json } = splitGlb(writeGlb(doc));
    const [first, second] = json.meshes!.map((m) => m.primitives[0]!);
    expect(second!.attributes.POSITION).toBe(first!.attributes.POSITION);
    expect(second!.indices).toBe(first!.indices);
    expect(second!.attributes.TEXCOORD_0).not.toBe(first!.attributes.TEXCOORD_0);
    expect(json.samplers).toHaveLength(1);
    doc.textures.push({ name: 'tiles', mime: 'image/png', data: new Uint8Array([9]), wrap: 'repeat' });
    expect(readGlb(writeGlb(doc)).textures.map((t) => t.wrap)).toEqual(['clamp', 'repeat']);
  });

  it('keeps turns precise although they take only half the space', () => {
    const doc = sample();
    const turn = [0.1, -0.2, 0.3, Math.sqrt(1 - 0.14)];
    doc.animations[0]!.channels[0]!.values.set(turn);
    const { json } = splitGlb(writeGlb(doc));
    expect(json.accessors![json.animations![0]!.samplers[0]!.output]).toMatchObject({
      componentType: 5122,
      normalized: true,
    });
    const again = readGlb(writeGlb(doc)).animations[0]!.channels[0]!.values;
    turn.forEach((v, i) => {
      expect(again[i]).toBeCloseTo(v, 4);
    });
  });

  it('recolours by material name', () => {
    const red = recolour(sample(), { skin: '#ff0000', hair: '#00ff00' });
    expect(red.materials[0]!.baseColor).toEqual([1, 0, 0, 1]);
    expect(hexToLinear('#808080')[0]).toBeCloseTo(0.2159, 3);
  });

  it('dresses a body with parts that keep their own bind matrices', () => {
    const hat = sample('hat');
    hat.skins[0]!.inverseBind[13] = -3;
    const all = dress(sample(), [hat]);
    expect(all.meshes).toHaveLength(2);
    expect(all.meshes[1]!.parts[0]!.material).toBe(1);
    expect(all.materials[1]!.baseColorTexture).toBe(1);
    expect(all.skins[1]!.joints).toEqual([0]);
    expect(all.skins[1]!.inverseBind[13]).toBe(-3);
    expect(readGlb(writeGlb(all)).nodes).toHaveLength(3);
    expect(() => dress(sample(), [sample('scarf', 'neck')])).toThrow(/neck/);
  });
});
