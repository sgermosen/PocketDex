/** Phone version. On an iPhone the files of the app are ordinary files. Android keeps them inside of its package: see unpack.ts. */
import { Asset } from 'expo-asset';
import { Platform } from 'react-native';

async function toDisk(module: number): Promise<string> {
  const asset = Asset.fromModule(module);
  // it remembers for ever that the file was there once, but the system may have emptied the cache since
  asset.downloaded = false;
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error('The file of a model could not be copied to the disk');
  return asset.localUri;
}

export const copyOut: ((module: number) => Promise<string>) | null = Platform.OS === 'android' ? toDisk : null;
