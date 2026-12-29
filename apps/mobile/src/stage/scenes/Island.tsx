/** The ground of a small stage in the colours of its globe, and the hills behind it. */
import type { RealmTheme } from '@game/core';
import { writeGlb } from '@game/glb';
import { Made } from '../actors/Model.tsx';
import type { Island as Shape } from '../clay/ground.ts';
import { island } from '../clay/ground.ts';
import { hills } from '../clay/hills.ts';

/** The colours are part of a file's name: a globe may change its dress with an update. */
const dress = (theme: RealmTheme): string =>
  [theme.ground, theme.groundAlt, theme.path, theme.accent, theme.fog].map((color) => color.slice(1)).join('');

export function Island({
  theme,
  id,
  shape,
  horizon,
}: {
  theme: RealmTheme;
  id: string;
  shape: Shape;
  horizon?: number;
}) {
  const name = `island-${id}-${shape.radius}-${shape.flat}-${shape.stones ?? 0}-${shape.rim ?? 0}-${dress(theme)}`;
  return (
    <>
      <Made name={name} build={() => writeGlb(island(theme, shape, id).document('island'))} />
      {horizon ? (
        <Made
          name={`hills-${id}-${horizon}-${dress(theme)}`}
          build={() => writeGlb(hills(theme, id, horizon).document('hills'))}
          shadow={false}
        />
      ) : null}
    </>
  );
}
