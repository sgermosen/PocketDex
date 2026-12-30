import type { ComponentRef, RefObject } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

export interface Size {
  width: number;
  height: number;
}
export interface Sized {
  ref: RefObject<ComponentRef<typeof View> | null>;
  onLayout(): void;
}

/**
 * How large a view is, in whole points. A view that sleeps keeps its last size.
 *
 *   const [{ width }, view] = useSize();
 *   return <View {...view}>{width ? <Picture width={width} /> : null}</View>;
 *
 * It asks, and does not only wait until it is told: an Android phone loses the report of a view that has just come when an animation moves
 * something in the same moment, and then it never comes. The report is still needed for a view that grows later, by itself.
 */
export function useSize(): [Size, Sized] {
  const ref: Sized['ref'] = useRef(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const ask = (): void => {
    const { offsetWidth: width = 0, offsetHeight: height = 0 } = ref.current ?? {};
    if (width || height) setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
  };
  useLayoutEffect(ask);
  return [size, { ref, onLayout: ask }];
}
