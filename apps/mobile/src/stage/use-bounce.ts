/** The answer of a thing to a touch: it is squeezed and swings back. */
import type { ViroNode } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loop } from './loop.ts';
import { movesOf } from './moves.ts';
import { size } from './place.ts';
import { createSpring } from './spring.ts';
import { useCalm } from './use-quality.ts';

export interface Bounce {
  /** For the node around the thing. Its own scale has to be 1. */
  node: RefObject<ViroNode | null>;
  /** 1 = a touch, less = a small sign of life. */
  bounce(strength?: number): void;
}

export function useBounce(): Bounce {
  const node = useRef<ViroNode>(null);
  const push = movesOf(useCalm()).bounce;
  const [spring] = useState(() => createSpring(170, 11));
  const bounce = useCallback((strength = 1): void => spring.push(push * strength), [spring, push]);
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
