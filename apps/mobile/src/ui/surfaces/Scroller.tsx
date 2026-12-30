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
  const roomNow = (): Size => sizeOf(own.current);
  const innerNow = (): Size => sizeOf(own.current?.getInnerViewRef?.());
  const tellRoom = (room: Size): void => {
    told.current.room = room;
    onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, ...room } } } as LayoutChangeEvent);
  };
  const tellInner = (inner: Size): void => {
    told.current.inner = inner;
    onContentSizeChange?.(inner.width, inner.height);
  };
  useAskForSizes(() => {
    const [room, inner] = [roomNow(), innerNow()];
    if (isNew(room, told.current.room)) tellRoom(room);
    if (isNew(inner, told.current.inner)) tellInner(inner);
  });
  const hold = useCallback(
    (list: List | null) => {
      own.current = list;
      if (typeof ref === 'function') ref(list);
      else if (ref) ref.current = list;
    },
    [ref],
  );
  // who is told has the exact number, and that one stays. But a report can be old when it comes, and the one after it can be lost
  return (
    <ScrollView
      {...rest}
      ref={hold}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        const now = roomNow();
        if (width < 0 && isNew(now, { width, height })) return tellRoom(now);
        if (width || height) told.current.room = { width, height };
        onLayout?.(event);
      }}
      onContentSizeChange={(width, height) => {
        const now = innerNow();
        if (width < 0 && isNew(now, { width, height })) return tellInner(now);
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
