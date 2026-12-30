import { useContext, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ScreenContext } from './hooks.ts';

/**
 * Pieces of a screen that wait for a while, for example because somebody walks on. They keep everything that was done, nobody can see
 * or touch them, and useInFront() tells them that something lies over them, so their clocks stand still.
 */
export function Covered({ on, children }: { on: boolean; children: React.ReactNode }) {
  const { key, front } = useContext(ScreenContext);
  const around = useMemo(() => ({ key, front: front && !on }), [key, front, on]);
  return (
    <ScreenContext.Provider value={around}>
      <View
        style={[StyleSheet.absoluteFill, on && styles.unseen]}
        pointerEvents={on ? 'none' : 'box-none'}
        aria-hidden={on}
        collapsable={false}
      >
        {children}
      </View>
    </ScreenContext.Provider>
  );
}

// <Activity> would do it as well, but when a ribbon woke up from it in the browser, Skia tried to draw a picture that was gone already
const styles = StyleSheet.create({ unseen: { opacity: 0 } });
