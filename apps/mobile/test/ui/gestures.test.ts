/**
 * Nothing needs a gesture: whoever has one hand, a trembling one or a screen reader gets the same with a button (docs/UX_BLUEPRINT.md 1.8).
 * Every file that listens to a gesture is named here with its other way. A new one does not pass before somebody has written that down,
 * and the words between the quotes have to stand in the file named beside them.
 */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const SOURCE = resolve(import.meta.dirname, '../../src');
interface OtherWay {
  how: string;
  /** Where it is, and a piece of the code that must be there. */
  file: string;
  has: string | RegExp;
}
const WAYS: Record<string, OtherWay> = {
  'ui/controls/Slider.tsx': {
    how: 'a touch on the line sets it',
    file: 'ui/controls/Slider.tsx',
    has: 'useTapGesture',
  },
  'ui/shell/Toasts.tsx': { how: 'a touch sends the note away', file: 'ui/shell/Toasts.tsx', has: 'onPress' },
  'ui/surfaces/Sheet.tsx': {
    how: 'the big button beside the title, and the veil behind the sheet',
    file: 'ui/surfaces/ScreenHeader.tsx',
    has: 'onBack',
  },
  'ui/game/ThumbPad.tsx': {
    how: 'with big buttons a thumb stays down by itself',
    file: 'ui/game/ThumbPad.tsx',
    has: 'toggles',
  },
  'stage/Fingers.tsx': {
    how: 'turning the picture is only for looking: what can be done there has a button',
    file: 'features/globe/GlobeScreen.tsx',
    has: 'testID="go-there"',
  },
  'stage/flat/FlatGlobe.tsx': {
    how: 'whoever stands on the flat globe can be touched there, and the card below names the next one with a button',
    file: 'features/globe/GlobeScreen.tsx',
    has: 'testID="go-there"',
  },
  'features/creature/Treats.tsx': {
    how: 'a touch gives the treat, too',
    file: 'features/creature/Treats.tsx',
    has: 'onPress',
  },
  'features/friends/Parcel.tsx': {
    how: 'a touch pushes the parcel',
    file: 'features/friends/Parcel.tsx',
    has: /doubleTap\(push\)|onAccessibilityAction=\{push\}/,
  },
  'features/photo/Window.tsx': {
    how: 'a sticker is laid on by a touch; a button makes it larger and takes it off',
    file: 'features/photo/Window.tsx',
    has: 'testID="sticker-off"',
  },
  'features/album/use-turning.ts': {
    how: 'the arrows below the page',
    file: 'features/album/AlbumScreen.tsx',
    has: 'testID="page-next"',
  },
  'features/match/ClosingRing.tsx': {
    how: 'with big buttons or a screen reader there is no ring: one touch cheers',
    file: 'features/match/use-ease.ts',
    has: 'return bigButtons || listens',
  },
  'features/place-globe/use-moving.ts': {
    how: 'arrows on the map',
    file: 'features/place-globe/MapView.tsx',
    has: 'onPress={() => go(direction)}',
  },
  'fx/MistVeil.tsx': {
    how: 'nothing in the game asks anybody to wipe, only the workshop shows it',
    file: 'meet/Painted.tsx',
    has: '<MistVeil amount={friend ? 0 : mist * VEIL} />',
  },
  'meet/HoldButton.tsx': {
    how: 'holding draws the ribbon, and one touch of a screen reader does it to the end',
    file: 'meet/HeldRibbon.tsx',
    has: 'onActivate',
  },
  'meet/use-fingers.ts': {
    how: 'with big buttons a ribbon is not drawn: somebody holds a button and it draws itself',
    file: 'meet/RibbonBoard.tsx',
    has: 'bigButtons ? HeldRibbon : DrawnRibbon',
  },
  'games/parts/finger.ts': {
    how: 'with big buttons every game has large things to touch',
    file: 'games/Play.tsx',
    has: 'bigButtons || little',
  },
};

it('has a way without a gesture for every gesture', () => {
  const found = globSync('**/*.{ts,tsx}', { cwd: SOURCE })
    .filter((file) => !file.startsWith('features/gallery/'))
    .filter((file) => /\buse\w+Gesture\(/.test(readFileSync(resolve(SOURCE, file), 'utf8')))
    .sort();
  expect(found, 'write its other way into this list').toEqual(Object.keys(WAYS).sort());
});

it('answers to the double tap of both readers: Android tells it in another way than an iPhone, and doubleTap() knows both', () => {
  const halves = globSync('**/*.{ts,tsx}', { cwd: SOURCE })
    .filter((file) => file !== 'ui/double-tap.ts')
    .filter((file) => /onAccessibilityTap|name: 'activate'/.test(readFileSync(resolve(SOURCE, file), 'utf8')));
  expect(halves, 'one of the two readers can do nothing there').toEqual([]);
});

it('answers at all where a box says that it is a button or a switch: only a Pressable does that by itself', () => {
  const deaf = globSync('**/*.tsx', { cwd: SOURCE }).filter((file) => {
    // the ring is not there when a reader is on, see WAYS
    if (file === 'features/match/ClosingRing.tsx') return false;
    const code = readFileSync(resolve(SOURCE, file), 'utf8');
    const boxes = [...code.matchAll(/accessibilityRole="(?:button|switch)"/g)].filter(({ index }) =>
      /^(?:Animated\.)?View$/.test([...code.slice(0, index).matchAll(/<([A-Z][\w.]*)\s/g)].at(-1)?.[1] ?? ''),
    );
    return boxes.length > (code.match(/\{\.\.\.doubleTap\(/g)?.length ?? 0);
  });
  expect(deaf, 'give it {...doubleTap(act)}').toEqual([]);
});

for (const [file, { how, file: where, has }] of Object.entries(WAYS))
  it(`${file}: ${how}`, () => expect(readFileSync(resolve(SOURCE, where), 'utf8')).toMatch(has));
