/** Files that are made on the phone: furniture, sprites, light, map pieces. Each is built once and then stays on the disk. */
import { useEffect, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { director } from '../director.ts';

const files = new Map<string, Promise<AssetSource>>();

/** The name says everything about the content: another content needs another name, because the engine remembers files. */
export function made(name: string, build: () => Uint8Array | Promise<Uint8Array>): Promise<AssetSource> {
  let file = files.get(name);
  if (!file) {
    file = Promise.resolve()
      .then(build)
      .then((bytes) => services.assets.temporary(name, bytes));
    files.set(name, file);
    // a full disk or a cleared cache must not spoil the name for ever
    file.catch(() => files.delete(name));
  }
  return file;
}
export const forgetMade = (name: string): void => void files.delete(name);

/** null until the file is there. The scene change waits for it. */
export function useMade(name: string | null, build: () => Uint8Array | Promise<Uint8Array>): AssetSource | null {
  const [found, setFound] = useState<{ name: string; source: AssetSource } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the name stands for the content, `build` is new in every render
  useEffect(() => {
    if (!name) return;
    let wanted = true;
    const done = director.loading(true, name);
    made(name, build)
      .then((source) => wanted && setFound({ name, source }))
      .catch((error: unknown) => console.warn(`The stage could not make ${name}`, error))
      .finally(done);
    return () => {
      wanted = false;
      done();
    };
  }, [name]);
  return found && found.name === name ? found.source : null;
}
