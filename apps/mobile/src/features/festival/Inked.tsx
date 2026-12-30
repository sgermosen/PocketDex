import { memo, useId, useMemo } from 'react';
import Svg, { Defs } from 'react-native-svg';
import type { Drawing } from '../../ui/icons/draw.ts';
import { drawingToSvg } from '../../ui/icons/Icon.tsx';
import { colours } from '../../ui/index.ts';

export interface InkedProps {
  drawing: Drawing;
  /** What of the drawing is seen, in its own points. */
  view: readonly [x: number, y: number, width: number, height: number];
  width: number;
  height: number;
}

/** One printed piece of the poster, at any size. Decoration for screen readers. */
export const Inked = memo(function Inked({ drawing, view, width, height }: InkedProps) {
  const scope = `f${useId().replace(/\W/g, '')}`;
  const { cuts, body } = useMemo(() => drawingToSvg(drawing, scope, colours.ink), [drawing, scope]);
  return (
    <Svg width={width} height={height} viewBox={view.join(' ')} aria-hidden>
      {cuts.length ? <Defs>{cuts}</Defs> : null}
      {body}
    </Svg>
  );
});
