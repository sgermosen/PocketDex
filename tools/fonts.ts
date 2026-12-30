/**
 * The letters of the app once more for the iPhone: the same ones, but they ask for lower lines.
 *   npx tsx tools/fonts.ts       writes apps/mobile/assets/fonts
 *
 * An iPhone puts words into the middle of a line only when the line is at least as high as the font asks for. Baloo 2 asks for 1.6 times its size,
 * because it writes Hindi as well, and all our lines are lower. So titles and buttons stood three to five points too high there, and what was left of
 * the accent of an Á was a dot. Android and browsers put them into the middle by themselves (React Native: `RCTApplyBaselineOffsetForRange`).
 *
 * Run it when `@expo-google-fonts` has a new version, and commit the files. apps/mobile/test/ui/fonts.test.ts says when that was forgotten.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const find = createRequire(import.meta.url).resolve;
export const FOLDER = fileURLToPath(new URL('../apps/mobile/assets/fonts', import.meta.url));

/** Name in the app → file of the package. */
export const LETTERS = {
  'Baloo2-SemiBold': '@expo-google-fonts/baloo-2/600SemiBold/Baloo2_600SemiBold.ttf',
  'Baloo2-Bold': '@expo-google-fonts/baloo-2/700Bold/Baloo2_700Bold.ttf',
  'Baloo2-ExtraBold': '@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf',
  'Nunito-SemiBold': '@expo-google-fonts/nunito/600SemiBold/Nunito_600SemiBold.ttf',
  'Nunito-SemiBoldItalic': '@expo-google-fonts/nunito/600SemiBold_Italic/Nunito_600SemiBold_Italic.ttf',
  'Nunito-ExtraBold': '@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf',
} as const;
export type LetterFile = keyof typeof LETTERS;
/** The SIL Open Font License wants to stay with every copy, also with a changed one. */
const LICENCES = {
  'LICENSE-Baloo2.txt': '@expo-google-fonts/baloo-2/LICENSE_FONT',
  'LICENSE-Nunito.txt': '@expo-google-fonts/nunito/LICENSE_FONT',
};

export const original = (name: LetterFile): Buffer => readFileSync(find(LETTERS[name]));

interface Table {
  /** Where the list of tables speaks of it. */
  entry: number;
  at: number;
  length: number;
}
/** The tables that every font has and that are read here. */
type Tables = Record<'head' | 'hhea' | 'OS/2' | 'cmap' | 'loca' | 'glyf', Table>;

export function tablesOf(font: Buffer): Tables {
  const tables: Record<string, Table> = {};
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const entry = 12 + 16 * i;
    tables[font.toString('latin1', entry, entry + 4)] = {
      entry,
      at: font.readUInt32BE(entry + 8),
      length: font.readUInt32BE(entry + 12),
    };
  }
  return tables as Tables;
}

/** All numbers of four bytes together, as the format wants it. */
export function sumOf(font: Buffer, at = 0, length = font.length): number {
  let sum = 0;
  for (let i = at; i < at + length; i += 4) {
    const left = Math.min(4, at + length - i);
    sum = (sum + font.readUIntBE(i, left) * 256 ** (4 - left)) % 2 ** 32;
  }
  return sum;
}

/** The same font asking for a line of its own size. As much goes away above as below, so no letter moves on Android or in a browser. */
export function withLowLines(source: Buffer): Buffer {
  const font = Buffer.from(source);
  const { head, hhea, 'OS/2': system } = tablesOf(font);
  const size = font.readUInt16BE(head.at + 18);
  const above = font.readInt16BE(hhea.at + 4);
  const below = font.readInt16BE(hhea.at + 6);
  const spare = Math.max(0, Math.ceil((above - below - size) / 2));
  for (const place of [hhea.at + 4, system.at + 68]) {
    font.writeInt16BE(above - spare, place);
    font.writeInt16BE(below + spare, place + 2);
    font.writeInt16BE(0, place + 4);
  }
  for (const { entry, at, length } of [hhea, system]) font.writeUInt32BE(sumOf(font, at, length), entry + 4);
  font.writeUInt32BE(0, head.at + 8);
  font.writeUInt32BE((0xb1b0afba - sumOf(font) + 2 ** 32) % 2 ** 32, head.at + 8);
  return font;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(FOLDER, { recursive: true });
  for (const name of Object.keys(LETTERS) as LetterFile[])
    writeFileSync(join(FOLDER, `${name}.ttf`), withLowLines(original(name)));
  for (const [name, file] of Object.entries(LICENCES)) copyFileSync(find(file), join(FOLDER, name));
  console.log(`${Object.keys(LETTERS).length} fonts for the iPhone are in apps/mobile/assets/fonts`);
}
