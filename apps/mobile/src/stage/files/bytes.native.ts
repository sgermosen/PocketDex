/** Phone version: files that are part of the app are unpacked once, everything else is a file already. */
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import type { AssetSource } from '../../contracts/services.ts';

export async function readBytes(source: AssetSource): Promise<Uint8Array> {
  let uri: string | null;
  if (typeof source === 'number') {
    const asset = Asset.fromModule(source);
    if (!asset.localUri) await asset.downloadAsync();
    uri = asset.localUri;
  } else {
    uri = source.uri;
  }
  if (!uri) throw new Error('The file is not on this phone');
  return new Uint8Array(await new File(uri).arrayBuffer());
}
