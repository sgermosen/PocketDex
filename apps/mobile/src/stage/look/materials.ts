/** All named materials of the 3D stage and the one place that changes their uniforms. */
import { ViroMaterials } from '@reactvision/react-viro';
import { Linking } from 'react-native';
import { createHeard } from './heard.ts';
import type { ShaderPieces } from './shaders.ts';
import * as shaders from './shaders.ts';

export type Vec4 = [number, number, number, number];
export type Uniform =
  | 'stage_fog'
  | 'stage_fog_shape'
  | 'stage_mist'
  | 'stage_glow'
  | 'stage_rim'
  | 'stage_ribbon'
  | 'stage_lamp'
  | 'stage_glass'
  | 'stage_dome'
  | 'stage_sky_top'
  | 'stage_sky_low'
  | 'stage_sun'
  | 'stage_sun_color'
  | 'stage_hole';

const FIRST: Record<Uniform, Vec4> = {
  stage_fog: [0.6, 0.6, 0.6, 0],
  stage_fog_shape: [20, 60, 1, 0],
  stage_mist: [0, 0, 1, -0.2],
  stage_glow: [1, 1, 1, 0],
  stage_rim: [0.16, 0.18, 0.24, 0],
  stage_ribbon: [0, 1, 0, 0],
  stage_lamp: [0.42, 0, 0, 0],
  stage_glass: [0.85, 0.93, 1, 1],
  stage_dome: [0, 0, 0, 60],
  stage_sky_top: [0.3, 0.4, 0.8, 0],
  stage_sky_low: [1, 0.8, 0.6, 1],
  stage_sun: [0, 0.5, -0.86, 0.5],
  stage_sun_color: [1, 0.9, 0.7, 1],
  stage_hole: [0, 0, 0, 0],
};

type Definition = Record<string, unknown>;
const PBR: Definition = { lightingModel: 'PBR' };
const LAMP: ShaderPieces = { surface: shaders.lampSurface, fragment: shaders.fogFragment };
const THROUGH: Definition = {
  lightingModel: 'Constant',
  blendMode: 'Alpha',
  // While nothing blooms (and on slow phones nothing ever does) the engine lays its picture over black in the end. Every soft place would let some
  // of that through, and silver Mist turned into soot: so nothing that is soft may touch how solid the picture is
  colorWriteMask: ['Red', 'Green', 'Blue'],
  writesToDepthBuffer: false,
  diffuseColor: '#ffffff',
};
const HERO: ShaderPieces = { surface: shaders.heroSurface, fragment: shaders.heroFragment };
const MIST: ShaderPieces = { fragment: shaders.mistFragment };
const HERO_LOOK: Definition = { ...PBR, bloomThreshold: 1.5 };

/** Two heroes can be on stage at once (own friend and guest): each needs uniforms of its own. */
const TABLE = {
  world: [PBR, { surface: shaders.holeSurface, fragment: shaders.landFragment }],
  creature: [PBR, { fragment: shaders.creatureFragment }],
  prismatic: [
    { ...PBR, bloomThreshold: 1.5 },
    { surface: shaders.prismaticSurface, fragment: shaders.prismaticFragment },
  ],
  veiled: [PBR, { surface: shaders.veiledSurface, fragment: shaders.veiledFragment }],
  heroA: [HERO_LOOK, HERO],
  heroB: [HERO_LOOK, HERO],
  mistA: [THROUGH, MIST],
  mistB: [THROUGH, MIST],
  cloud: [{ ...THROUGH, cullMode: 'None' }, { fragment: shaders.cloudFragment }],
  /** Shines and blooms. */
  lamp: [{ lightingModel: 'Constant', bloomThreshold: 0.36 }, LAMP],
  /** Shows its colours as they are, whatever the light does: pictures, far windows, painted scenery. */
  flat: [{ lightingModel: 'Constant' }, LAMP],
  ribbon: [{ ...THROUGH, blendMode: 'Add', cullMode: 'None', bloomThreshold: 0.5 }, { surface: shaders.ribbonSurface }],
  glass: [THROUGH, { fragment: shaders.glassFragment }],
  dome: [{ ...THROUGH, cullMode: 'None' }, { fragment: shaders.domeFragment }],
  /** Lies over everything, however near or bright it is. */
  veil: [
    { ...THROUGH, cullMode: 'None', readsFromDepthBuffer: false, bloomThreshold: 0.001 },
    { surface: shaders.veilSurface, fragment: shaders.veilFragment },
  ],
  /** Nobody sees it, but a finger in the real room finds it: only its colour is clear, because the engine skips what is not there at all. */
  touch: [{ ...THROUGH, diffuseColor: '#ffffff00' }, {}],
  /** The floor of a real room, of which only the shadows are drawn. Black, because the engine takes the light of the room off again. */
  shade: [{ ...PBR, diffuseColor: '#000000', roughness: 1, metalness: 0, writesToDepthBuffer: false }, {}],
  /** Changes no colour, only how solid the picture is: see Seal.tsx. */
  seal: [{ ...THROUGH, colorWriteMask: ['Alpha'], readsFromDepthBuffer: false }, {}],
  sky: [
    { lightingModel: 'Constant', diffuseColor: '#ffffff', writesToDepthBuffer: false, readsFromDepthBuffer: false },
    { fragment: shaders.skyFragment },
  ],
} as const satisfies Record<string, readonly [Definition, ShaderPieces]>;

export type MaterialName = keyof typeof TABLE;
const NAMES = Object.keys(TABLE) as MaterialName[];
export const engineName = (name: MaterialName): string => `stage-${name}`;

/**
 * Must be drawn after everything that is solid: what lets something through, and what shines. The engine keeps all glow in a picture of its own,
 * and whatever it draws over a light later covers the light there, but not its glow: every window at the back of a house burned through its roof.
 * Drawn last, a window that nobody can see leaves nothing behind.
 */
export const comesLast = (name: MaterialName): boolean =>
  name === 'lamp' || ('writesToDepthBuffer' in TABLE[name][0] && name !== 'sky');

/** Any question would do that goes to the phone the same way as a new material does. This one changes nothing. */
export const heard = createHeard(() => Linking.getInitialURL());

const uses = (name: MaterialName, uniform: Uniform): boolean =>
  Object.values(TABLE[name][1]).some((piece) => (piece as shaders.ShaderPiece).uniforms.includes(` ${uniform};`));
const values = {} as Record<MaterialName, Map<Uniform, Vec4>>;
const users = {} as Record<MaterialName, number>;
let registered = false;

/** Must run before the first model is shown. The engine knows them when `heard` says so. */
export function registerMaterials(): void {
  if (registered) return;
  registered = true;
  const definitions: Record<string, Definition> = {};
  for (const name of NAMES) {
    const [look, pieces] = TABLE[name];
    const uniforms = (Object.keys(FIRST) as Uniform[]).filter((uniform) => uses(name, uniform));
    values[name] = new Map(uniforms.map((uniform) => [uniform, FIRST[uniform]]));
    users[name] = 0;
    definitions[engineName(name)] = {
      ...look,
      shaderModifiers: shaders.joinPieces(pieces),
      materialUniforms: uniforms.map((uniform) => ({ name: uniform, type: 'vec4', value: FIRST[uniform] })),
    };
  }
  ViroMaterials.createMaterials(definitions as Parameters<typeof ViroMaterials.createMaterials>[0]);
  void heard.told(Object.keys(definitions));
}

const push = (name: MaterialName, uniform: Uniform, value: Vec4): void =>
  ViroMaterials.updateShaderUniform(engineName(name), uniform, 'vec4', value);

/**
 * Something with this material is on stage. The engine may have built the material again, so all values are sent once more.
 * The result says that it is gone.
 */
export function materialInUse(name: MaterialName): () => void {
  users[name]++;
  for (const [uniform, value] of values[name]) push(name, uniform, value);
  return () => void users[name]--;
}

export function paint(name: MaterialName, uniform: Uniform, value: Vec4): void {
  const known = values[name].get(uniform);
  if (!known || known.every((v, i) => v === value[i])) return;
  values[name].set(uniform, value);
  if (users[name] > 0) push(name, uniform, value);
}
/** The same value for every material that knows the uniform: fog, time. */
export function paintAll(uniform: Uniform, value: Vec4): void {
  for (const name of NAMES) paint(name, uniform, value);
}
export const painted = (name: MaterialName, uniform: Uniform): Vec4 => values[name].get(uniform) ?? FIRST[uniform];
