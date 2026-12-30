import { useWindowDimensions } from 'react-native';
import { useCrowded } from '../../ui/index.ts';

const LOW = 620;

/** Large letters on a low screen: there is room for one sentence and one button. */
export function useTight(): boolean {
  const crowded = useCrowded();
  return useWindowDimensions().height < LOW && crowded;
}
