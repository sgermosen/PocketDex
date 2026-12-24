/** The ground of a small stage in the colours of its globe. */
import type { RealmTheme } from '@game/core';
import { writeGlb } from '@game/glb';
import { Made } from '../actors/Model.tsx';
import type { Island as Shape } from '../clay/ground.ts';
import { island } from '../clay/ground.ts';

export function Island({ theme, id, shape }: { theme: RealmTheme; id: string; shape: Shape }) {
  // the colours are part of the name: a globe may change its dress with an update
  const paint = [theme.ground, theme.groundAlt, theme.path, theme.accent].map((color) => color.slice(1)).join('');
  const name = `island-${id}-${shape.radius}-${shape.flat}-${shape.path ?? 0}-${shape.rim ?? 0}-${paint}`;
  return <Made name={name} build={() => writeGlb(island(theme, shape, id).document('island'))} />;
}
