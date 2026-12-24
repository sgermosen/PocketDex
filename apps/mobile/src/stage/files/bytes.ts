/** Harness version: the browser loads the file. */
import { Asset } from 'expo-asset';
import type { AssetSource } from '../../contracts/services.ts';

export async function readBytes(source: AssetSource): Promise<Uint8Array> {
  const answer = await fetch(typeof source === 'number' ? Asset.fromModule(source).uri : source.uri);
  if (!answer.ok) throw new Error(`The file could not be read (${answer.status})`);
  return new Uint8Array(await answer.arrayBuffer());
}
