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
    // clientWidth and scrollWidth are whole points, and half a letter too much is a cut word
    const words = document.createRange();
    const share = (): number => {
      words.selectNodeContents(node);
      const [room, long] = [node.getBoundingClientRect().width, words.getBoundingClientRect().width];
      return Math.min(room / long, node.clientWidth / node.scrollWidth);
    };
    const fit = (): void => {
      node.style.fontSize = `${size}px`;
      if (node.clientWidth === 0) return;
      // some browsers round every letter to whole points, so half the size is not half the width: look again after every step
      for (let now = size, left = share(); left < 0.999 && now > size * least; left = share()) {
        now = Math.max(size * least, Math.min(now * left * 0.98, now - 0.25));
        node.style.fontSize = `${now}px`;
      }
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
