import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { Scroller } from '../surfaces/Scroller.tsx';
import { SoftEdges, useEdges } from '../surfaces/SoftEdges.tsx';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';

export interface ReadOnHandle {
  /** Shows the next part of the text. false = the end can be seen already. */
  readOn(): boolean;
}

/** A line that was cut at the edge is seen again as a whole. */
const PART = 0.8;
/** Points. Less than this is only the space below the last line. */
const NOTHING = 8;

/** The words in a bubble. ref = somebody turns the pages; otherwise a finger pulls them. Very large letters on a small phone need more room than it has: then the text is read in parts. */
export function ReadOn({ ref, children }: { ref?: Ref<ReadOnHandle>; children: React.ReactNode }) {
  const { calm } = useTheme();
  const { above, below, scrolls } = useEdges();
  const view = useRef<ScrollViewInstance>(null);
  const page = useRef({ top: 0, height: 0, whole: 0 });
  /** Where a touch has sent the words, until they are there. */
  const goal = useRef<number | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      readOn() {
        const { top, height, whole } = page.current;
        const moving = goal.current !== null;
        if (!moving && whole - top - height < NOTHING) return false;
        const next = goal.current ?? Math.min(top + height * PART, whole - height);
        // on a slow phone the finger is back before the words have arrived, and nobody has seen yet what comes: now they are there at once
        const atOnce = calm || moving;
        view.current?.scrollTo({ y: next, animated: !atOnce });
        page.current.top = next;
        goal.current = atOnce ? null : next;
        return true;
      },
    }),
    [calm],
  );
  return (
    <View style={styles.window}>
      <Scroller
        ref={view}
        style={styles.words}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
        {...scrolls}
        onLayout={(event) => {
          page.current.height = event.nativeEvent.layout.height;
          scrolls.onLayout(event);
        }}
        onContentSizeChange={(width, height) => {
          page.current.whole = height;
          scrolls.onContentSizeChange(width, height);
        }}
        onScroll={(event) => {
          const { y } = event.nativeEvent.contentOffset;
          page.current.top = y;
          if (goal.current !== null && Math.abs(goal.current - y) < NOTHING) goal.current = null;
          scrolls.onScroll(event);
        }}
      >
        {children}
      </Scroller>
      <SoftEdges above={above} below={below} paper={colours.paperLight} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { flexShrink: 1 },
  words: { flexGrow: 0 },
});
