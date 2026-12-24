import type { GlbDocument, GlbMaterial, GlbNode, GlbTexture, MeshPart } from '@game/glb';
import { type Assembly, assembleWithin, type Piece } from '../assemble.ts';
import { bakeFace, EXPRESSIONS, type Expression, type FaceSheet } from '../bake/face.ts';
import { asJpeg, asPng, type EncodedImage, smallest } from '../bake/image.ts';
import { clearPart, decalPart, type FileSpace, facePart, solidPart } from '../bake/mesh.ts';
import { bakeSkin, type Skin } from '../bake/skin.ts';
import type { Vec3 } from '../geometry/math.ts';
import { DensityField } from '../geometry/occlusion.ts';
import { boundsOf } from '../geometry/patch.ts';
import { raycast, socket } from '../geometry/surface.ts';
import type { Look } from '../look/types.ts';
import { makePalette } from '../paint/color.ts';
import { type Character, CLIP_NAMES, clipsFor } from '../rig/clips.ts';
import type { RigContext } from '../rig/motion.ts';
import { type SampledClip, sampleClip } from '../rig/sample.ts';
import { buildSkeleton, type Skeleton } from '../rig/skeleton.ts';
import { animate, type FaceNodes, faceScale, placeJoint } from './animation.ts';

export interface CreatureOptions {
  id: string;
  mood: string;
  trick: string;
  /** Height in the world in metres. */
  height: number;
  /** Wanted number of triangles. */
  triangles?: number;
  /** Largest side of the skin texture. */
  texture?: number;
}

export interface AttachPoint {
  joint: string;
  at: Vec3;
}

/** Stored in asset.extras of the file and in the index of all assets. */
export interface ModelInfo {
  kind: 'creature' | 'prop' | 'avatar';
  id: string;
  height: number;
  /** In the units of the file: the model is one unit high. */
  bounds: { min: Vec3; max: Vec3 };
  clips: Record<string, number>;
  attach: Record<string, AttachPoint>;
  triangles: number;
  joints: number;
}

export interface BuiltModel {
  document: GlbDocument;
  info: ModelInfo;
  warnings: string[];
}

const NORMAL_QUALITY = 0.9;
const PHOTO_QUALITY = 0.86;

const imageOf = (name: string, { mime, data }: EncodedImage): GlbTexture => ({ name, mime, data, wrap: 'clamp' });

/** The surfaces shared by all models: one skin for solid parts, the same pictures for glass and jelly. */
export async function skinMaterials(
  skin: Skin,
  textures: GlbTexture[],
  hasClear: boolean,
): Promise<{ solid: GlbMaterial; clear?: GlbMaterial }> {
  const add = (name: string, image: EncodedImage) => textures.push(imageOf(name, image)) - 1;
  const base = add('color', await smallest(skin.color, PHOTO_QUALITY));
  const surface = add('surface', await asPng(skin.surface));
  const relief = skin.relief ? add('relief', await asJpeg(skin.relief, NORMAL_QUALITY)) : undefined;
  const glow = skin.glow ? add('glow', await asPng(skin.glow)) : undefined;
  const shared: Omit<GlbMaterial, 'name'> = {
    baseColorTexture: base,
    metallicRoughnessTexture: surface,
    metallic: 1,
    roughness: 1,
    ...(glow === undefined ? {} : { emissiveTexture: glow, emissive: [1, 1, 1] }),
  };
  return {
    solid: { name: 'toy', ...shared, ...(relief === undefined ? {} : { normalTexture: relief, normalScale: 1 }) },
    ...(hasClear ? { clear: { name: 'clear', ...shared, alphaMode: 'BLEND' } } : {}),
  };
}

export async function buildCreature(look: Look, options: CreatureOptions): Promise<BuiltModel> {
  const warnings: string[] = [];
  const color = makePalette(look.pal);
  const assembly = assembleWithin(look, options.triangles ?? 7000);
  const skeleton = buildSkeleton(assembly);
  const lowest = Math.min(0, assembly.base);
  const space: FileSpace = { scale: 1 / (assembly.top - lowest), lift: -lowest };
  const solid = assembly.pieces.filter((p) => p.finish.alpha === undefined);
  const clear = assembly.pieces.filter((p) => p.finish.alpha !== undefined);

  const names: Expression[] = options.trick === 'wink' ? [...EXPRESSIONS, 'wink'] : [...EXPRESSIONS];
  const faces = bakeFace(assembly, color, 512, names);
  const skin = bakeSkin([...solid, ...clear], color, options.texture ?? 1024, faces?.brushes);
  if (skin.scale < 0.7) warnings.push(`too many painted parts: patterns are ${Math.round(skin.scale * 100)} % sharp`);

  const textures: GlbTexture[] = [];
  const materials: GlbMaterial[] = [];
  const made = await skinMaterials(skin, textures, clear.length > 0);
  const document: GlbDocument = {
    nodes: [],
    roots: [],
    meshes: [],
    skins: [],
    materials,
    textures,
    animations: [],
  };

  const jointNodes = addJoints(document, skeleton, space);
  const addMesh = (name: string, part: MeshPart, parent?: number): number => {
    document.meshes.push({ name, parts: [part] });
    const node: GlbNode = { name, mesh: document.meshes.length - 1 };
    if (part.joints) node.skin = 0;
    const index = document.nodes.push(node) - 1;
    if (parent === undefined) document.roots.push(index);
    else {
      const above = document.nodes[parent];
      above.children = [...(above.children ?? []), index];
    }
    return index;
  };

  const ground = !look.life?.float;
  const field = new DensityField(
    (solid.length ? solid : clear).map((p) => p.patch),
    { ground },
  );
  if (solid.length) {
    materials.push(made.solid);
    const part = solidPart(solid, skin, skeleton, assembly.spine, color, field, space, materials.length - 1);
    addMesh('toy', part);
  }
  if (clear.length && made.clear) {
    materials.push(made.clear);
    addMesh('clear', clearPart(clear, skin, skeleton, assembly.spine, space, materials.length - 1));
  }
  const faceNodes = faces ? await addFaces(document, faces, assembly, skeleton, jointNodes, space, addMesh) : [];

  const clips = sampleAll(look, assembly, skeleton, options);
  document.animations = animate(clips, skeleton, jointNodes, faceNodes, space);

  const { low, high } = boundsOf(assembly.pieces.map((p) => p.patch));
  const inFile = ([x, y, z]: readonly number[]): Vec3 => [
    round(x * space.scale),
    round((y + space.lift) * space.scale),
    round(z * space.scale),
  ];
  const info: ModelInfo = {
    kind: 'creature',
    id: options.id,
    height: options.height,
    bounds: { min: inFile(low), max: inFile(high) },
    clips: Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, round(clip.seconds)])),
    attach: Object.fromEntries(
      Object.entries(attachPoints(assembly, skeleton)).map(([name, { joint, at }]) => [name, { joint, at: inFile(at) }]),
    ),
    triangles: document.meshes.reduce((n, m) => n + m.parts.reduce((k, p) => k + p.indices.length / 3, 0), 0),
    joints: skeleton.joints.length,
  };
  document.extras = { ...info };
  if (skeleton.merged.length) warnings.push(`too many moving parts, these stand still: ${skeleton.merged.join(', ')}`);
  return { document, info, warnings };
}

const round = (v: number): number => Math.round(v * 10000) / 10000;

function addJoints(document: GlbDocument, skeleton: Skeleton, space: FileSpace): number[] {
  const nodes = skeleton.joints.map(
    (joint) =>
      document.nodes.push({ name: joint.bone.name, translation: placeJoint(joint.offset, joint.parent < 0, space) }) - 1,
  );
  const inverseBind = new Float32Array(nodes.length * 16);
  skeleton.joints.forEach((joint, i) => {
    if (joint.parent < 0) document.roots.push(nodes[i]);
    else {
      const above = document.nodes[nodes[joint.parent]];
      above.children = [...(above.children ?? []), nodes[i]];
    }
    const [x, y, z] = joint.bone.pivot;
    inverseBind.set(
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x * space.scale, -(y + space.lift) * space.scale, -z * space.scale, 1],
      i * 16,
    );
  });
  document.skins.push({ name: 'rig', joints: nodes, inverseBind });
  return nodes;
}

async function addFaces(
  document: GlbDocument,
  sheet: FaceSheet,
  assembly: Assembly,
  skeleton: Skeleton,
  jointNodes: readonly number[],
  space: FileSpace,
  addMesh: (name: string, part: MeshPart, parent?: number) => number,
): Promise<FaceNodes[]> {
  const texture = document.textures.push(imageOf('face', await asPng(sheet.texture))) - 1;
  const material =
    document.materials.push({
      name: 'face',
      baseColorTexture: texture,
      metallic: 0,
      roughness: 0.32,
      alphaMode: 'BLEND',
    }) - 1;
  if (sheet.decals.length) addMesh('decals', decalPart(sheet.decals, skeleton, assembly.spine, space, material));
  if (!sheet.faces || !sheet.host) return [];
  const joint = skeleton.indexOf(sheet.host.bone ?? 'head');
  const [x, y, z] = skeleton.joints[joint].bone.pivot;
  const origin = [x * space.scale, (y + space.lift) * space.scale, z * space.scale];
  let first: MeshPart | undefined;
  return [...sheet.faces].map(([name, decals]) => {
    const part = facePart(decals, space, material, origin);
    // all masks have the same shape: they share their points and differ only in the picture
    if (first) Object.assign(part, { positions: first.positions, normals: first.normals, indices: first.indices });
    first ??= part;
    const node = addMesh(`face-${name}`, part, jointNodes[joint]);
    document.nodes[node].scale = faceScale(name === 'open');
    return { node, name };
  });
}

function sampleAll(
  look: Look,
  assembly: Assembly,
  skeleton: Skeleton,
  { mood, trick }: CreatureOptions,
): Record<string, SampledClip> {
  const life = { breath: 1, sway: 1, hop: 0.34, speed: 1, float: 0, ...look.life };
  const rig: RigContext = {
    skeleton,
    middle: (assembly.top + Math.max(0, assembly.base)) / 2,
    life,
    pose: look.pose ?? {},
  };
  const has = (kind: string) => skeleton.joints.some((j) => j.bone.kind === kind);
  const character: Character = {
    mood,
    trick,
    hop: life.hop,
    breath: life.breath,
    sway: life.sway,
    float: life.float,
    hasArms: has('arm'),
    hasFeet: has('foot'),
  };
  const clips = clipsFor(character);
  return Object.fromEntries(CLIP_NAMES.map((name) => [name, sampleClip(clips[name], rig)]));
}

/** Where the app puts hats, things to hold and backpacks. */
function attachPoints(assembly: Assembly, skeleton: Skeleton): Record<string, AttachPoint> {
  const body = assembly.byId.get('body') ?? assembly.pieces.slice(0, 1);
  const patches = body.map((p) => p.patch);
  const all = assembly.pieces.filter((p) => p.finish.alpha === undefined).map((p) => p.patch);
  const { centre } = boundsOf(patches);
  const above = raycast(all, [centre[0], 9, centre[2]], [0, -1, 0]);
  const back = socket(patches, { az: 180, el: 8 }).point;
  return {
    head: { joint: 'head', at: above?.point ?? [centre[0], assembly.top, centre[2]] },
    hand: handOf(assembly.pieces, skeleton) ?? { joint: 'body', at: socket(patches, { az: 60, el: -5 }).point },
    back: { joint: 'body', at: back },
  };
}

function handOf(pieces: readonly Piece[], skeleton: Skeleton): AttachPoint | undefined {
  const arm = skeleton.joints.find((j) => j.bone.kind === 'arm' && !j.bone.mirrored)?.bone;
  if (!arm) return undefined;
  let far = 0;
  let at: Vec3 = arm.pivot;
  for (const { bone, patch } of pieces) {
    if (bone !== arm.name) continue;
    const p = patch.positions;
    for (let k = 0; k < p.length; k += 3) {
      const d = Math.hypot(p[k] - arm.pivot[0], p[k + 1] - arm.pivot[1], p[k + 2] - arm.pivot[2]);
      if (d > far) {
        far = d;
        at = [p[k], p[k + 1], p[k + 2]];
      }
    }
  }
  return { joint: arm.name, at };
}

