/** A few butterflies over the garden, so that something moves even when only one friend lives there. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useMemo, useRef } from 'react';
import { Made } from '../actors/Model.tsx';
import { cameraNow } from '../camera/now.ts';
import { butterflyBody, butterflyWing } from '../clay/garden.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { place, size, turn } from '../place.ts';
import { useCalm } from '../use-quality.ts';
import { flight, perchesOf, sizeSeenFrom } from './garden-butterflies.ts';
import type { Garden } from './garden-places.ts';

const COLORS = ['#ffc94d', '#ff9ec4', '#8ec9ff'];

function Butterfly({ i, color, perches }: { i: number; color: string; perches: readonly V3[] }) {
  const calm = useCalm();
  const all = useRef<ViroNode>(null);
  const right = useRef<ViroNode>(null);
  const left = useRef<ViroNode>(null);
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const { at, yaw, wings } = flight(i, time, perches, calm);
        const big = sizeSeenFrom(cameraNow.position, at);
        place(all, at);
        size(all, [big, big, big]);
        turn(all, [0, yaw, 0]);
        turn(right, [0, 0, wings]);
        turn(left, [0, 0, 180 - wings]);
      }),
    [i, perches, calm],
  );
  const wing = (
    <Made
      name={`garden-wing-${color.slice(1)}`}
      build={() => writeGlb(butterflyWing(color).document('wing'))}
      shadow={false}
      waits={false}
    />
  );
  return (
    <ViroNode ref={all} position={perches[i]!}>
      <Made
        name="garden-butterfly"
        build={() => writeGlb(butterflyBody().document('butterfly'))}
        shadow={false}
        waits={false}
      />
      <ViroNode ref={right}>{wing}</ViroNode>
      <ViroNode ref={left} rotation={[0, 0, 180]}>
        {wing}
      </ViroNode>
    </ViroNode>
  );
}

export function Butterflies({ garden, count }: { garden: Garden; count: number }) {
  const perches = useMemo(() => perchesOf(garden), [garden]);
  return COLORS.slice(0, count).map((color, i) => <Butterfly key={color} i={i} color={color} perches={perches} />);
}
