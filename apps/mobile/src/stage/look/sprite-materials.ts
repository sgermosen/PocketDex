/** Sprites as files and as materials for flat signs: rings, glows, soft shadows. */
import { ViroMaterials } from '@reactvision/react-viro';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { director } from '../director.ts';
import { made } from '../files/made.ts';
import { heard } from './materials.ts';
import type { Blend, SpriteName } from './sprites.ts';
import { drawSprite } from './sprites.ts';

export type { Blend } from './sprites.ts';

const SIZES: Partial<Record<SpriteName, number>> = { glow: 96, puff: 96, ring: 192, spark: 96, note: 96 };
const found: Record<Blend, Map<SpriteName, AssetSource>> = { cover: new Map(), shine: new Map() };
const draw = (name: SpriteName, blend: Blend): Promise<unknown> =>
  made(`sprite-${name}-${blend}.png`, () => drawSprite(name, blend, SIZES[name])).then((source) =>
    found[blend].set(name, source),
  );

/** For `useSprites` where nothing but particles needs them. */
export const FOR_PARTICLES: readonly Blend[] = ['cover'];
const FOR_ALL: readonly Blend[] = ['cover', 'shine'];

type Files = Partial<Record<SpriteName, AssetSource>>;
const read = (names: readonly SpriteName[], blends: readonly Blend[]): Files | null =>
  names.every((name) => blends.every((blend) => found[blend].has(name)))
    ? Object.fromEntries(names.map((name) => [name, found.cover.get(name)]))
    : null;

/**
 * Pictures for particles, or null until they are there, which takes a few milliseconds once in the life of the app. The result is a new
 * object whenever the engine knows one more material, so that everybody who asks `spriteMaterial` with it asks again.
 */
export function useSprites(names: readonly SpriteName[], blends = FOR_ALL): Files | null {
  const key = `${blends.length}:${names.join()}`;
  const [files, setFiles] = useState(() => ({ key, files: read(names, blends) }));
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the names and what they are for
  useEffect(() => {
    const now = read(names, blends);
    if (now) {
      setFiles((old) => (old.key === key && old.files ? old : { key, files: now }));
      return;
    }
    let wanted = true;
    const done = director.loading(true, key);
    Promise.all(names.flatMap((name) => blends.map((blend) => draw(name, blend))))
      .then(() => wanted && setFiles({ key, files: read(names, blends) }))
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

/**
 * Name of a material with this sprite in this colour, or null as long as the engine has not heard of it. Always `ready && spriteMaterial(...)`,
 * with `ready` from `useSprites` in the same component.
 */
export function spriteMaterial(sprite: SpriteName, color: string, blend: Blend): string | null {
  const source = found[blend].get(sprite);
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
        // or slow phones draw a dark edge around everything soft: see THROUGH in materials.ts
        colorWriteMask: ['Red', 'Green', 'Blue'],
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
