import { useReader, useTheme } from '../../ui/index.ts';

/** true = no gesture is needed: whoever has big buttons or listens to a screen reader shakes with a button. */
export function useSteady(): boolean {
  const { bigButtons } = useTheme();
  const listens = useReader();
  return bigButtons || listens;
}
