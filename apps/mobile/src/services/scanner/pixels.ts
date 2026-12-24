import { AlphaType, ColorType, FilterMode, MipmapMode, Skia } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';
import type { Pixels } from './read-code.ts';

/** Enough for a code that fills a quarter of the middle, and small enough to be searched between two pictures. */
const SIDE = 512;

/** The square in the middle of a picture that the camera has just written, made smaller. The file is deleted at once. */
export async function pixelsOf(uri: string): Promise<Pixels | null> {
  const file = new File(uri);
  try {
    const encoded = Skia.Data.fromBytes(await file.bytes());
    const image = Skia.Image.MakeImageFromEncoded(encoded);
    encoded.dispose();
    if (!image) return null;
    // in memory, not on the graphics chip: the pixels are read back anyway
    const surface = Skia.Surface.Make(SIDE, SIDE);
    if (!surface) return null;
    const side = Math.min(image.width(), image.height());
    const middle = Skia.XYWHRect((image.width() - side) / 2, (image.height() - side) / 2, side, side);
    surface
      .getCanvas()
      .drawImageRectOptions(image, middle, Skia.XYWHRect(0, 0, SIDE, SIDE), FilterMode.Linear, MipmapMode.Linear);
    const small = surface.makeImageSnapshot();
    const data = small.readPixels(0, 0, {
      width: SIDE,
      height: SIDE,
      colorType: ColorType.RGBA_8888,
      alphaType: AlphaType.Unpremul,
    });
    small.dispose();
    surface.dispose();
    image.dispose();
    return data instanceof Uint8Array ? { data, width: SIDE, height: SIDE } : null;
  } finally {
    if (file.exists) file.delete();
  }
}
