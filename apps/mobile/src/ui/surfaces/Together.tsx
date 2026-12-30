import type { ComponentRef } from 'react';
import { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Typing } from '../keyboard.ts';
import { TypingProvider, useTyping } from '../keyboard.ts';
import { SPACE } from '../theme/tokens.ts';

type Box = ComponentRef<typeof View>;

/**
 * A field, and what somebody may look for while they type in it: the way to a new password, for example. The page keeps all of it above the
 * keyboard, and not only the field. Where there is no room for everything, the beginning is seen.
 */
export function Together({ children }: { children: React.ReactNode }) {
  const around = useTyping();
  const all = useRef<Box>(null);
  const typing = useMemo((): Typing => {
    // when a field goes away, this view has gone before it
    let box: Box | null = null;
    return {
      here() {
        box = all.current;
        if (box) around?.here(box);
      },
      over() {
        if (box) around?.over(box);
      },
    };
  }, [around]);
  return (
    <View ref={all} style={styles.all}>
      <TypingProvider value={typing}>{children}</TypingProvider>
    </View>
  );
}

const styles = StyleSheet.create({ all: { gap: SPACE.small } });
