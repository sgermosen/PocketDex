import { PixelRatio } from 'react-native';
import { steadySize } from './fitting.ts';

const known = new Map<string, number>();

/** For a text of one line that shrinks to fit: the size to ask for, so that Android draws it as large as we mean it. */
export function steady(size: number): number {
  const density = PixelRatio.get();
  const key = `${size} ${density}`;
  let found = known.get(key);
  if (found === undefined) {
    found = steadySize(size, density);
    known.set(key, found);
  }
  return found;
}
