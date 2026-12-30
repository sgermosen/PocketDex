import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { registerRootComponent } from 'expo';
import { type Canvases, forgetPictures } from './fx/forget-pictures.ts';
import { takeAlong } from './fx/take-along.ts';

/** Test harness: Skia's WebAssembly must be loaded before the first module that imports Skia. */
export async function start(): Promise<void> {
  await LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  // `require` keeps everything in one bundle. A second one makes development exports look for Metro and reload for ever.
  const { Root } = require('./Root.tsx') as typeof import('./Root.tsx');
  forgetPictures((globalThis as unknown as { SkiaViewApi: Canvases }).SkiaViewApi);
  takeAlong(document.body);
  registerRootComponent(Root);
}
