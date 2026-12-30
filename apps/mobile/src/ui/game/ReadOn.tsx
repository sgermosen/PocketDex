import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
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
  useImperativeHandle(
    ref,
    () => ({
      readOn() {
        const { top, height, whole } = page.current;
        if (whole - top - height < NOTHING) return false;
        page.current.top = Math.min(top + height * PART, whole - height);
        view.current?.scrollTo({ y: page.current.top, animated: !calm });
        return true;
      },
    }),
    [calm],
  );
  return (
    <View style={styles.window}>
      <ScrollView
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
          page.current.top = event.nativeEvent.contentOffset.y;
          scrolls.onScroll(event);
        }}
      >
        {children}
      </ScrollView>
      <SoftEdges above={above} below={below} paper={colours.paperLight} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { flexShrink: 1 },
  words: { flexGrow: 0 },
});
