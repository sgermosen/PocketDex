import type { ViewProps } from 'react-native';
import { View } from 'react-native';
import type { How } from './live.ts';
import { useLive } from './live.ts';

export interface LiveProps extends Omit<ViewProps, 'accessibilityLiveRegion' | 'aria-live' | 'collapsable'> {
  /** What is said when it changes. null = nothing there at the moment. */
  says: string | null;
  /** Default: polite. assertive = only the newest counts, for example a number that somebody makes larger. */
  how?: How;
  /** The words are there already, but it is not their turn: they are said when it is. */
  silent?: boolean;
}

/**
 * Around everything that changes by itself and is more than one text; for a single text <Words accessibilityLiveRegion="polite"> is enough.
 * It has to be there before the news is: outside of whatever has a `key` or comes and goes.
 */
export function Live({ says, how, silent = false, ...rest }: LiveProps) {
  const region = useLive(silent ? null : says, how);
  // without `collapsable` Android takes a box away that only has a layout, or lays its children beside it, and the region is empty
  return <View {...rest} collapsable={false} accessibilityLiveRegion={silent ? 'none' : region} />;
}
