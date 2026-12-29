import type { Ref } from 'react';
import type { FlatListProps } from 'react-native';
import { FlatList, StyleSheet } from 'react-native';
import { SPACE } from '../theme/tokens.ts';
import { useBelow } from './room.ts';

export type LongListProps<Item> = FlatListProps<Item> & { ref?: Ref<FlatList<Item>> };

/**
 * Hundreds of rows on a page with scroll={false}: only those near the eye are made. The list fills the rest of the page and
 * runs out at its edges, also under the tab bar, so that nothing looks cut off.
 */
export function LongList<Item>({ style, contentContainerStyle, ...list }: LongListProps<Item>) {
  const below = useBelow();
  return (
    <FlatList
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      {...list}
      style={[styles.list, { marginBottom: -below }, style]}
      contentContainerStyle={[styles.content, { paddingBottom: below + SPACE.small }, contentContainerStyle]}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, marginHorizontal: -SPACE.normal },
  content: { gap: SPACE.small, paddingHorizontal: SPACE.normal, paddingTop: SPACE.tiny },
});
