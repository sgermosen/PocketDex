/** Sprites as files and as materials for flat signs: rings, glows, soft shadows. */
import { ViroMaterials } from '@reactvision/react-viro';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { director } from '../director.ts';
import { made } from '../files/made.ts';
import { heard } from './materials.ts';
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

/**
 * null until the pictures are there, which takes a few milliseconds once in the life of the app. The result is a new object whenever the
 * engine knows one more material, so that everybody who asks `spriteMaterial` with it asks again.
 */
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
  const known = useSyncExternalStore(heard.onChange, heard.count, heard.count);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `known` is the reason for a new object
  return useMemo(() => (files.key === key && files.files ? { ...files.files } : null), [files, key, known]);
}

const created = new Set<string>();
/** shine = adds its light to what is behind it, cover = lies on top like paint. */
export type Blend = 'shine' | 'cover';

/**
 * Name of a material with this sprite in this colour, or null as long as the engine has not heard of it. Always `ready && spriteMaterial(...)`,
 * with `ready` from `useSprites` in the same component.
 */
export function spriteMaterial(sprite: SpriteName, color: string, blend: Blend): string | null {
  const source = found.get(sprite);
  if (!source) return null;
  const name = `stage-${blend}-${sprite}-${color.replace('#', '')}`;
  if (!created.has(name)) {
    created.add(name);
    const done = director.loading(true, name);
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
    void heard.told([name]).then(done);
  }
  return heard.knows(name) ? name : null;
}
