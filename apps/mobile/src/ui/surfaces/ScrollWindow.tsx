import type { StyleProp, ViewStyle } from 'react-native';
import { Platform, View } from 'react-native';
import { TypingProvider, useFieldInView } from '../keyboard.ts';
import { Scroller } from './Scroller.tsx';
import { SoftEdges, useEdges } from './SoftEdges.tsx';
import { both, useSamePlace } from './use-same-place.ts';

export interface ScrollWindowProps {
  /** `flex: 1`, or `flexShrink: 1` where the height follows what lies in it. */
  style: StyleProp<ViewStyle>;
  contentStyle: StyleProp<ViewStyle>;
  /** Which edges may be soft. Only on paper. */
  soft?: { above: boolean; below: boolean };
  /** Points at the top that belong to the clock and the camera of the phone. */
  clock?: number;
  /** Points at the top that something else lies over: clock and HUD. */
  hidden?: number;
  children: React.ReactNode;
}

/** What scrolls on a page and in a question: soft where something is hidden, and the field somebody types in stays in view. */
export function ScrollWindow({ style, contentStyle, soft, clock = 0, hidden = clock, children }: ScrollWindowProps) {
  const { above, below, scrolls } = useEdges();
  const { typing, frame, list, keep, isTyping, crowded } = useFieldInView(hidden);
  const all = both(
    scrolls,
    useSamePlace((y) => list.current?.scrollTo({ y, animated: false }), isTyping),
  );
  return (
    <View ref={frame} style={style}>
      <Scroller
        ref={list}
        style={style}
        contentContainerStyle={contentStyle}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // the number keys of iOS have no key that puts them away. A browser would call our own way to the field a drag
        keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
        {...all}
        onLayout={(event) => {
          all.onLayout(event);
          keep();
        }}
        onContentSizeChange={(width, height) => {
          all.onContentSizeChange(width, height);
          keep();
        }}
      >
        <TypingProvider value={typing}>{children}</TypingProvider>
      </Scroller>
      {soft && !crowded ? <SoftEdges above={above && soft.above} below={below && soft.below} clock={clock} /> : null}
    </View>
  );
}
