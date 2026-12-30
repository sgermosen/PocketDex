/** Until the next walk the friend of the family is at home: it sleeps in front of the door, and is glad about a finger. Unit: the radius of the glass. */
import { ViroNode } from '@reactvision/react-viro';
import { useRef } from 'react';
import type { StageCreature } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import type { Actor } from '../actors/Body.tsx';
import { Creature, speciesOf } from '../actors/Creature.tsx';
import { burst } from '../effects/Effects.tsx';
import { HEARTS } from '../effects/recipes.ts';
import type { V3 } from '../math.ts';
import { stageHeight } from '../scenes/sizes.ts';
import { useTarget } from '../targets.ts';
import type { Stand } from './miniature.ts';
import { heightOf } from './miniature.ts';
import { inTheRoom } from './rising.ts';
import { Asleep } from './SmallLife.tsx';

interface AtHomeProps {
  friend: StageCreature;
  place: Stand;
  asleep: boolean;
  /** Somebody holds the globe, so the friend can be touched. */
  held: boolean;
  /** Metres from the middle of the glass to its edge. */
  glass: number;
}
/** As large as the letters above the house where nobody lives yet. */
const LETTERS = 0.47;
/** The friend is so small in here that nobody would recognise its hearts. */
const LARGE_HEARTS = 2.4;

export function AtHome({ friend, place, asleep, held, glass }: AtHomeProps) {
  const actor = useRef<Actor | null>(null);
  const { speciesId } = friend;
  const tall = heightOf(
    { ...place, height: place.height * stageHeight(friend) },
    services.assets.info(speciesId)?.bounds,
  );
  const feet = (): V3 => inTheRoom(place.at, glass).at;
  useTarget(() => {
    if (!held) return null;
    const { at, unit } = inTheRoom([place.at[0], place.at[1] + tall / 2, place.at[2]], glass);
    if (!unit) return null;
    const answer = (): void => {
      const species = speciesOf(speciesId);
      if (species) services.audio.play(`voice-${species.mood}`);
      services.haptics.play('soft');
      actor.current?.once('happy');
      burst({ recipe: HEARTS, at: feet(), height: tall * unit, grow: LARGE_HEARTS });
    };
    return { at, radius: tall * 0.6 * unit, tap: { on: 'creature', key: friend.key }, onTap: answer };
  });
  return (
    <ViroNode position={place.at} rotation={[0, place.turn, 0]}>
      <Creature creature={friend} height={tall} feet={feet} actor={actor} clip={asleep ? 'sleep' : 'idle'} />
      {asleep ? (
        <ViroNode scale={[LETTERS, LETTERS, LETTERS]}>
          <Asleep at={[-0.1, (tall * 0.75) / LETTERS, 0.1]} />
        </ViroNode>
      ) : null}
    </ViroNode>
  );
}
