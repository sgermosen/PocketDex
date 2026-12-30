/** Wells, the lantern of home, the lantern gate, and the things of the globe that stand around the player. */
import { writeGlb } from '@game/glb';
import type { GlobeMap, PropPlacement, WellPlace } from '@game/globe';
import { ViroNode, ViroQuad } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Made } from '../actors/Model.tsx';
import { cameraNow } from '../camera/now.ts';
import { modeller, SOLID } from '../clay/kit.ts';
import { addLantern, wick } from '../clay/lantern.ts';
import { GATE, HOME_LANTERN, homeLantern, lampSpot, lanternGate, paperLantern, wishingWell } from '../clay/outside.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import { useModel } from '../files/models.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { size } from '../place.ts';
import { GroundRing } from '../scenes/GroundRing.tsx';
import { Thing } from '../scenes/Scenery.tsx';
import { createSpring } from '../spring.ts';
import { useTarget } from '../targets.ts';
import type { Walk } from './follow.ts';
import { MOVES_M, nearby } from './nearby.ts';
import { gatePlace, homePlace } from './places.ts';

type Ground = (x: number, z: number) => number;
const WELL_M = 3.8;
const ORIGIN: V3 = [0, 0, 0];
const WATER: Layer = {
  sprite: 'spark',
  colors: ['#d8fff6', '#8ff2ea'],
  count: 12,
  over: 2,
  life: [1.4, 2.2],
  size: [0.34, 0.12],
  room: [0.7, 0.1, 0.7],
  height: 0.95,
  speed: [
    [-0.1, 0.5, -0.1],
    [0.1, 1.1, 0.1],
  ],
  shine: true,
};
const GOLD: Layer = {
  sprite: 'glow',
  colors: ['#ffd68a', '#ffb347'],
  count: 8,
  over: 2,
  life: [1.6, 2.6],
  size: [0.34, 0.1],
  room: [0.5, 0.5, 0.5],
  height: 2.6,
  speed: [
    [-0.12, 0.25, -0.12],
    [0.12, 0.7, 0.12],
  ],
  shine: true,
};

/** Whoever holds the whole globe touches its glass, and not what lies deep below it. */
const useTargetInTheStreets: typeof useTarget = (read) => useTarget(() => (cameraNow.scale < 1 ? null : read()));

/** A tap makes it bounce. */
export function useBounce(): { node: RefObject<ViroNode | null>; bounce(): void } {
  const node = useRef<ViroNode>(null);
  const [spring] = useState(() => createSpring(170, 11));
  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        if (spring.quiet) return;
        const by = spring.step(dt);
        size(node, [1 - by * 0.4, 1 + by, 1 - by * 0.4]);
      }),
    [spring],
  );
  return { node, bounce: () => spring.push(3.4) };
}

/** Seconds until somebody looks again what stands around the player. */
const LOOK_AGAIN_S = 0.7;
/** Is the player so near that one can see something move here? */
function useNear(walker: RefObject<Readonly<Walk>>, x: number, z: number): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    let next = 0;
    return loop.onFrame(({ time }) => {
      if (time < next) return;
      next = time + LOOK_AGAIN_S;
      setNear(Math.hypot(walker.current.x - x, walker.current.z - z) < MOVES_M);
    });
  }, [walker, x, z]);
  return near;
}

/** Column of light that is seen from far away. */
function Beam({ color, height, width, opacity }: { color: string; height: number; width: number; opacity: number }) {
  const ready = useSprites(['streak', 'glow']);
  const material = ready && spriteMaterial('streak', color, 'shine');
  return material ? (
    <ViroNode position={[0, height / 2, 0]} transformBehaviors={['billboardY']}>
      <ViroQuad
        width={width}
        height={height}
        opacity={opacity}
        materials={[material]}
        shadowCastingBitMask={0}
        renderingOrder={5}
        ignoreEventHandling
      />
    </ViroNode>
  ) : null;
}

export function Well({
  well,
  realm,
  accent,
  ground,
  walker,
}: {
  well: WellPlace;
  realm: string;
  accent: string;
  ground: Ground;
  walker: RefObject<Readonly<Walk>>;
}) {
  const { key, pos, restsUntil } = well;
  const [x, z] = [pos.x, -pos.y];
  const y = ground(x, z);
  const awake = restsUntil === undefined;
  const own = useModel(`well-${realm}`);
  const near = useNear(walker, x, z);
  const { node, bounce } = useBounce();
  const sprites = useSprites(['spark']);
  useTargetInTheStreets(() => ({
    at: [x, y + WELL_M * 0.45, z],
    radius: WELL_M * 0.6,
    tap: { on: 'well', key },
    onTap: bounce,
  }));
  return (
    <ViroNode position={[x, y, z]}>
      <ViroNode ref={node}>
        <Thing
          id={awake ? (own ? `well-${realm}` : 'wishing-well') : 'sleeping-well'}
          at={ORIGIN}
          height={WELL_M}
          waits={false}
          still={!near}
        >
          <Made
            name={`well-${accent.slice(1)}`}
            build={() => writeGlb(wishingWell(accent).document('well', SOLID))}
            waits={false}
          />
          <Made
            name="well-water"
            build={() => writeGlb(wishingWell(accent).document('water', ['glow']))}
            material="lamp"
            shadow={false}
            waits={false}
          />
        </Thing>
      </ViroNode>
      {awake ? (
        <>
          <GroundRing color="#5fe6dc" width={6.4} at={[0, 0.06, 0]} opacity={0.85} />
          <Beam color="#7ff0e6" height={17} width={5.5} opacity={0.42} />
          {sprites ? <Particles layer={WATER} file={sprites.spark!} height={1} grow={1} endless /> : null}
        </>
      ) : null}
    </ViroNode>
  );
}

/** Lamps of the gate from the factory, one unit high. */
const GATE_LAMPS: readonly V3[] = [
  [-0.165, 0.475, 0.02],
  [0, 0.4, 0.02],
  [0.165, 0.475, 0.02],
];
const HOME_M = 5.4;
const GATE_M = 5;

/** Home: the lantern that shows the way back, and the gate to the next chapter. `opened` = 0 to 1, how far the way there is done. */
export function Home({
  map,
  ground,
  accent,
  opened,
  dark,
  walker,
}: {
  map: GlobeMap;
  ground: Ground;
  accent: string;
  opened: number;
  dark: boolean;
  walker: RefObject<Readonly<Walk>>;
}) {
  const { home, gate } = useMemo(() => {
    const spot = homePlace(map);
    return { home: spot, gate: gatePlace(map, spot) };
  }, [map]);
  const y = ground(home.x, -home.y);
  const gateY = ground(gate.pos.x, -gate.pos.y);
  const nearHome = useNear(walker, home.x, -home.y);
  const nearGate = useNear(walker, gate.pos.x, -gate.pos.y);
  const lantern = useBounce();
  const arch = useBounce();
  const found = useModel('home-lantern');
  const gateFound = useModel('lantern-gate');
  const sprites = useSprites(['glow']);
  useTargetInTheStreets(() => ({
    at: [home.x, y + 2.2, -home.y],
    radius: 2.4,
    tap: { on: 'home' },
    onTap: lantern.bounce,
  }));
  useTargetInTheStreets(() => ({
    at: [gate.pos.x, gateY + 2.2, -gate.pos.y],
    radius: 2.4,
    tap: { on: 'gate' },
    onTap: arch.bounce,
  }));
  const { foot, scale } = HOME_LANTERN;
  const flame = scale * 0.98;
  // the house of the lantern hangs to the side of its post
  const light: V3 = found ? [HOME_M * 0.25, HOME_M * 0.66, 0] : [0, foot + 1.3, 0];
  const lamps = gateFound
    ? GATE_LAMPS.map(([a, b, c]): V3 => [a * GATE_M, b * GATE_M, c * GATE_M])
    : Array.from({ length: GATE.lamps }, (_, i) => lampSpot(i));
  const lit = Math.round(opened * lamps.length);
  return (
    <>
      <ViroNode position={[home.x, y, -home.y]}>
        <ViroNode ref={lantern.node}>
          <Thing id="home-lantern" at={ORIGIN} yaw={24} height={HOME_M} waits={false} still={!nearHome}>
            <Made name="home-lantern" build={() => writeGlb(homeLantern().document('home', SOLID))} waits={false} />
            <ViroNode position={[0, foot + 0.104 * scale, 0]} scale={[flame, flame, flame]}>
              <Made
                name="wick-awake"
                build={() => writeGlb(wick(true).document('wick'))}
                material="lamp"
                shadow={false}
                waits={false}
              />
            </ViroNode>
            <Made
              name="home-glass"
              build={() => writeGlb(addLantern(modeller(), [0, foot, 0], scale).document('glass', ['glass']))}
              material="glass"
              shadow={false}
              waits={false}
            />
          </Thing>
        </ViroNode>
        <GroundRing color="#ffb45a" width={dark ? 11 : 7} at={[0, 0.06, 0]} opacity={dark ? 0.85 : 0.5} />
        <Halo color="#ff9d42" at={light} width={dark ? 9 : 5} opacity={dark ? 0.7 : 0.35} />
        {sprites ? (
          <ViroNode position={[light[0], light[1] - 2.6, 0]}>
            <Particles layer={GOLD} file={sprites.glow!} height={1} grow={1} endless />
          </ViroNode>
        ) : null}
      </ViroNode>
      <ViroNode position={[gate.pos.x, gateY, -gate.pos.y]} rotation={[0, gate.yaw, 0]}>
        <ViroNode ref={arch.node}>
          <Thing id="lantern-gate" at={ORIGIN} height={GATE_M} waits={false} still={!nearGate}>
            <Made
              name={`gate-${accent.slice(1)}`}
              build={() => writeGlb(lanternGate(accent).document('gate'))}
              waits={false}
            />
            {lamps.map((at, i) => (
              <ViroNode key={i} position={at}>
                <Made
                  name={i < lit ? 'lantern-lit' : 'lantern-out'}
                  build={() => writeGlb(paperLantern(i < lit ? '#ff9a3d' : '#a49bb8').document('lantern'))}
                  material={i < lit ? 'lamp' : 'world'}
                  shadow={false}
                  waits={false}
                />
              </ViroNode>
            ))}
          </Thing>
          {lamps.slice(0, lit).map((at, i) => (
            <Halo key={i} color="#ffa94d" at={[at[0], at[1], at[2] + 0.1]} width={dark ? 3.4 : 2.4} opacity={0.75} />
          ))}
        </ViroNode>
      </ViroNode>
    </>
  );
}

function Halo({ color, at, width, opacity }: { color: string; at: V3; width: number; opacity: number }) {
  const ready = useSprites(['glow']);
  const material = ready && spriteMaterial('glow', color, 'shine');
  return material ? (
    <ViroQuad
      position={at}
      width={width}
      height={width}
      opacity={opacity}
      transformBehaviors={['billboard']}
      materials={[material]}
      shadowCastingBitMask={0}
      renderingOrder={6}
      ignoreEventHandling
    />
  ) : null;
}

/** Trees, lamps and cushions of the globe, only those around the player. */
export function Props({
  props,
  walker,
  most,
}: {
  props: readonly PropPlacement[];
  walker: RefObject<Readonly<Walk>>;
  most: number;
}) {
  const [seen, setSeen] = useState('');
  const [moving, setMoving] = useState('');
  useEffect(() => {
    let next = 0;
    return loop.onFrame(({ time }) => {
      if (time < next) return;
      next = time + LOOK_AGAIN_S;
      const around = nearby(props, walker.current, most);
      // as text: the same things again change nothing
      setSeen(around.seen.join());
      setMoving(around.moving.join());
    });
  }, [props, walker, most]);
  const lively = new Set(moving.split(','));
  return seen
    ? seen.split(',').map((i) => {
        const prop = props[Number(i)];
        return prop ? (
          <Thing
            key={i}
            id={prop.id}
            at={[prop.pos.x, prop.y, -prop.pos.y]}
            yaw={prop.yaw}
            height={prop.size}
            waits={false}
            still={!lively.has(i)}
          />
        ) : null;
      })
    : null;
}
