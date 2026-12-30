/** Sprites as files and as materials for flat signs: rings, glows, soft shadows. */
import { ViroMaterials } from '@reactvision/react-viro';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { director } from '../director.ts';
import { made } from '../files/made.ts';
import { heard } from './materials.ts';
import { mixHex } from './moods.ts';
import type { Blend, SpriteName } from './sprites.ts';
import { drawSprite } from './sprites.ts';

export type { Blend } from './sprites.ts';

const WHITE = '#ffffff';
const SIZES: Partial<Record<SpriteName, number>> = { glow: 96, puff: 96, ring: 192, spark: 96, note: 96 };

/** Pictures that are on the disk of this phone, by their names. */
const found = new Map<string, AssetSource>();
const nameOf = (sprite: SpriteName, blend: Blend, color = WHITE): string => `${sprite}-${blend}-${color.slice(1)}`;
function picture(sprite: SpriteName, blend: Blend, color = WHITE): Promise<AssetSource> {
  const name = nameOf(sprite, blend, color);
  return made(`sprite-${name}.png`, () => drawSprite(sprite, blend, color, SIZES[sprite])).then((source) => {
    found.set(name, source);
    return source;
  });
}

type Files = Partial<Record<SpriteName, AssetSource>>;
const both = (names: readonly SpriteName[]): Array<[SpriteName, Blend]> =>
  names.flatMap((name): Array<[SpriteName, Blend]> => [
    [name, 'shine'],
    [name, 'cover'],
  ]);
const read = (names: readonly SpriteName[]): Files | null =>
  both(names).every((one) => found.has(nameOf(...one)))
    ? Object.fromEntries(names.map((name) => [name, found.get(nameOf(name, 'cover'))]))
    : null;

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
    Promise.all(both(names).map((one) => picture(...one)))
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

/** Two colours that nobody could tell apart are one, all others are one picture each. */
export function tones([a, b]: readonly [string, string]): string[] {
  const [p, q] = [a, b].map((hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))) as [number[], number[]];
  return Math.hypot(...p.map((v, i) => v - q[i]!)) < 60 ? [mixHex(a, b, 0.5)] : [a, b];
}

/**
 * Pictures for particles in their final colours, one for each tone, or null until they are there. They come with their colour because the
 * engine cannot be asked to give them one: see `drawSprite`.
 */
export function useSpecks(sprite: SpriteName, colors: readonly [string, string], blend: Blend): AssetSource[] | null {
  const key = [sprite, blend, ...colors].join();
  const readAll = (): AssetSource[] | null => {
    const files = tones(colors).map((color) => found.get(nameOf(sprite, blend, color)));
    return files.every((file) => file !== undefined) ? files : null;
  };
  const [known, setKnown] = useState(() => ({ key, files: readAll() }));
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the sprite and its colours
  useEffect(() => {
    const now = readAll();
    if (now) {
      setKnown((old) => (old.key === key && old.files ? old : { key, files: now }));
      return;
    }
    let wanted = true;
    const done = director.loading(true, key);
    Promise.all(tones(colors).map((color) => picture(sprite, blend, color)))
      .then((files) => wanted && setKnown({ key, files }))
      .catch((error: unknown) => console.warn('The stage could not draw a sprite', error))
      .finally(done);
    return () => {
      wanted = false;
      done();
    };
  }, [key]);
  return known.key === key ? known.files : null;
}

const created = new Set<string>();

/**
 * Name of a material with this sprite in this colour, or null as long as the engine has not heard of it. Always `ready && spriteMaterial(...)`,
 * with `ready` from `useSprites` in the same component.
 */
export function spriteMaterial(sprite: SpriteName, color: string, blend: Blend): string | null {
  const source = found.get(nameOf(sprite, blend));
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
