/** The glass around the world: its inside, seen from close by, and the whole snow globe on its foot, seen from far away. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroSphere } from '@reactvision/react-viro';
import type { ReactNode, RefObject } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../state/index.ts';
import { Made } from '../actors/Model.tsx';
import { useFar } from '../camera/world.ts';
import { edge, globeFoot, globeTable } from '../clay/outside.ts';
import { Air } from '../look/Air.tsx';
import { engineName, materialInUse, paint, painted } from '../look/materials.ts';
import type { AirKind } from '../look/moods.ts';
import { loop } from '../loop.ts';
import { useCalm } from '../use-quality.ts';
import type { Walk } from './follow.ts';
import { frostFace } from './frost-face.ts';
import type { GlassLook } from './glass.ts';
import { CLEAR_GLASS, edgeLight, glassColour, glassLook } from './glass.ts';
import { Shaken } from './Shaken.tsx';
import { glassOf } from './view.ts';

/** From here on the edge begins to shimmer. */
const SHIMMER_M = 75;
/** Specks of the globe that float under clear glass. */
const FLOATING = 16;

/** In the evening the glass is clearer: a pale veil in front of lit windows looks like dust. */
const CLEARER = 0.78;
/** Light of the window of the room that is mirrored in the glass. In the evening nothing shines brighter than the little house. */
const WINDOW = 0.42;
const WINDOW_IN_THE_EVENING = 0.2;

/** The glass that the family has chosen in the wardrobe, on both of its materials. */
export function useGlass(dark: boolean): GlassLook {
  const id = useGame((state) => state.player?.wardrobe?.equipped?.globe);
  const style = useGame((state) => (id ? state.content.cosmetics.find((one) => one.id === id)?.style : undefined));
  const look = useMemo(() => glassLook(style), [style]);
  const calm = useCalm();
  useEffect(() => {
    const show = (seconds: number | null): void => {
      const colour = glassColour(look, seconds);
      paint('glass', 'stage_glass', [...colour, look.dense * (dark ? CLEARER : 1)]);
      paint('dome', 'stage_glass', [...edgeLight(colour), 1]);
    };
    show(null);
    paint('glass', 'stage_lamp', [dark ? WINDOW_IN_THE_EVENING : WINDOW, 0, 0, 0]);
    return look.second && !calm ? loop.onFrame(({ time }) => show(time)) : undefined;
  }, [look, calm, dark]);
  // other scenes have glass of their own
  useEffect(
    () => () => {
      for (const material of ['glass', 'dome'] as const)
        paint(material, 'stage_glass', [...CLEAR_GLASS.rgb, CLEAR_GLASS.dense]);
      paint('glass', 'stage_lamp', [WINDOW, 0, 0, 0]);
    },
    [],
  );
  return look;
}

/** Our own edge: it is only there when somebody comes near. */
export function Edge({ radiusM, walker }: { radiusM: number; walker: RefObject<Readonly<Walk>> }) {
  const [close, setClose] = useState(false);
  useEffect(
    () =>
      loop.onFrame(() => {
        const { x, z } = walker.current;
        const near = radiusM - Math.hypot(x, z) < SHIMMER_M;
        if (near !== close) setClose(near);
        if (near) paint('dome', 'stage_dome', [x, 2, z, SHIMMER_M]);
      }),
    [close, radiusM, walker],
  );
  return close ? (
    <Made
      name={`edge-${Math.round(radiusM)}`}
      build={() => writeGlb(edge(radiusM).document('edge'))}
      material="dome"
      shadow={false}
    />
  ) : null;
}

/** Brighter than other flat things: it is where the light comes through the frost. */
function FrostFace() {
  useEffect(() => {
    const before = painted('flat', 'stage_lamp');
    paint('flat', 'stage_lamp', [0.95, 0, 0, 0]);
    return () => paint('flat', 'stage_lamp', before);
  }, []);
  return <Made name="frost-face" build={() => writeGlb(frostFace().document('face'))} material="flat" shadow={false} />;
}

interface SnowGlobeProps {
  radiusM: number;
  accent: string;
  look: GlassLook;
  /** What whirls up in it when somebody shakes it. */
  air: AirKind;
  /** Turns it on its table. */
  globe: RefObject<ViroNode | null>;
  /** Somebody holds the globe and has touched its glass. Without it the glass gives no answer. */
  onTouch?: (() => void) | undefined;
  /** Counts how often somebody has gone through the glass. */
  passed: number;
  /** What can be seen of the room behind the table. Unit: the radius of the glass, like everything here. */
  room: ReactNode;
  /** What stands under the glass. */
  children: ReactNode;
  /** false = it stands on a real one. */
  table?: boolean;
  /** Seen from every distance, not only from far above the streets. */
  always?: boolean;
}
/** The whole snow globe on its table. Unit of its parts: the radius of the glass. */
export function SnowGlobe({
  radiusM,
  accent,
  look,
  air,
  globe,
  onTouch,
  passed,
  room,
  children,
  table = true,
  always = false,
}: SnowGlobeProps) {
  const glass = glassOf(radiusM);
  const away = useFar();
  const far = always || away;
  useEffect(() => materialInUse('glass'), []);
  const { inside } = look;
  return (
    <>
      {far && inside ? (
        <Air
          key={inside.kind}
          kind={inside.kind}
          room={[glass * 0.45, glass * 0.26, glass * 0.45]}
          at={[0, glass * 0.42, 0]}
          size={glass * inside.size}
          amount={inside.amount}
          colors={inside.colors}
        />
      ) : null}
      <ViroNode visible={far} scale={[glass, glass, glass]}>
        {table ? (
          <Made
            name={`globe-table-${accent.slice(1)}`}
            build={() => writeGlb(globeTable('#8a5a44', accent).document('table'))}
            shadow={false}
          />
        ) : null}
        {room}
        <Shaken
          glass={glass}
          air={inside?.kind ?? air}
          colors={inside?.colors}
          floating={inside ? 0 : FLOATING}
          onTouch={onTouch}
          passed={passed}
        >
          <ViroNode ref={globe}>
            <Made name={`globe-foot-${accent.slice(1)}`} build={() => writeGlb(globeFoot(accent).document('foot'))} />
            {children}
          </ViroNode>
          {look.face ? <FrostFace /> : null}
          <ViroSphere
            radius={1}
            widthSegmentCount={72}
            heightSegmentCount={44}
            materials={[engineName('glass')]}
            opacity={0.98}
            renderingOrder={20}
            shadowCastingBitMask={0}
            ignoreEventHandling
          />
        </Shaken>
      </ViroNode>
    </>
  );
}
