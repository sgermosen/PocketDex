import { useEffect, useRef, useState } from 'react';
import { IconButton, say, useText, useTheme } from '../../ui/index.ts';

/** Reads a text aloud after a touch, and by itself for a family that wishes it. A second touch makes it quiet again. */
export function ReadAloud({ text }: { text: string }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const [speaking, setSpeaking] = useState(false);
  const stop = useRef<() => void>(undefined);
  const read = (): void => {
    const over = (): void => setSpeaking(false);
    setSpeaking(true);
    stop.current = say({ text, language, onDone: over, onStopped: over });
  };
  const latest = useRef({ read, readAloud });
  latest.current = { read, readAloud };
  // a page that wakes up again has said it already
  const said = useRef('');
  useEffect(() => {
    if (latest.current.readAloud && said.current !== text) latest.current.read();
    said.current = text;
    return () => {
      stop.current?.();
      setSpeaking(false);
    };
  }, [text]);
  return (
    <IconButton
      icon="sign-read-aloud"
      label={t('album.species.listen')}
      held={speaking}
      onPress={() => {
        if (!speaking) return read();
        stop.current?.();
        setSpeaking(false);
      }}
      testID="read-aloud"
    />
  );
}
