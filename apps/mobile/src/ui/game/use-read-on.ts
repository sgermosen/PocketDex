/** Very large letters on a small phone: a text can be longer than its bubble. A touch shows the rest before it turns the page. */
import { useRef } from 'react';
import type { ScrollViewInstance, ScrollViewProps } from 'react-native';

/** A line that was cut at the edge is seen again as a whole. */
const PART = 0.8;
/** Points. Less than this is only the space below the last line. */
const NOTHING = 8;

export function useReadOn() {
  const view = useRef<ScrollViewInstance>(null);
  const page = useRef({ top: 0, height: 0, whole: 0 });
  const watch = {
    scrollEventThrottle: 32,
    onLayout: ({ nativeEvent }) => {
      page.current = { ...page.current, top: 0, height: nativeEvent.layout.height };
    },
    onContentSizeChange: (_, whole) => {
      page.current.whole = whole;
    },
    onScroll: ({ nativeEvent }) => {
      page.current.top = nativeEvent.contentOffset.y;
    },
  } satisfies ScrollViewProps;

  /** Moves to the next part of the text. false = the end can be seen already. */
  function readOn(animated: boolean): boolean {
    const { top, height, whole } = page.current;
    if (whole - top - height < NOTHING) return false;
    page.current.top = Math.min(top + height * PART, whole - height);
    view.current?.scrollTo({ y: page.current.top, animated });
    return true;
  }
  return { view, watch, readOn };
}
