/** The little world under the glass, as everybody sees it who holds the globe. Unit: the radius of the glass. See miniature.ts for the plan. */
import type { RealmDef } from '@game/core';
import { hash32 } from '@game/core';
import { writeGlb } from '@game/glb';
import { ViroNode, ViroOmniLight, ViroQuad } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import type { StageCreature } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { Made } from '../actors/Model.tsx';
import type { Modeller } from '../clay/kit.ts';
import { SOLID } from '../clay/kit.ts';
import { clayBush, clayTree, littleHouse, littleLand } from '../clay/little-world.ts';
import { wishingWell } from '../clay/outside.ts';
import { useModel } from '../files/models.ts';
import { LAMPS } from '../look/groups.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import type { V3 } from '../math.ts';
import { Thing } from '../scenes/Scenery.tsx';
import { useTarget } from '../targets.ts';
import { useBounce } from '../use-bounce.ts';
import { useQuality } from '../use-quality.ts';
import { AtHome } from './AtHome.tsx';
import type { Piece } from './miniature.ts';
import { heightOf, miniatureOf } from './miniature.ts';
import { inTheRoom, useRising } from './rising.ts';
import { Asleep, Smoke } from './SmallLife.tsx';
import { useUnit } from './use-unit.ts';

/** Enough for a phone that has much to do: the best places come first. */
const FEW_TREES = 3;
/** Metres that our own well is tall. */
const WELL_M = 3;
const WARM = '#ffa552';
/** In the measures of the house: when nobody lies in front of it, the house itself snores. */
const ROOF_RIDGE: V3 = [-0.12, 0.92, 0.42];
const MIDDLE: V3 = [0, 0, 0];
const RAD = Math.PI / 180;

interface MiniatureProps {
  realm: RealmDef;
  /** Who walks with the family. Until then it is here. */
  friend: StageCreature | null;
  dark: boolean;
  /** Somebody holds the globe, so its gate can be touched. */
  held: boolean;
  /** Metres from the middle of the glass to its edge. */
  glass: number;
}
export function Miniature({ realm, friend, dark, held, glass }: MiniatureProps) {
  const [node, stands] = useRising('little');
  const { level } = useQuality();
  const plan = useMemo(() => miniatureOf(realm), [realm]);
  // a new phone still waits for the files of a later globe. The egg that stands for a friend elsewhere is a flat white spot in here, so it sleeps in the house
  const atTheDoor = useModel(friend?.speciesId ?? '') ? friend : null;
  const { theme } = realm;
  const { home } = plan;
  // the files on the phone are named after everything that they are made from
  const land = useMemo(() => hash32(JSON.stringify([realm.id, realm.props, realm.theme])).toString(36), [realm]);
  const paint = theme.accent.slice(1) + theme.water.slice(1);
  let trees = 0;
  const pieces = plan.pieces.filter(({ role }) => role !== 'tree' || level !== 'low' || ++trees <= FEW_TREES);
  const lantern = pieces.find(({ role }) => role === 'lantern');
  const [sin, cos] = [Math.sin(home.turn * RAD), Math.cos(home.turn * RAD)];
  const before = (away: number, up: number): V3 => [home.at[0] + sin * away, home.at[1] + up, home.at[2] + cos * away];
  return (
    <ViroNode ref={node} visible={stands}>
      {/* the shadow of its hills is painted on it */}
      <Made
        name={`little-land-${land}`}
        build={() => writeGlb(littleLand(plan, theme, realm.id).document('land'))}
        shadow={false}
      />
      {pieces.map((piece, i) =>
        piece.role === 'gate' ? (
          <LittleGate key={i} piece={piece} realm={realm} held={held} glass={glass} dark={dark} />
        ) : (
          <Standing key={i} piece={piece} realm={realm} />
        ),
      )}
      {atTheDoor ? (
        <AtHome key={atTheDoor.key} friend={atTheDoor} place={plan.friend} asleep={dark} held={held} glass={glass} />
      ) : null}
      <ViroNode position={home.at} rotation={[0, home.turn, 0]} scale={[home.height, home.height, home.height]}>
        <Made name={`little-house-${paint}`} build={() => writeGlb(littleHouse(theme).document('house', SOLID))} />
        {/* not quite solid, so painted last: a light keeps its glow when a roof is painted over it, and would shine through the roof */}
        <ViroNode opacity={0.98}>
          <Made
            name={`little-windows-${paint}`}
            build={() => writeGlb(littleHouse(theme).document('windows', ['glow']))}
            material="lamp"
            shadow={false}
          />
        </ViroNode>
        <Smoke slow={dark} inward={Math.sign(home.turn)} />
        {dark && !atTheDoor ? <Asleep at={ROOF_RIDGE} /> : null}
      </ViroNode>
      {dark ? (
        <>
          <DoorLight at={before(0.3, 0.2)} glass={glass} />
          <Glow at={before(0.17, 0.12)} width={0.5} opacity={0.5} />
          <Glow at={before(0.26, 0.022)} width={0.62} opacity={0.42} flat />
          {lantern ? <Glow at={lampOf(lantern)} width={0.2} opacity={0.75} /> : null}
        </>
      ) : null}
    </ViroNode>
  );
}

/** Where the light of a lantern is that hangs on a post. */
const lampOf = ({ at: [x, y, z], height }: Piece): V3 => [x, y + height * 0.62, z];

/** The way to the next chapter, as in the streets. */
function LittleGate({ piece, realm, held, glass, dark }: { piece: Piece } & Omit<MiniatureProps, 'friend'>) {
  const { at, height } = piece;
  const { node, bounce } = useBounce();
  useTarget(() => {
    const { at: middle, unit } = inTheRoom([at[0], at[1] + height * 0.5, at[2]], glass);
    if (!held || !unit) return null;
    return { at: middle, radius: height * 0.55 * unit, tap: { on: 'gate' }, onTap: () => bounce() };
  });
  return (
    <ViroNode position={at}>
      <ViroNode ref={node}>
        <Standing piece={piece} realm={realm} here />
      </ViroNode>
      {dark ? <Glow at={[0, height * 0.52, 0]} width={0.34} opacity={0.4} /> : null}
    </ViroNode>
  );
}

/** One thing of the globe in its place, or something round of clay as long as it is on its way. `here` = the place is around it already. */
function Standing({ piece, realm: { theme }, here = false }: { piece: Piece; realm: RealmDef; here?: boolean }) {
  const { role, at, turn, height, room } = piece;
  const found = useModel(piece.model);
  const well = useModel('wishing-well');
  const model = role === 'well' && !found && well ? 'wishing-well' : piece.model;
  const tall = heightOf(piece, services.assets.info(model)?.bounds);
  const green = theme.groundAlt.slice(1) + theme.water.slice(1);
  const instead = (scale: number, name: string, build: () => Modeller): ReactNode => (
    <ViroNode scale={[scale, scale, scale]}>
      <Made name={name} build={() => writeGlb(build().document(name, SOLID))} />
    </ViroNode>
  );
  return (
    <Thing key={model} id={model} at={here ? MIDDLE : at} yaw={turn} height={tall}>
      {role === 'tree' || role === 'landmark'
        ? instead(height, `clay-tree-${green}`, () => clayTree(theme))
        : role === 'thing' || role === 'post'
          ? instead(room * 1.5, `clay-bush-${green}`, () => clayBush(theme))
          : role === 'well'
            ? instead(height / WELL_M, `well-${theme.accent.slice(1)}`, () => wishingWell(theme.accent))
            : null}
    </Thing>
  );
}

/** Light that falls out of the door. */
function DoorLight({ at, glass }: { at: V3; glass: number }) {
  const unit = useUnit(glass, 0.03);
  return (
    <ViroOmniLight
      position={at}
      color={WARM}
      intensity={0.16 * unit * unit}
      attenuationStartDistance={0.15 * unit}
      attenuationEndDistance={1.4 * unit}
      influenceBitMask={LAMPS}
    />
  );
}

function Glow({ at, width, opacity, flat = false }: { at: V3; width: number; opacity: number; flat?: boolean }) {
  const ready = useSprites(['glow']);
  const material = ready && spriteMaterial('glow', '#ff9d42', 'shine');
  return material ? (
    <ViroQuad
      position={at}
      width={width}
      height={width}
      opacity={opacity}
      {...(flat ? { rotation: [-90, 0, 0] as V3 } : { transformBehaviors: ['billboard'] })}
      materials={[material]}
      shadowCastingBitMask={0}
      renderingOrder={6}
      ignoreEventHandling
    />
  ) : null;
}
