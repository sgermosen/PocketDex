import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { registerRootComponent } from 'expo';

/** Test harness: Skia's WebAssembly must be loaded before the first module that imports Skia. */
export async function start(): Promise<void> {
  await LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
  const { App } = await import('./App.tsx');
  registerRootComponent(App);
}
