/** Sprites as files and as materials for flat signs: rings, glows, soft shadows. */
import { ViroMaterials } from '@reactvision/react-viro';
import { useEffect, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { director } from '../director.ts';
import { made } from '../files/made.ts';
import type { SpriteName } from './sprites.ts';
import { drawSprite } from './sprites.ts';

const found = new Map<SpriteName, AssetSource>();
const SIZES: Partial<Record<SpriteName, number>> = { glow: 96, puff: 96, ring: 192, spark: 96, note: 96 };

export const spriteFile = (name: SpriteName): Promise<AssetSource> =>
  made(`sprite-${name}.png`, () => drawSprite(name, SIZES[name] ?? 64)).then((source) => {
    found.set(name, source);
    return source;
  });

type Files = Partial<Record<SpriteName, AssetSource>>;
const read = (names: readonly SpriteName[]): Files | null =>
  names.every((name) => found.has(name)) ? Object.fromEntries(names.map((name) => [name, found.get(name)])) : null;

/** null until the pictures are there, which takes a few milliseconds once in the life of the app. */
export function useSprites(names: readonly SpriteName[]): Files | null {
  const key = names.join();
  const [files, setFiles] = useState(() => ({ key, files: read(names) }));
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the list of names
  useEffect(() => {
    const now = read(names);
    if (now) {
      setFiles((old) => (old.key === key && old.files ? old : { key, files: now }));
      return;
    }
    let wanted = true;
    const done = director.loading(true, key);
    Promise.all(names.map(spriteFile))
      .then(() => wanted && setFiles({ key, files: read(names) }))
      .catch((error: unknown) => console.warn('The stage could not draw a sprite', error))
      .finally(done);
    return () => {
      wanted = false;
      done();
    };
  }, [key]);
  return files.key === key ? files.files : null;
}

const created = new Set<string>();
/** shine = adds its light to what is behind it, cover = lies on top like paint. */
export type Blend = 'shine' | 'cover';

/** Name of a material with this sprite in this colour. The picture must have been loaded with useSprites. */
export function spriteMaterial(sprite: SpriteName, color: string, blend: Blend): string | null {
  const source = found.get(sprite);
  if (!source) return null;
  const name = `stage-${blend}-${sprite}-${color.replace('#', '')}`;
  if (!created.has(name)) {
    created.add(name);
    ViroMaterials.createMaterials({
      [name]: {
        lightingModel: 'Constant',
        diffuseTexture: source as { uri: string },
        diffuseColor: color,
        blendMode: blend === 'shine' ? 'Add' : 'Alpha',
        writesToDepthBuffer: false,
        cullMode: 'None',
        wrapS: 'Clamp',
        wrapT: 'Clamp',
      },
    } as Parameters<typeof ViroMaterials.createMaterials>[0]);
  }
  return name;
}
