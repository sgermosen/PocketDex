/** The answer of a thing to a touch: it is squeezed and swings back. */
import type { ViroNode } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { loop } from './loop.ts';
import { size } from './place.ts';
import { createSpring } from './spring.ts';

export interface Bounce {
  /** For the node around the thing. Its own scale has to be 1. */
  node: RefObject<ViroNode | null>;
  /** 1 = a touch, less = a small sign of life. */
  bounce(strength?: number): void;
}

export function useBounce(): Bounce {
  const node = useRef<ViroNode>(null);
  const [{ spring, bounce }] = useState(() => {
    const swing = createSpring(170, 11);
    return { spring: swing, bounce: (strength = 1): void => swing.push(3.4 * strength) };
  });
  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        if (spring.quiet) return;
        const by = spring.step(dt);
        size(node, [1 - by * 0.4, 1 + by, 1 - by * 0.4]);
      }),
    [spring],
  );
  return { node, bounce };
}
