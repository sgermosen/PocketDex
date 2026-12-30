/** The living room of the pretend phone: what its camera sees, and what it finds there. Harness only. */
import { ViroBox, ViroMaterials, ViroNode, ViroQuad } from '@reactvision/react-viro';
import { useEffect, useMemo } from 'react';
import { useStore } from 'zustand';
import { pretendRoom } from '../../services/harness/room.ts';
import type { V3 } from '../math.ts';
import { room, roomStore } from './room.ts';

/** The world of a phone begins where it is when the camera opens: about as high as the hands of a child. */
const FLOOR = -1.1;
const TABLE = { middle: [-0.95, FLOOR + 0.45, -2.35] as V3, long: 0.8, wide: 0.6 };
const BACK = -3.3;

const found = (id: string, center: V3, width: number, height: number) => ({
  id,
  center,
  normal: [0, 1, 0],
  rotation: [0, 0, 0],
  width,
  height,
  alignment: 'HorizontalUpward',
  confidence: 1,
});
const PLANES = {
  floor: found('floor', [0, FLOOR, -1.5], 3.2, 3.4),
  table: found('table', TABLE.middle, TABLE.long, TABLE.wide),
};
/** Down at the rug, as Wick asks for it. For a picture of three one steps back, and brings them into the frame of the photo spot. */
const LOOKS: Record<'encounter' | 'photo' | 'tabletop' | 'carpet', { from: V3; to: V3 }> = {
  encounter: { from: [0, 0, 0], to: [0, -0.72, -1.3] },
  photo: { from: [0, 0, 0.35], to: [0, -0.78, -1.6] },
  tabletop: { from: [-0.75, 0.12, -1.35], to: [TABLE.middle[0], TABLE.middle[1] + 0.1, TABLE.middle[2] + 0.05] },
  // somebody has knelt down
  carpet: { from: [0.15, -0.2, -0.85], to: [0.15, FLOOR + 0.1, -1.85] },
};

interface Controls {
  lookFrom(position: V3, target: V3): void;
}

/** Instead of the real camera. */
export function usePretendCamera(): object {
  const floor = useStore(pretendRoom, (view) => view.floor);
  const table = useStore(pretendRoom, (view) => view.table);
  const mode = useStore(roomStore, (view) => view.mode?.mode ?? 'encounter');
  return useMemo(
    () => ({
      webRendererOptions: { assetBaseUrl: '/viro/' },
      virtualCamera: {
        planes: [...(floor ? [PLANES.floor] : []), ...(table ? [PLANES.table] : [])],
        onReady: ({ lookFrom }: Controls) => {
          const { from, to } = LOOKS[mode === 'tabletop' && !table ? 'carpet' : mode];
          lookFrom(from, to);
        },
      },
    }),
    [floor, table, mode],
  );
}

/** As the engine counts: state 1 nothing, 2 limited, 3 normal; reason 1 none, 2 too fast, 3 too little to see, 4 too dark. */
const SIGHT = { good: [3, 1], fast: [2, 2], bare: [2, 3], dark: [2, 4], none: [1, 1] } as const;

const COLOURS = {
  wall: '#cfdcd6',
  side: '#bccbc5',
  board: '#f1ece2',
  floor: '#b98d63',
  rug: '#d9806f',
  inner: '#f0c9a8',
  table: '#e3c08f',
  legs: '#c79f6c',
  frame: '#8d6a4b',
  poster: '#f4d58a',
} as const;
type Colour = keyof typeof COLOURS;
const LEVELS = { day: 0.85, evening: 0.34, night: 0.12 };
const named = (colour: Colour, level: keyof typeof LEVELS): string => `pretend-${colour}-${level}`;
/** Camera pictures are not part of our light, so everything here shines by itself, as bright as the room is. */
function shade(hex: string, share: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const parts = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(v * share ** (1 / 2.2))
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${parts.join('')}`;
}
ViroMaterials.createMaterials(
  Object.fromEntries(
    (Object.keys(LEVELS) as Array<keyof typeof LEVELS>).flatMap((level) =>
      (Object.keys(COLOURS) as Colour[]).map((colour) => [
        named(colour, level),
        { lightingModel: 'Constant', diffuseColor: shade(COLOURS[colour], LEVELS[level]) },
      ]),
    ),
  ) as Parameters<typeof ViroMaterials.createMaterials>[0],
);

export function PretendRoom() {
  const { light, sight } = useStore(pretendRoom);
  useEffect(() => {
    const [state, reason] = SIGHT[sight];
    room.tracking(state, reason);
  }, [sight]);
  useEffect(() => room.light(light), [light]);

  const level = light > 600 ? 'day' : light > 200 ? 'evening' : 'night';
  const paint = (colour: Colour) => ({
    materials: [named(colour, level)],
    lightReceivingBitMask: 0,
    shadowCastingBitMask: 0,
    ignoreEventHandling: true,
  });
  const lying = { rotation: [-90, 0, 0] as V3 };
  const [tx, ty, tz] = TABLE.middle;
  return (
    <ViroNode>
      <ViroQuad {...paint('floor')} {...lying} position={[0, FLOOR - 0.012, -1]} width={9} height={9} />
      <ViroQuad {...paint('rug')} {...lying} position={[0.15, FLOOR - 0.008, -1.75]} width={2.1} height={1.9} />
      <ViroQuad {...paint('inner')} {...lying} position={[0.15, FLOOR - 0.004, -1.75]} width={1.7} height={1.5} />
      <ViroQuad {...paint('wall')} position={[0, 0.9, BACK]} width={9} height={4} />
      <ViroBox {...paint('board')} position={[0, FLOOR + 0.06, BACK + 0.02]} width={9} height={0.12} length={0.04} />
      <ViroQuad {...paint('side')} position={[-1.75, 0.9, -1]} rotation={[0, 90, 0]} width={9} height={4} />
      <ViroBox {...paint('frame')} position={[0.5, 0.05, BACK + 0.02]} width={0.86} height={0.66} length={0.04} />
      <ViroQuad {...paint('poster')} position={[0.5, 0.05, BACK + 0.05]} width={0.74} height={0.54} />
      <ViroBox
        {...paint('table')}
        position={[tx, ty - 0.03, tz]}
        width={TABLE.long}
        height={0.06}
        length={TABLE.wide}
      />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <ViroBox
            key={`${x}${z}`}
            {...paint('legs')}
            position={[tx + x * 0.35, FLOOR + 0.195, tz + z * 0.25]}
            width={0.05}
            height={0.39}
            length={0.05}
          />
        )),
      )}
    </ViroNode>
  );
}
