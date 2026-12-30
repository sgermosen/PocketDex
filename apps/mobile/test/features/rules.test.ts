/**
 * What every feature has to keep, read from its source. Many people build screens at the same time, and all of these look
 * fine on the screen that does them: what they break is the way back, the tab bar, another language or the tests of others.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const FEATURES = resolve(import.meta.dirname, '../../src/features');
/** The gallery shows the parts themselves, so it may touch all of them. */
const WORKSHOP = 'gallery';

const TRAY =
  'nav.tray(Component, params) or a screen that is a sheet: a <Sheet> of your own lies below the tab bar, and "back" closes the whole screen';
const ROOM_TO_TYPE = '<TextField> alone: <Page>, sheets and ask() make room for the keyboard by themselves';
const INSTEAD: Record<string, Record<string, string>> = {
  'react-native': {
    Text: '<Words>, which has the letters of the game and grows with the wish of the family',
    TextInput: '<TextField>, which stays above the keyboard',
    Modal: 'nav.tray(Component, params), or ask() for a question',
    Alert: 'ask() or tell()',
    Dimensions: 'useWindowDimensions(), which notices when the window changes',
    Linking: 'openOutside(url), which asks a grown-up first',
    Keyboard: ROOM_TO_TYPE,
    KeyboardAvoidingView: ROOM_TO_TYPE,
  },
  ui: { Sheet: TRAY, RoomProvider: TRAY },
};

interface Import {
  from: string;
  /** '*' for the whole module. Without the types: they show nothing and ask nobody. */
  names: string[];
}
function importsOf(source: string): Import[] {
  const sentence = /\b(?:import|export)\b([^'";]*?)\bfrom\s*'([^']+)'|\bimport\s*\(?\s*'([^']+)'/g;
  return [...source.matchAll(sentence)].map(([, what = '*', from, alone]) => ({
    from: (from ?? alone)!,
    names: (/^\s*type\s/.test(what) ? '' : what)
      .split(/[{},]/)
      .map((name) => name.trim().split(/\s+as\s+/)[0]!)
      .filter((name) => name && !/^type\s/.test(name)),
  }));
}
const withoutComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/** `file` as seen from the folder of the features: "bag/BagScreen.tsx". */
function faultsOf(file: string, source: string): string[] {
  const code = withoutComments(source);
  const own = file.split('/')[0];
  const faults: string[] = [];
  const say = (what: string, instead: string) => faults.push(`${file}: not ${what}. Take ${instead}`);
  for (const { from, names } of importsOf(code)) {
    const place = from.startsWith('.') ? resolve('/app/features', dirname(file), from).split('/') : null;
    if (place?.[2] === 'features' && place[3] !== own)
      say(
        `"${from}", which is another feature`,
        'nav.push() to its screen, or move what both need into a folder beside features',
      );
    if (from.startsWith('@game/content'))
      say(`"${from}"`, 'useGame((g) => g.content): it has the language of the player');
    const forbidden = from === 'react-native' ? INSTEAD['react-native']! : place?.[2] === 'ui' ? INSTEAD.ui! : {};
    for (const [name, instead] of Object.entries(forbidden))
      if (names.includes(name) || names.some((one) => one === '*')) say(`${name} from "${from}"`, instead);
  }
  if (/\.openLink\b/.test(code)) say('services.device.openLink', INSTEAD['react-native']!.Linking!);
  if (/\bDate\.now\(|\bnew Date\(\)/.test(code))
    say('the time of the phone', 'services.clock.now(): quiet hours and tests have a clock of their own');
  return faults;
}

const sources = readdirSync(FEATURES, { recursive: true, encoding: 'utf8' })
  .map((file) => file.split(sep).join('/'))
  .filter((file) => /\.tsx?$/.test(file) && file.includes('/') && !file.startsWith(`${WORKSHOP}/`));

describe('the rules of a feature', () => {
  it('are kept by every feature', () => {
    expect(sources.length).toBeGreaterThan(20);
    expect(sources.flatMap((file) => faultsOf(file, readFileSync(join(FEATURES, file), 'utf8')))).toEqual([]);
  });

  it.each([
    ['another feature', `import { friends } from '../outing/friends.ts';`, 'nav.push()'],
    ['only a type of another feature', `import type { Friend } from '../outing/friends.ts';`, 'nav.push()'],
    [
      'another feature that is loaded later',
      `const { Campfire } = await import('../outing/Campfire.tsx');`,
      'nav.push()',
    ],
    ['another feature that is handed on', `export { friends } from '../../features/outing/friends.ts';`, 'nav.push()'],
    ['the content without its language', `import { content } from '@game/content';`, 'g.content'],
    ['a sheet of its own', `import {\n  Button,\n  Sheet,\n} from '../../ui/index.ts';`, 'nav.tray('],
    ['a sheet by its file', `import { Sheet as Tray } from '../../ui/surfaces/Sheet.tsx';`, 'nav.tray('],
    ['another room', `import { RoomProvider } from '../../ui/index.ts';`, 'nav.tray('],
    ['plain letters', `import { StyleSheet, Text, View } from 'react-native';`, '<Words>'],
    ['a plain field', `import { TextInput } from 'react-native';`, '<TextField>'],
    ['a way around the keyboard', `import { KeyboardAvoidingView } from 'react-native';`, '<TextField>'],
    ['the keyboard itself', `import { Keyboard, View } from 'react-native';`, '<TextField>'],
    ['a window of the phone', `import { Alert } from 'react-native';`, 'ask()'],
    [
      'a size that never changes',
      `import { Dimensions, type ViewStyle } from 'react-native';`,
      'useWindowDimensions()',
    ],
    ['a way into the internet', `import { Linking } from 'react-native';`, 'openOutside('],
    ['a way into the internet by a service', `void services.device.openLink(url);`, 'openOutside('],
    ['the clock of the phone', `const now = Date.now();`, 'services.clock'],
  ])('refuse %s, and say what to take instead', (_, source, instead) => {
    const faults = faultsOf('bag/BagScreen.tsx', source);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toContain('bag/BagScreen.tsx');
    expect(faults[0]).toContain(instead);
  });

  it('refuse everything that they forbid in a module when somebody takes all of it', () => {
    expect(faultsOf('bag/BagScreen.tsx', `import * as Native from 'react-native';`)).toHaveLength(
      Object.keys(INSTEAD['react-native']!).length,
    );
  });

  it('let through what is meant to be used', () => {
    const fine = `
      // the sheet of the bag. Never Date.now()
      import type { ItemId } from '@game/core';
      import { StyleSheet, type TextStyle, useWindowDimensions, View } from 'react-native';
      import { type Keyboard, Platform } from 'react-native';
      import type { Text } from 'react-native';
      import type { SheetProps } from '../../ui/index.ts';
      import { Button, Page, Words } from '../../ui/index.ts';
      import { nav } from '../../nav/index.ts';
      import { pockets } from './pockets.ts';
      import { shelf } from './shelf/shelf.ts';
      const day = new Date(at);
    `;
    expect(faultsOf('bag/BagScreen.tsx', fine)).toEqual([]);
  });
});
