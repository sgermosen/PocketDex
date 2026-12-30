import type { AvatarLook, GiftInfo } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { HELD_PARCEL } from '../../services/shared/keys.ts';
import { useGame, useSession } from '../../state/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { peopleOf, useFriends } from '../../state/people.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import { EmptyState, helpsToTryAgain, Loading, Page, problemText, useText } from '../../ui/index.ts';
import { GiveGift } from './GiveGift.tsx';
import { GuestLetter } from './GuestLetter.tsx';
import { lyingThere } from './gifts.ts';
import { createHands, handsOf } from './hands.ts';
import { OpenParcel } from './OpenParcel.tsx';

const parcels = createLoaded<readonly GiftInfo[]>([], () => services.net.call('GET /v1/gifts'));
const hands = createHands(
  (id) => useGame.getState().onServer(() => services.net.call('POST /v1/gifts/:id/open', { params: { id } })),
  {
    get: () => services.local.get(HELD_PARCEL),
    set: (kept) => services.local.set(HELD_PARCEL, kept),
    remove: () => services.local.remove(HELD_PARCEL),
  },
);

/** The post: parcels to open first, and a place to pack one. Nobody owes anything for a gift, so nothing here asks for an answer. */
export function GiftsScreen({ params }: { params: Screens['gifts'] }) {
  const t = useText();
  const me = useSession((s) => s.playerId);
  if (me) return <Post me={me} to={params?.to} />;
  return (
    <Page title={t('gifts.title')} icon="gift" onBack={nav.back} backSign="close">
      <GuestLetter />
    </Page>
  );
}

function Post({ me, to }: { me: string; to: string | undefined }) {
  const t = useText();
  const { value, state, error, again } = useLoaded(parcels, 'gift');
  const held = useStore(hands.store, (now) => now);
  useEffect(() => void hands.find(me), [me]);
  const mine = useMemo(() => handsOf(held, me), [held, me]);
  const lying = useMemo(() => lyingThere(value, mine.away), [value, mine.away]);
  /** The drawer was opened. Before that nobody sees a parcel that would have to give way to another one a moment later. */
  const looked = held.owner === me;
  const parcel = looked ? (mine.parcel ?? lying[0]) : undefined;

  const faces = useFaces(me);
  const behind = useMemo(
    () => lying.filter(({ id }) => id !== parcel?.id).map(({ from }) => faces.get(from.playerId) ?? null),
    [lying, parcel?.id, faces],
  );

  /** Somebody packs a parcel now. One that arrives in the meantime waits until this is finished. */
  const [giving, setGiving] = useState(to !== undefined);
  // the list may be from yesterday: only a new answer can say that nothing has arrived
  const old = useRef(value);
  const fresh = value !== old.current;
  const nothing = looked && !parcel && fresh && state === 'ready';
  useEffect(() => {
    if (nothing) setGiving(true);
  }, [nothing]);

  // seen and closed without a word: it does not come a second time
  const seen = mine.state === 'open' ? mine.parcel?.id : undefined;
  useEffect(() => {
    if (!seen) return;
    hands.seen();
    return () => hands.putAway(seen);
  }, [seen]);

  if (giving)
    return (
      <GiveGift
        me={me}
        to={to}
        onBack={parcel ? () => setGiving(false) : undefined}
        onDone={() => (parcel ? setGiving(false) : nav.back())}
      />
    );
  if (parcel)
    return (
      <OpenParcel
        key={parcel.id}
        parcel={parcel}
        sender={faces.get(parcel.from.playerId) ?? null}
        hands={mine}
        behind={behind}
        onShake={() => hands.shake(me, parcel)}
        onDone={() => hands.putAway(parcel.id)}
        onGive={() => setGiving(true)}
      />
    );
  return (
    <Page title={t('gifts.title')} icon="gift" onBack={nav.back} backSign="close">
      {state === 'problem' ? (
        <EmptyState
          large
          icon="postman"
          title={problemText(t, error)}
          {...(helpsToTryAgain(error)
            ? { action: { label: t('common.button.tryAgain'), icon: 'sign-again', onPress: again } }
            : {})}
        />
      ) : (
        <Loading />
      )}
    </Page>
  );
}

/** A parcel brings only the name of its sender. The face is known here: it is somebody from the family or a friend. */
function useFaces(me: string): ReadonlyMap<string, AvatarLook> {
  const family = useSession((s) => s.family);
  const { friends } = useFriends();
  return useMemo(
    () => new Map(peopleOf(family, me, friends).map(({ playerId, avatar }) => [playerId, avatar])),
    [family, me, friends],
  );
}
