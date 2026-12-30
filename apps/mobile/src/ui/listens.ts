import { useReader } from './reader.ts';
import { useTheme } from './theme/theme.tsx';

/** Somebody listens, to our voice or to the one of the phone. What goes on by itself gives both of them the time to finish their sentence. */
export function useListens(): boolean {
  const { readAloud } = useTheme();
  return useReader() || readAloud;
}
