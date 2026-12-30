import type { Ref } from 'react';
import { useImperativeHandle, useRef } from 'react';
import type { FlatListProps, StyleProp, ViewStyle } from 'react-native';
import { FlatList, StyleSheet, View } from 'react-native';
import { SPACE } from '../theme/tokens.ts';
import { useAroundList } from './room.ts';
import type { Scrolls } from './SoftEdges.tsx';
import { SoftEdges, useEdges } from './SoftEdges.tsx';
import { useSamePlace } from './use-same-place.ts';

export interface LongListProps<Item> extends Omit<FlatListProps<Item>, keyof Scrolls | 'style'> {
  style?: StyleProp<ViewStyle>;
  ref?: Ref<FlatList<Item>>;
}

/**
 * Hundreds of rows on a page with scroll={false}: only those near the eye are made. The list fills the rest of the page and
 * runs out at its edges, also under the tab bar, so that nothing looks cut off.
 */
export function LongList<Item>({ style, contentContainerStyle, ref, ...list }: LongListProps<Item>) {
  const { below, paper, footer } = useAroundList();
  const { scrolls, ...edges } = useEdges();
  const own = useRef<FlatList<Item>>(null);
  useImperativeHandle(ref, () => own.current!);
  const same = useSamePlace((offset) => own.current?.scrollToOffset({ offset, animated: false }));
  return (
    <View style={[styles.window, { marginBottom: -below }, style]}>
      <FlatList
        // another number of columns needs a new list, and it finds its place by `same`
        key={list.numColumns}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        {...list}
        ref={own}
        scrollEventThrottle={scrolls.scrollEventThrottle}
        onScroll={(event) => {
          scrolls.onScroll(event);
          same.onScroll(event);
        }}
        onLayout={(event) => {
          scrolls.onLayout(event);
          same.onLayout(event);
        }}
        onContentSizeChange={(width, height) => {
          scrolls.onContentSizeChange(width, height);
          same.onContentSizeChange(width, height);
        }}
        contentContainerStyle={[styles.content, { paddingBottom: below + SPACE.small }, contentContainerStyle]}
      />
      {paper ? <SoftEdges above={edges.above} below={footer && edges.below} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  window: { flexGrow: 1, flexShrink: 1, marginHorizontal: -SPACE.normal },
  content: { gap: SPACE.small, paddingHorizontal: SPACE.normal, paddingTop: SPACE.tiny },
});
