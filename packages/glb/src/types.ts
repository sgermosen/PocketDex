/** A small, engine-independent model of a glTF 2.0 file. Everything is plain typed arrays. */

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];
export type Rgba = [number, number, number, number];

export interface MorphTarget {
  name: string;
  /** Offsets from the base shape, 3 per vertex. */
  positions: Float32Array;
  normals?: Float32Array;
}

export interface MeshPart {
  /** 3 per vertex, metres, +y up, the front looks to +z. */
  positions: Float32Array;
  normals?: Float32Array;
  /** 2 per vertex, v grows downwards as in glTF. */
  uvs?: Float32Array;
  /** 4 per vertex, linear RGBA 0-255. Multiplies the base colour. */
  colors?: Uint8Array;
  /** 4 joint indices per vertex, into the joints of the skin. */
  joints?: Uint8Array;
  /** 4 weights per vertex, 0-255, sum 255. */
  weights?: Uint8Array;
  indices: Uint16Array | Uint32Array;
  /** Index into GlbDocument.materials. */
  material: number;
  targets?: MorphTarget[];
}

export interface GlbMesh {
  name: string;
  parts: MeshPart[];
}

export interface GlbNode {
  name: string;
  translation?: Vec3;
  rotation?: Quat;
  scale?: Vec3;
  children?: number[];
  mesh?: number;
  skin?: number;
}

export interface GlbSkin {
  name: string;
  /** Node indices. */
  joints: number[];
  /** 16 numbers per joint, column-major. */
  inverseBind: Float32Array;
}

export interface GlbTexture {
  name: string;
  mime: 'image/png' | 'image/jpeg';
  data: Uint8Array;
  wrap?: 'repeat' | 'clamp';
}

export interface GlbMaterial {
  /** Also the slot name for recolouring, for example "skin" or "hair". */
  name: string;
  /** Linear RGBA factor. */
  baseColor?: Rgba;
  baseColorTexture?: number;
  metallic?: number;
  roughness?: number;
  /** G = roughness, B = metallic. */
  metallicRoughnessTexture?: number;
  normalTexture?: number;
  normalScale?: number;
  occlusionTexture?: number;
  emissive?: Vec3;
  emissiveTexture?: number;
  alphaMode?: 'OPAQUE' | 'MASK' | 'BLEND';
  alphaCutoff?: number;
  doubleSided?: boolean;
  /** KHR_materials_unlit. */
  unlit?: boolean;
}

export interface GlbChannel {
  node: number;
  path: 'translation' | 'rotation' | 'scale' | 'weights';
  times: Float32Array;
  values: Float32Array;
  interpolation?: 'LINEAR' | 'STEP';
}

export interface GlbAnimation {
  name: string;
  channels: GlbChannel[];
}

export interface GlbDocument {
  nodes: GlbNode[];
  /** Top-level nodes of the scene. */
  roots: number[];
  meshes: GlbMesh[];
  skins: GlbSkin[];
  materials: GlbMaterial[];
  textures: GlbTexture[];
  animations: GlbAnimation[];
  /** Free JSON stored in asset.extras. */
  extras?: Record<string, unknown>;
}

export const emptyDocument = (): GlbDocument => ({
  nodes: [],
  roots: [],
  meshes: [],
  skins: [],
  materials: [],
  textures: [],
  animations: [],
});
