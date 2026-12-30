/**
 * Only for the test harness: browsers do not know adjustsFontSizeToFit. Here one-line texts shrink as they do on a phone,
 * so that a picture from the harness shows what a phone shows. On phones shrink.native.ts takes the place of this file.
 */
import type { ComponentRef, Ref } from 'react';
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { Text } from 'react-native';

type Node = ComponentRef<typeof Text>;

export function useShrink(ref: Ref<Node> | undefined, size: number, least: number | null): Ref<Node> | undefined {
  const text = useRef<Node | null>(null);
  useLayoutEffect(() => {
    const node = text.current as unknown as HTMLElement | null;
    if (least === null || !node) return;
    const fit = (): void => {
      node.style.fontSize = `${size}px`;
      // clientWidth and scrollWidth are whole points, and half a letter too much is a cut word
      const words = document.createRange();
      words.selectNodeContents(node);
      const [room, long] = [node.getBoundingClientRect().width, words.getBoundingClientRect().width];
      const share = Math.min(room / long, node.clientWidth / node.scrollWidth);
      if (node.clientWidth > 0 && share < 0.999) node.style.fontSize = `${size * Math.max(least, share * 0.98)}px`;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(node);
    return () => watch.disconnect();
  });
  return useCallback(
    (node: Node | null) => {
      text.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
}
