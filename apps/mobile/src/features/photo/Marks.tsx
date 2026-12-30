import { memo, useId, useMemo } from 'react';
import Svg, { Defs } from 'react-native-svg';
import type { Drawing } from '../../ui/icons/draw.ts';
import { drawingToSvg } from '../../ui/icons/Icon.tsx';
import { colours } from '../../ui/index.ts';
import { GRID } from './picture.ts';

/** Marks of a picture on the screen. compose.ts draws the same ones into the file. */
export const Marks = memo(function Marks({ marks, width, tall }: { marks: Drawing; width: number; tall: number }) {
  const scope = `p${useId().replace(/\W/g, '')}`;
  const { cuts, body } = useMemo(() => drawingToSvg(marks, scope, colours.ink), [marks, scope]);
  return (
    <Svg width={width} height={width * tall} viewBox={`0 0 ${GRID} ${GRID * tall}`} aria-hidden>
      {cuts.length ? <Defs>{cuts}</Defs> : null}
      {body}
    </Svg>
  );
});
