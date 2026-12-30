/** Everybody who lives in the garden, and what they do all day. The ideas come from garden-life.ts, here they are carried out. */
import type { Creature, Pot } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { speciesOf } from '../actors/Creature.tsx';
import { castMember } from '../actors/cast.ts';
import { cameraNow } from '../camera/now.ts';
import { director } from '../director.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import { useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import { seeded } from '../math.ts';
import { useCalm } from '../use-quality.ts';
import type { Placed } from './GardenFriend.tsx';
import { friendHeight, GardenFriend } from './GardenFriend.tsx';
import type { Guest } from './garden-guests.ts';
import { atHome, changed, sleepsAt } from './garden-guests.ts';
import type { Idea, Life } from './garden-life.ts';
import { createLife } from './garden-life.ts';
import type { Garden } from './garden-places.ts';
import { away, closestPlaces, FRONT, placesFor } from './garden-places.ts';
import { gateFor } from './garden-ways.ts';
import type { Daytime } from './use-daytime.ts';

/** The curtain waits for these; the others appear one after the other. */
const FIRST_ONES = 6;
/** So long a new friend stands in its pot, and everybody can see where it came from. */
const HATCHED_S = 5;
const DREAM: Layer = {
  sprite: 'zed',
  colors: ['#ffffff', '#e6ddff'],
  count: 3,
  over: 3.3,
  life: [2.6, 2.6],
  size: [0.09, 0.2],
  room: [0.04, 0.01, 0.02],
  height: 0.92,
  speed: [
    [0.05, 0.17, 0],
    [0.1, 0.21, 0.02],
  ],
};

interface Props {
  friends: readonly Creature[];
  buddy: string | null;
  pots: readonly Pot[];
  garden: Garden;
  time: Daytime;
  /** Uid of the friend that we look at. */
  watched: string | null;
}

const paceOf = (friend: Creature): number => friendHeight(friend) * 0.9;

function carryOut(idea: Idea): void {
  const member = castMember(idea.uid);
  const actor = member?.actor();
  switch (idea.do) {
    case 'walk':
      return member?.pilot.go(idea.to);
    case 'look': {
      const { position, scale } = cameraNow;
      return member?.pilot.face(
        idea.at === 'us' ? [position[0] / scale, 0, position[2] / scale] : [idea.at.x, 0, idea.at.z],
      );
    }
    case 'play':
      if (!member?.pilot.walking) actor?.once(idea.clip);
      return;
    case 'hop':
      return actor?.hop();
    case 'hearts':
      return actor?.hearts();
  }
}

/** Who lives here, in the words of garden-life.ts. */
const dwellersOf = (guests: readonly Guest[], { day, part }: Daytime) =>
  guests
    .filter(({ leaves }) => !leaves)
    .map(({ friend }) => ({
      uid: friend.uid,
      sleepy: sleepsAt(part, speciesOf(friend.speciesId), friend.uid, day),
      pace: paceOf(friend),
    }));

export function GardenFriends({ friends, buddy, pots, garden, time, watched }: Props) {
  const calm = useCalm();
  const ground = useRef(garden);
  const [life] = useState<Life>(() => createLife(seeded(`life:${time.day}`), () => ground.current));
  const [guests, setGuests] = useState<Placed[]>(() => {
    const spots = placesFor(
      garden,
      friends.map(({ uid }) => uid),
      buddy,
    );
    const here = atHome(friends);
    life.people(dwellersOf(here, time), spots, buddy);
    return here.map((guest) => {
      const spot = spots.get(guest.friend.uid) ?? 0;
      return { ...guest, home: garden.spots[spot]!, from: null, gate: null, waits: spot < FIRST_ONES };
    });
  });
  const [asleep, setAsleep] = useState<readonly string[]>(() => life.asleep);
  const sprites = useSprites(['zed']);
  // nobody behind the curtain waits for the others: their files are asked for when it opens
  const [opened, setOpened] = useState(false);
  const isOpen = useStore(director.store, ({ phase }) => phase === 'opening' || phase === 'open');
  if (isOpen && !opened) setOpened(true);
  const known = useRef({ guests, pots });
  useEffect(() => {
    known.current.guests = guests;
  }, [guests]);

  useEffect(() => {
    const { guests: before, pots: old } = known.current;
    known.current.pots = pots;
    const seedIn = (list: readonly Pot[], id: number): boolean => Boolean(list.find((pot) => pot.id === id)?.seed);
    const opened = old.filter(({ id }) => seedIn(old, id) && !seedIn(pots, id)).map(({ id }) => id);
    const next = changed(before, friends, opened);
    const stand = new Map(before.map(({ friend: { uid }, home }) => [uid, life.where(uid) ?? home]));
    const uids = next.filter(({ leaves }) => !leaves).map(({ friend }) => friend.uid);
    const front = [...life.spots].find(([, spot]) => spot === FRONT)?.[0];
    const places =
      ground.current === garden
        ? life.spots
        : closestPlaces(garden, new Map([...stand].filter(([uid]) => uids.includes(uid))), front);
    ground.current = garden;
    const spots = placesFor(garden, uids, buddy, places);
    life.people(dwellersOf(next, time), spots, buddy);
    for (const [i, pot] of pots.entries()) if (pot.seed && !seedIn(old, pot.id)) life.clear(garden.pots[i]!);

    setGuests(
      next.map((guest): Placed => {
        const { uid } = guest.friend;
        const others = uids.filter((other) => other !== uid).flatMap((other) => stand.get(other) ?? []);
        const same = before.find(({ friend }) => friend.uid === uid);
        if (same?.leaves === guest.leaves) return { ...same, ...guest };
        const at = stand.get(uid) ?? garden.spots[spots.get(uid) ?? 0]!;
        const gate = calm ? at : gateFor(at, garden, others);
        const side = Math.sign(gate.x - at.x) * 90;
        if (same) return { ...same, ...guest, gate: guest.leaves ? { ...gate, yaw: side } : null };
        const pot = garden.pots[pots.findIndex(({ id }) => id === guest.comes)];
        const home = pot ?? garden.spots[spots.get(uid) ?? 0]!;
        life.arrives(uid, pot ? HATCHED_S : calm ? 1 : away(gate, at) / paceOf(guest.friend) + 2, pot);
        return { ...guest, home, from: pot || calm ? null : { ...gate, yaw: -side }, gate: null, waits: false };
      }),
    );
  }, [friends, pots, garden, buddy, time, life, calm]);

  useEffect(() => life.quiet(calm), [life, calm]);
  useEffect(() => life.watch(watched), [life, watched]);
  useEffect(() => {
    if (!opened) return;
    return loop.onFrame(({ dt }) => {
      for (const idea of life.step(dt)) {
        if (idea.do === 'doze' || idea.do === 'wake') setAsleep(life.asleep);
        else if (idea.do === 'trick') {
          const friend = known.current.guests.find((guest) => guest.friend.uid === idea.uid)?.friend;
          const trick = friend && speciesOf(friend.speciesId)?.trick.id;
          if (trick) castMember(idea.uid)?.actor()?.trick(trick);
        } else carryOut(idea);
      }
    });
  }, [life, opened]);

  return (
    <>
      {guests
        .filter(({ waits }) => waits || opened)
        .map((guest) => (
          <GardenFriend
            key={guest.friend.uid}
            guest={guest}
            sleeps={!guest.leaves && asleep.includes(guest.friend.uid)}
            onGone={(gone) => setGuests((all) => all.filter(({ friend }) => friend.uid !== gone))}
          />
        ))}
      {sprites
        ? guests
            .filter(({ friend, leaves }) => !leaves && asleep.includes(friend.uid))
            .map(({ friend, home }) => {
              const { x, z } = life.where(friend.uid) ?? home;
              return (
                <ViroNode key={`dream-${friend.uid}`} position={[x + 0.08, 0, z]}>
                  <Particles layer={DREAM} file={sprites.zed!} height={friendHeight(friend)} grow={1} endless />
                </ViroNode>
              );
            })
        : null}
    </>
  );
}
