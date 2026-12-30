import { useEffect } from 'react';
import { useTheme } from '../theme/theme.tsx';
import { say } from '../voice.ts';

/** Whoever cannot read hears what a page asks as soon as it is there. null = nothing to say. */
export function useSaid(text: string | null): void {
  const { readAloud, language } = useTheme();
  useEffect(() => {
    if (readAloud && text) return say({ text, language });
  }, [readAloud, language, text]);
}
