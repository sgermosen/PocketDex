import type { ComponentRef, Ref } from 'react';
import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent, ScrollViewProps } from 'react-native';
import { ScrollView } from 'react-native';
import type { Size } from './use-size.ts';
import { sizeOf, useAskForSizes } from './use-size.ts';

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
  useAskForSizes(() => {
    const [room, inner] = [sizeOf(own.current), sizeOf(own.current?.getInnerViewRef?.())];
    if (isNew(room, told.current.room)) {
      told.current.room = room;
      onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, ...room } } } as LayoutChangeEvent);
    }
    if (isNew(inner, told.current.inner)) {
      told.current.inner = inner;
      onContentSizeChange?.(inner.width, inner.height);
    }
  });
  const hold = useCallback(
    (list: List | null) => {
      own.current = list;
      if (typeof ref === 'function') ref(list);
      else if (ref) ref.current = list;
    },
    [ref],
  );
  // who is told has the exact number, and that one stays. A report that is old when it comes changes something, so all is asked again
  return (
    <ScrollView
      {...rest}
      ref={hold}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width || height) told.current.room = { width, height };
        onLayout?.(event);
      }}
      onContentSizeChange={(width, height) => {
        if (width || height) told.current.inner = { width, height };
        onContentSizeChange?.(width, height);
      }}
    />
  );
}
/** For lists: `renderScrollComponent={scroller}`. */
export const scroller = (props: ScrollViewProps): React.JSX.Element => <Scroller {...props} />;

const NOTHING: Size = { width: 0, height: 0 };
/** A list that sleeps has no size, and keeps its last one. What is asked for comes in whole points: less than one is no news. */
const isNew = (now: Size, before: Size): boolean =>
  (now.width > 0 || now.height > 0) &&
  (Math.abs(now.width - before.width) >= 1 || Math.abs(now.height - before.height) >= 1);
