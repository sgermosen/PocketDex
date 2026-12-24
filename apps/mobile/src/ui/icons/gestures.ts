/** A friendly felt glove that shows children what a finger can do. The tip of its finger is at TIP. */
import type { Drawing } from './draw.ts';
import { box, line, oval, solid, stroke, T, tone } from './draw.ts';

/** Finger tip on the 48 grid. */
export const TIP = { x: 17.6, y: 4.6 };

const GLOVE = tone('#fffaf0', { shade: '#eadbc0', light: '#ffffff', rim: '#5a4a72' });
const hand =
  'M17.6 2.8C20.4 2.8 22 4.8 22 7.4V20.6C22.6 18.8 24.2 17.8 26 18.2C27.6 18.6 28.4 19.8 28.6 21.4C29.4 20 30.8 19.4 32.4 19.9C34 20.4 34.7 21.7 34.8 23.2C35.6 22.2 36.9 21.9 38.2 22.5C39.8 23.2 40.4 24.8 40.2 26.6L39 34.2C38 40 33.8 43 28 43H24.6C20.4 43 17.4 41.2 15.2 37.6L8.4 26.6C7.2 24.6 7.6 22.8 9.2 21.8S12.6 21.4 13.4 22.8V7.4C13.4 4.8 14.8 2.8 17.6 2.8Z';

export const gestureIcons = {
  'pointing-hand': [
    ...solid(box(19.4, 38.6, 18, 8.4, 3), T.coral, { rim: 2, depth: 1.8 }),
    ...solid(hand, GLOVE, { depth: 3 }),
    ...stroke(
      line([28.6, 21.4], [28.6, 27]) + line([34.8, 23.2], [34.6, 28]) + line([22, 20.6], [22, 25.4]),
      GLOVE.rim,
      1.8,
    ),
    ...stroke('M22.6 34Q27 36.6 33 34.6', '#cdb893', 1.8),
    ...solid(oval(28.4, 42.8, 1.8), T.honey, { rim: 1.1, depth: 0.5 }),
  ],
} as const satisfies Record<string, Drawing>;
