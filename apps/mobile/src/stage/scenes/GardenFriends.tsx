/** Everybody who lives in the garden, and what they do all day. The ideas come from garden-life.ts, here they are carried out. */
import type { Creature, Pot } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { speciesOf } from '../actors/Creature.tsx';
import { castMember } from '../actors/cast.ts';
import type { Pose2 } from '../actors/pilot.ts';
import { cameraNow } from '../camera/now.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import { useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import { seeded } from '../math.ts';
import { useCalm } from '../use-quality.ts';
import { friendHeight, GardenFriend } from './GardenFriend.tsx';
import type { Guest } from './garden-guests.ts';
import { atHome, changed, sleepsAt } from './garden-guests.ts';
import type { Idea, Life } from './garden-life.ts';
import { createLife } from './garden-life.ts';
import { gateFor, greetingPlace, placesFor, potPlace, SPOTS } from './garden-places.ts';
import type { Daytime } from './use-daytime.ts';

/** The curtain waits for these; the others appear one after the other. */
const FIRST_ONES = 6;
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
  time: Daytime;
  /** Uid of the friend that we look at. */
  watched: string | null;
}
interface Placed extends Guest {
  home: Pose2;
  from: Pose2 | null;
}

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
      pace: friendHeight(friend) * 0.9,
    }));

export function GardenFriends({ friends, buddy, pots, time, watched }: Props) {
  const calm = useCalm();
  const count = useRef(pots.length);
  const [life] = useState<Life>(() => createLife(seeded(`life:${time.day}`), () => count.current));
  const [guests, setGuests] = useState<Placed[]>(() => {
    const spots = placesFor(
      friends.map(({ uid }) => uid),
      buddy,
    );
    const here = atHome(friends);
    life.people(dwellersOf(here, time), spots, buddy);
    return here.map((guest) => ({ ...guest, home: SPOTS[spots.get(guest.friend.uid) ?? 0]!, from: null }));
  });
  const [asleep, setAsleep] = useState<readonly string[]>(() => life.asleep);
  const sprites = useSprites(['zed']);
  const known = useRef({ guests, pots });
  useEffect(() => {
    known.current.guests = guests;
  }, [guests]);

  useEffect(() => {
    count.current = pots.length;
    const { guests: before, pots: old } = known.current;
    known.current.pots = pots;
    const opened = old.filter(({ id, seed }) => seed && !pots.find((pot) => pot.id === id)?.seed).map(({ id }) => id);
    const next = changed(before, friends, opened);
    const uids = next.filter(({ leaves }) => !leaves).map(({ friend }) => friend.uid);
    const spots = placesFor(uids, buddy, life.spots);
    life.people(dwellersOf(next, time), spots, buddy);
    setGuests(
      next.map((guest): Placed => {
        const { uid } = guest.friend;
        const same = before.find(({ friend }) => friend.uid === uid);
        if (same) return { ...same, ...guest };
        const spot = SPOTS[spots.get(uid) ?? 0]!;
        if (typeof guest.comes === 'number') {
          const pot = potPlace(
            pots.findIndex(({ id }) => id === guest.comes),
            pots.length,
          );
          const near = greetingPlace(pots.length);
          life.arrives(uid, 7, near);
          return { ...guest, home: near, from: pot };
        }
        const others = uids.filter((other) => other !== uid).flatMap((other) => life.where(other) ?? []);
        const gate = gateFor(spot, others);
        life.arrives(uid, Math.hypot(gate.x - spot.x, gate.z - spot.z) / (friendHeight(guest.friend) * 0.9) + 2);
        return { ...guest, home: spot, from: { ...gate, yaw: gate.x < 0 ? 90 : -90 } };
      }),
    );
  }, [friends, pots, buddy, time, life]);

  useEffect(() => life.quiet(calm), [life, calm]);
  useEffect(() => life.watch(watched), [life, watched]);
  useEffect(
    () =>
      loop.onFrame(({ dt }) => {
        for (const idea of life.step(dt)) {
          if (idea.do === 'doze' || idea.do === 'wake') setAsleep(life.asleep);
          else if (idea.do === 'trick') {
            const friend = known.current.guests.find((guest) => guest.friend.uid === idea.uid)?.friend;
            const trick = friend && speciesOf(friend.speciesId)?.trick.id;
            if (trick) castMember(idea.uid)?.actor()?.trick(trick);
          } else carryOut(idea);
        }
      }),
    [life],
  );

  return (
    <>
      {guests.map((guest) => {
        const { uid } = guest.friend;
        const at = life.where(uid) ?? guest.home;
        const gate = gateFor(at, []);
        return (
          <GardenFriend
            key={uid}
            guest={guest}
            home={guest.home}
            from={guest.from}
            gate={{ ...gate, yaw: gate.x < 0 ? -90 : 90 }}
            sleeps={asleep.includes(uid)}
            first={SPOTS.indexOf(guest.home) < FIRST_ONES}
            onGone={(gone) => setGuests((all) => all.filter(({ friend }) => friend.uid !== gone))}
          />
        );
      })}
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
