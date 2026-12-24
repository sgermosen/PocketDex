/** The parts of the glTF 2.0 JSON that we write and read. */
export interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  normalized?: boolean;
  count: number;
  type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT4';
  min?: number[];
  max?: number[];
}
export interface GltfBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  target?: number;
}
export interface GltfPrimitive {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  targets?: Array<Record<string, number>>;
}
export interface GltfTextureRef {
  index: number;
  scale?: number;
}
export interface GltfMaterial {
  name?: string;
  pbrMetallicRoughness?: {
    baseColorFactor?: number[];
    baseColorTexture?: GltfTextureRef;
    metallicFactor?: number;
    roughnessFactor?: number;
    metallicRoughnessTexture?: GltfTextureRef;
  };
  normalTexture?: GltfTextureRef;
  occlusionTexture?: GltfTextureRef;
  emissiveTexture?: GltfTextureRef;
  emissiveFactor?: number[];
  alphaMode?: 'OPAQUE' | 'MASK' | 'BLEND';
  alphaCutoff?: number;
  doubleSided?: boolean;
  extensions?: Record<string, unknown>;
}
export interface GltfJson {
  asset: { version: string; generator?: string; extras?: Record<string, unknown> };
  extensionsUsed?: string[];
  scene?: number;
  scenes?: Array<{ nodes: number[] }>;
  nodes?: Array<{
    name?: string;
    translation?: number[];
    rotation?: number[];
    scale?: number[];
    children?: number[];
    mesh?: number;
    skin?: number;
  }>;
  meshes?: Array<{ name?: string; primitives: GltfPrimitive[]; extras?: { targetNames?: string[] } }>;
  skins?: Array<{ name?: string; joints: number[]; inverseBindMatrices?: number; skeleton?: number }>;
  materials?: GltfMaterial[];
  textures?: Array<{ source?: number; sampler?: number; name?: string }>;
  images?: Array<{ name?: string; mimeType?: string; bufferView?: number }>;
  samplers?: Array<{ magFilter?: number; minFilter?: number; wrapS?: number; wrapT?: number }>;
  animations?: Array<{
    name?: string;
    samplers: Array<{ input: number; output: number; interpolation?: 'LINEAR' | 'STEP' | 'CUBICSPLINE' }>;
    channels: Array<{ sampler: number; target: { node?: number; path: string } }>;
  }>;
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  buffers?: Array<{ byteLength: number }>;
}

export const MAGIC = 0x46546c67;
export const CHUNK_JSON = 0x4e4f534a;
export const CHUNK_BIN = 0x004e4942;

export const FLOAT = 5126;
export const U8 = 5121;
export const U16 = 5123;
export const U32 = 5125;
export const I8 = 5120;
export const I16 = 5122;
