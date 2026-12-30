/** The letters in which the names of the streets are painted: those of the app, because Skia looks for no others by itself. */
import type { SkTypeface } from '@shopify/react-native-skia';
import { Skia } from '@shopify/react-native-skia';
import type { AssetSource } from '../../contracts/services.ts';
import { readBytes } from '../../stage/files/bytes';
import { FONTS } from '../../ui/theme/type.ts';

export interface Letters {
  face: SkTypeface;
  /** How wide a letter is when the letters are one point high. null = we have no picture of it. */
  advance(letter: string): number | null;
}

/** null = they cannot be read. A map without names is still a map. */
export async function readLetters(): Promise<Letters | null> {
  try {
    const data = Skia.Data.fromBytes(await readBytes(FONTS['Nunito-ExtraBold'] as AssetSource));
    const face = Skia.Typeface.MakeFreeTypeFaceFromData(data);
    if (!face) return null;
    // measured large, because small letters are rounded to whole points
    const font = Skia.Font(face, 100);
    const known = new Map<string, number | null>();
    return {
      face,
      advance(letter) {
        const width = known.get(letter);
        if (width !== undefined) return width;
        const [glyph] = font.getGlyphIDs(letter);
        // the empty box that stands for every letter that is missing has the number 0
        const measured = glyph ? font.getGlyphWidths([glyph])[0]! / 100 : null;
        known.set(letter, measured);
        return measured;
      },
    };
  } catch {
    return null;
  }
}
