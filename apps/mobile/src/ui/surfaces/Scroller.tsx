import type { ComponentRef, Ref } from 'react';
import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent, ScrollViewProps } from 'react-native';
import { ScrollView } from 'react-native';
import type { Size } from './use-size.ts';
import { sizeOf, useAsking } from './use-size.ts';

type List = ComponentRef<typeof ScrollView>;
export interface ScrollerProps extends ScrollViewProps {
  ref?: Ref<List>;
}

/**
 * A ScrollView that says how high its window and what lies in it are, also when the phone has lost the report (use-size.ts). Take it wherever
 * somebody listens to `onLayout` or `onContentSizeChange`: for soft edges, for the place in a list, for the next part of a text.
 */
export function Scroller({ ref, onLayout, onContentSizeChange, ...rest }: ScrollerProps) {
  const own = useRef<List | null>(null);
  const told = useRef<{ room: Size; inner: Size }>({ room: NOTHING, inner: NOTHING });
  const ask = (): void => {
    const [room, inner] = [sizeOf(own.current), sizeOf(own.current?.getInnerViewRef?.())];
    const before = told.current;
    const [other, longer] = [isNew(room, before.room), isNew(inner, before.inner)];
    told.current = { room: other ? room : before.room, inner: longer ? inner : before.inner };
    if (other) onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, ...room } } } as LayoutChangeEvent);
    if (longer) onContentSizeChange?.(inner.width, inner.height);
  };
  useAsking(ask);
  const hold = useCallback(
    (list: List | null) => {
      own.current = list;
      if (typeof ref === 'function') ref(list);
      else if (ref) ref.current = list;
    },
    [ref],
  );
  return <ScrollView {...rest} ref={hold} onLayout={ask} onContentSizeChange={ask} />;
}
/** For lists: `renderScrollComponent={scroller}`. */
export const scroller = (props: ScrollViewProps): React.JSX.Element => <Scroller {...props} />;

const NOTHING: Size = { width: 0, height: 0 };
/** A list that sleeps has no size, and keeps its last one. */
const isNew = (now: Size, before: Size): boolean =>
  (now.width > 0 || now.height > 0) && (now.width !== before.width || now.height !== before.height);
