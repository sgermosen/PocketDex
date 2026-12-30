/** Everybody who lives in the garden, and what they do all day. The ideas come from garden-life.ts, here they are carried out. */
import type { Creature, Pot } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { speciesOf } from '../actors/Creature.tsx';
import { castMember } from '../actors/cast.ts';
import { rig } from '../camera/rig.ts';
import { director } from '../director.ts';
import { useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import { seeded } from '../math.ts';
import { useCalm } from '../use-quality.ts';
import type { Placed } from './GardenFriend.tsx';
import { friendHeight, friendWidth, GardenFriend } from './GardenFriend.tsx';
import type { Guest } from './garden-guests.ts';
import { atHome, changed, sleepsAt } from './garden-guests.ts';
import type { Idea, Life } from './garden-life.ts';
import { createLife } from './garden-life.ts';
import type { Garden } from './garden-places.ts';
import { away, closestPlaces, FRONT, glance, placesFor } from './garden-places.ts';
import { elbowOf, gateFor } from './garden-ways.ts';
import type { Daytime } from './use-daytime.ts';

/** The curtain waits for these; the others appear one after the other. */
const FIRST_ONES = 6;
/** So long a new friend stands in its pot, and everybody can see where it came from. */
const HATCHED_S = 5;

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

/** Whoever we look at from close by turns only a little: its face is the picture. */
const STAR_ASIDE = 25;

function carryOut(idea: Idea, watched: string | null): void {
  const member = castMember(idea.uid);
  const actor = member?.actor();
  switch (idea.do) {
    case 'walk':
      return member?.pilot.go(idea.to);
    case 'look': {
      if (!member) return;
      const us = rig.stand;
      const aside = idea.uid === watched ? STAR_ASIDE : undefined;
      const { x, z } = idea.at === 'us' ? us : glance(member.pilot.at, idea.at, us, aside);
      return member.pilot.face([x, 0, z]);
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
      wide: elbowOf(friendWidth(friend)),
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
  const letter = useSprites(['zed'])?.zed;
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
    const dwellers = dwellersOf(next, time);
    const uids = dwellers.map(({ uid }) => uid);
    const front = [...life.spots].find(([, spot]) => spot === FRONT)?.[0];
    const places =
      ground.current === garden
        ? life.spots
        : closestPlaces(garden, new Map([...stand].filter(([uid]) => uids.includes(uid))), front);
    ground.current = garden;
    const spots = placesFor(garden, uids, buddy, places);
    life.people(dwellers, spots, buddy);
    for (const [i, pot] of pots.entries()) if (pot.seed && !seedIn(old, pot.id)) life.clear(garden.pots[i]!);

    setGuests(
      next.map((guest): Placed => {
        const { uid } = guest.friend;
        const others = dwellers.flatMap((other) => {
          const at = other.uid === uid ? undefined : stand.get(other.uid);
          return at ? [{ ...at, wide: other.wide }] : [];
        });
        const same = before.find(({ friend }) => friend.uid === uid);
        if (same?.leaves === guest.leaves) return { ...same, ...guest };
        const at = stand.get(uid) ?? garden.spots[spots.get(uid) ?? 0]!;
        const gate = calm ? at : gateFor({ ...at, wide: elbowOf(friendWidth(guest.friend)) }, garden, others);
        const side = Math.sign(gate.x - at.x) * 90;
        if (same && guest.leaves) return { ...same, ...guest, gate: { ...gate, yaw: side } };
        const pot = same ? undefined : garden.pots[pots.findIndex(({ id }) => id === guest.comes)];
        const home = pot ?? garden.spots[spots.get(uid) ?? 0]!;
        life.arrives(uid, pot ? HATCHED_S : calm ? 1 : away(gate, at) / paceOf(guest.friend) + 2, pot);
        // it was on its way out, and may stay after all
        if (same) return { ...same, ...guest, home, gate: null };
        return { ...guest, home, from: pot || calm ? null : { ...gate, yaw: -side }, gate: null, waits: false };
      }),
    );
  }, [friends, pots, garden, buddy, time, life, calm]);

  useEffect(() => life.quiet(calm), [life, calm]);
  useEffect(() => life.watch(watched), [life, watched]);
  useEffect(() => {
    if (!opened) return;
    // whoever we look at follows us with its eyes, until it has something else to look at for a moment
    let looksAtUs = true;
    return loop.onFrame(({ dt }) => {
      if (watched && looksAtUs) carryOut({ uid: watched, do: 'look', at: 'us' }, watched);
      for (const idea of life.step(dt)) {
        if (idea.uid === watched && idea.do === 'look') looksAtUs = idea.at === 'us';
        if (idea.do === 'doze' || idea.do === 'wake') setAsleep(life.asleep);
        else if (idea.do === 'trick') {
          const friend = known.current.guests.find((guest) => guest.friend.uid === idea.uid)?.friend;
          const trick = friend && speciesOf(friend.speciesId)?.trick.id;
          if (trick) castMember(idea.uid)?.actor()?.trick(trick);
        } else carryOut(idea, watched);
      }
    });
  }, [life, opened, watched]);

  const forget = (uid: string): void => setGuests((all) => all.filter(({ friend }) => friend.uid !== uid));
  return guests
    .filter(({ waits }) => waits || opened)
    .map((guest) => {
      const { uid } = guest.friend;
      return (
        <GardenFriend
          key={uid}
          guest={guest}
          sleeps={!guest.leaves && asleep.includes(uid) ? (life.where(uid) ?? guest.home) : null}
          letter={letter}
          onGone={forget}
        />
      );
    });
}
