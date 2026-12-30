import { useEffect, useRef } from 'react';
import { useDevice } from '../../state/index.ts';
import { readerIsOn, say, useTheme } from '../../ui/index.ts';

/** Says a line instead of the one before, and is quiet as soon as the page goes. */
export function useVoice(): (text: string, who?: string, language?: string) => void {
  const theme = useTheme();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  return (text, who, language = theme.language) => {
    stop.current = say({ text, language, ...(who ? { who } : {}) });
  };
}

/** The same for whoever has everything read out, but not while the reader of the phone speaks. Asked at the moment of the touch: it may be the touch that has switched it on. */
export function useAnswer(): ReturnType<typeof useVoice> {
  const tell = useVoice();
  return (...line) => {
    if (useDevice.getState().settings.readAloud && !readerIsOn()) tell(...line);
  };
}
