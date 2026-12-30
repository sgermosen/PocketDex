/** Long texts run out softly at the edge of their window: a line that is cut in half looks like a mistake, and nobody would pull. */
import { useCallback, useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { alpha } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { SPACE } from '../theme/tokens.ts';

/** Less than this is only the air around the last line. */
const MORE = 6;

export interface Scrolls {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
  scrollEventThrottle: number;
}
/** `scrolls` belongs to the ScrollView or the list. above and below say if something is hidden there. */
export function useEdges(): { above: boolean; below: boolean; scrolls: Scrolls } {
  const [edges, setEdges] = useState({ above: false, below: false });
  const now = useRef({ at: 0, room: 0, length: 0 });
  const tell = useCallback((change: Partial<{ at: number; room: number; length: number }>): void => {
    const { at, room, length } = Object.assign(now.current, change);
    const [above, below] = [at > MORE, room > 0 && length - room - at > MORE];
    setEdges((old) => (old.above === above && old.below === below ? old : { above, below }));
  }, []);
  const scrolls = useMemo(
    (): Scrolls => ({
      onScroll: ({ nativeEvent }) => tell({ at: nativeEvent.contentOffset.y }),
      onLayout: ({ nativeEvent }) => tell({ room: nativeEvent.layout.height }),
      onContentSizeChange: (_, height) => tell({ length: height }),
      scrollEventThrottle: 32,
    }),
    [tell],
  );
  return { ...edges, scrolls };
}

interface SoftEdgesProps {
  above?: boolean;
  below?: boolean;
  /** Distance from the sides, so that a seam stays whole. */
  inset?: number;
  /** Points at the top that belong to the clock and the camera of the phone: paper only. */
  clock?: number;
  /** Colour of the paper, if it is not that of pages and cards. */
  paper?: string;
}
/** Lies over the window: a view of its own around the ScrollView, and nothing else in it. Only on paper. */
export function SoftEdges({
  above = false,
  below = false,
  inset = 0,
  clock = 0,
  paper = colours.paper,
}: SoftEdgesProps) {
  const sides = { left: inset, right: inset };
  const height = SOFT + clock;
  const clear = alpha(paper, 0);
  const upwards = `linear-gradient(to top, ${clear}, ${paper} ${Math.round((SOFT / height) * 100)}%, ${paper})`;
  const downwards = `linear-gradient(to bottom, ${clear}, ${paper})`;
  return (
    <>
      {above ? <View style={[styles.edge, styles.above, sides, { height, backgroundImage: upwards }]} /> : null}
      {below ? <View style={[styles.edge, styles.below, sides, { backgroundImage: downwards }]} /> : null}
    </>
  );
}

const SOFT = SPACE.large;
const styles = StyleSheet.create({
  edge: { position: 'absolute', height: SOFT, pointerEvents: 'none' },
  above: { top: 0 },
  below: { bottom: 0 },
});
