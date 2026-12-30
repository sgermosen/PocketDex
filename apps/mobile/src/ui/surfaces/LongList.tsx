import type { Ref } from 'react';
import type { FlatListProps, StyleProp, ViewStyle } from 'react-native';
import { FlatList, StyleSheet, View } from 'react-native';
import { SPACE } from '../theme/tokens.ts';
import { useAroundList } from './room.ts';
import type { Scrolls } from './SoftEdges.tsx';
import { SoftEdges, useEdges } from './SoftEdges.tsx';

export interface LongListProps<Item> extends Omit<FlatListProps<Item>, keyof Scrolls | 'style'> {
  style?: StyleProp<ViewStyle>;
  ref?: Ref<FlatList<Item>>;
}

/**
 * Hundreds of rows on a page with scroll={false}: only those near the eye are made. The list fills the rest of the page and
 * runs out at its edges, also under the tab bar, so that nothing looks cut off.
 */
export function LongList<Item>({ style, contentContainerStyle, ...list }: LongListProps<Item>) {
  const { below, paper, footer } = useAroundList();
  const edges = useEdges();
  return (
    <View style={[styles.window, { marginBottom: -below }, style]}>
      <FlatList
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        {...list}
        {...edges.scrolls}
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
