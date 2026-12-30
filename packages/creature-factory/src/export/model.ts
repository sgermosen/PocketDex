import type { GlbDocument, GlbMaterial, GlbNode, GlbTexture, MeshPart } from '@game/glb';
import { type Assembly, assembleWithin, TRIANGLES } from '../assemble.ts';
import { bakeFace, EXPRESSIONS, type Expression, type FaceSheet } from '../bake/face.ts';
import { asJpeg, asPng, type EncodedImage, smallest } from '../bake/image.ts';
import { clearPart, decalPart, type FileSpace, facePart, solidPart } from '../bake/mesh.ts';
import { bakeSkin, type Skin } from '../bake/skin.ts';
import type { Vec3 } from '../geometry/math.ts';
import { DensityField } from '../geometry/occlusion.ts';
import { boundsOf } from '../geometry/patch.ts';
import type { Look } from '../look/types.ts';
import { makePalette } from '../paint/color.ts';
import { type Character, CLIP_NAMES, clipsFor } from '../rig/clips.ts';
import type { RigContext } from '../rig/motion.ts';
import { type SampledClip, sampleClip } from '../rig/sample.ts';
import { buildSkeleton, type Skeleton } from '../rig/skeleton.ts';
import { animate, type FaceNodes, faceScale, placeJoint } from './animation.ts';
import { attachPoints } from './attach.ts';
import type { ModelInfo } from './info.ts';

export interface ModelOptions {
  kind: ModelInfo['kind'];
  id: string;
  /** Height in the world in metres. */
  height: number;
  /** Feeling and signature trick of the species. */
  mood?: string;
  trick?: string;
}

/** Wanted triangles without the face, largest [width, height] of the skin, side of the face texture. */
const SIZES: Record<ModelInfo['kind'], { triangles: number; skin: [number, number]; face: number }> = {
  creature: { triangles: TRIANGLES.creatures, skin: [1024, 1024], face: 512 },
  prop: { triangles: TRIANGLES.props, skin: [1024, 512], face: 256 },
  avatar: { triangles: TRIANGLES.avatar, skin: [512, 512], face: 256 },
};

export interface BuiltModel {
  document: GlbDocument;
  info: ModelInfo;
  warnings: string[];
}

/** Finely painted skins would be half of the file, so they are pressed a little harder: [qualities, bytes]. */
const PHOTO: [number[], number] = [[0.86, 0.8, 0.74, 0.68], 88_000];
const RELIEF: [number[], number] = [[0.9, 0.84, 0.78, 0.72], 48_000];

const imageOf = (name: string, { mime, data }: EncodedImage): GlbTexture => ({ name, mime, data, wrap: 'clamp' });

/** The surfaces shared by all models: one skin for solid parts, the same pictures for glass and jelly. */
export async function skinMaterials(
  skin: Skin,
  textures: GlbTexture[],
  hasClear: boolean,
): Promise<{ solid: GlbMaterial; clear?: GlbMaterial }> {
  const add = (name: string, image: EncodedImage) => textures.push(imageOf(name, image)) - 1;
  const base = add('color', await smallest(skin.color, ...PHOTO));
  const surface = add('surface', await asPng(skin.surface));
  const relief = skin.relief ? add('relief', await asJpeg(skin.relief, ...RELIEF)) : undefined;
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

export async function buildModel(look: Look, options: ModelOptions): Promise<BuiltModel> {
  const { kind } = options;
  const size = SIZES[kind];
  const warnings: string[] = [];
  const color = makePalette(look.pal);
  const assembly = assembleWithin(look, size.triangles);
  const skeleton = buildSkeleton(assembly);
  const alive = kind === 'creature';
  // things without moving parts need neither joints nor clips
  const rigged = alive || skeleton.joints.some((j) => j.bone.move);
  const lowest = Math.min(0, assembly.base);
  const space: FileSpace = { scale: 1 / (assembly.top - lowest), lift: -lowest };
  const solid = assembly.pieces.filter((p) => p.finish.alpha === undefined);
  const clear = assembly.pieces.filter((p) => p.finish.alpha !== undefined);

  const names: Expression[] = !alive
    ? ['open']
    : options.trick === 'wink'
      ? [...EXPRESSIONS, 'wink']
      : [...EXPRESSIONS];
  const faces = bakeFace(assembly, color, size.face, names);
  const skin = bakeSkin([...solid, ...clear], color, size.skin, faces?.brushes);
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

  const jointNodes = rigged ? addJoints(document, skeleton, space) : [];
  const addMesh = (name: string, given: MeshPart, parent?: number): number => {
    const { joints, weights, ...still } = given;
    const part: MeshPart = rigged ? given : still;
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

  const clips = rigged ? sampleAll(look, assembly, skeleton, options) : {};
  document.animations = animate(clips, skeleton, jointNodes, faceNodes, space);

  const { low, high } = boundsOf(assembly.pieces.map((p) => p.patch));
  const inFile = ([x, y, z]: readonly number[]): Vec3 => [
    round(x * space.scale),
    round((y + space.lift) * space.scale),
    round(z * space.scale),
  ];
  const info: ModelInfo = {
    kind,
    id: options.id,
    height: look.height ?? (alive ? heightFor(options.height, (high[0] - low[0]) * space.scale) : options.height),
    bounds: { min: inFile(low), max: inFile(high) },
    clips: Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, round(clip.seconds)])),
    attach: Object.fromEntries(
      Object.entries(attachPoints(assembly, skeleton)).map(([name, { joint, at }]) => [
        name,
        { joint, at: inFile(at) },
      ]),
    ),
    triangles: document.meshes.reduce((n, m) => n + m.parts.reduce((k, p) => k + p.indices.length / 3, 0), 0),
    joints: jointNodes.length,
  };
  document.extras = { ...info };
  return { document, info, warnings };
}

/** Wide figures are a little lower, so that they do not fill the screen. `wide` is measured in heights. */
const heightFor = (height: number, wide: number): number =>
  Math.round(Math.max(0.35, height * Math.min(1, 1.3 / wide) ** 0.8) * 100) / 100;

/** Adding zero turns minus zero into zero: JSON does not know the difference. */
const round = (v: number): number => Math.round(v * 10000) / 10000 + 0;

function addJoints(document: GlbDocument, skeleton: Skeleton, space: FileSpace): number[] {
  const nodes = skeleton.joints.map(
    (joint) =>
      document.nodes.push({ name: joint.bone.name, translation: placeJoint(joint.offset, joint.parent < 0, space) }) -
      1,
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
  const { groups } = sheet;
  // a thing keeps its one expression, which is then just another sticker
  const fixed = jointNodes.length && groups.some((g) => g.expressions.size > 1) ? [] : groups;
  const decals = [...sheet.decals, ...fixed.flatMap((g) => g.expressions.get('open') ?? [])];
  if (decals.length) addMesh('decals', decalPart(decals, skeleton, assembly.spine, space, material));
  if (fixed.length) return [];
  return groups.flatMap(({ bone, expressions }, group) => {
    const joint = skeleton.indexOf(bone);
    const [x, y, z] = skeleton.joints[joint].bone.pivot;
    const origin = [x * space.scale, (y + space.lift) * space.scale, z * space.scale];
    let first: MeshPart | undefined;
    return [...expressions].map(([name, decals]) => {
      const part = facePart(decals, space, material, origin);
      // all masks have the same shape: they share their points and differ only in the picture
      if (first) Object.assign(part, { positions: first.positions, normals: first.normals, indices: first.indices });
      first ??= part;
      const node = addMesh(`face${group ? group + 1 : ''}-${name}`, part, jointNodes[joint]);
      document.nodes[node].scale = faceScale(name === 'open');
      return { node, name, joint };
    });
  });
}

function sampleAll(
  look: Look,
  assembly: Assembly,
  skeleton: Skeleton,
  { kind, mood = 'gloomy', trick = 'spin' }: ModelOptions,
): Record<string, SampledClip> {
  const calm = kind === 'creature' ? 1 : 0;
  const life = { breath: calm, sway: calm, hop: 0.34, speed: 1, float: 0, ...look.life };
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
  const wanted = kind === 'creature' ? CLIP_NAMES : (['idle'] as const);
  return Object.fromEntries(wanted.map((name) => [name, sampleClip(clips[name], rig)]));
}
