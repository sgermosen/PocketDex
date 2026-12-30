import type { EmoteId, ItemId } from '@game/core';
import { dayKey } from '@game/core';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { create } from 'zustand';
import { NetError } from '../../contracts/services.ts';
import { nav, useWayBack } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { sleep } from '../../services/shared/timing.ts';
import { useGame, useSession } from '../../state/index.ts';
import type { Person } from '../../state/people.ts';
import { peopleOf, useFriends } from '../../state/people.ts';
import {
  Button,
  Drawn,
  EmptyState,
  FirstMoments,
  feel,
  iconOr,
  Loading,
  Note,
  Page,
  PeoplePicker,
  problemText,
  SPACE,
  Trouble,
  useFreeWindow,
  useSaid,
  useText,
  Words,
} from '../../ui/index.ts';
import { isLarge, isLow, mayTryAgain } from './friends.ts';
import type { Given } from './gifts.ts';
import { giveTo, hadEnough, limitPerDay, NOTHING_GIVEN, treatsOf } from './gifts.ts';
import { OpenBox } from './OpenBox.tsx';
import { Pictures, Treats } from './Packing.tsx';
import { parcelArt } from './parcel-art.ts';
import { UnderWay } from './Way.tsx';

const useGiven = create<Given>(() => NOTHING_GIVEN);
/** One page of the notebook for each player and day. */
const pageOf = (playerId: string): string =>
  `${playerId} ${dayKey({ now: services.clock.now(), tz: services.clock.tz() })}`;

export interface GiveGiftProps {
  me: string;
  /** Somebody was chosen on the screen before. */
  to?: string | undefined;
  /** Where the first page leads back to. Left out: the sheet closes. */
  onBack?: (() => void) | undefined;
  /** The parcel is on its way, and nobody wants to pack another one. */
  onDone(): void;
}

/** For whom, which picture, which treat: three little pages, and the parcel on top of them fills up. */
export function GiveGift(props: GiveGiftProps) {
  const t = useText();
  const family = useSession((s) => s.family);
  const { friends, state, error, again } = useFriends();
  const { me, onBack } = props;
  const people = useMemo(() => peopleOf(family, me, friends), [family, me, friends]);
  const back = onBack ?? nav.back;
  const frame = { icon: 'gift', onBack: back, backSign: onBack ? 'back' : 'close' } as const;
  useWayBack(people.length ? null : back);

  if (people.length) return <Pages {...props} people={people} friendsAgain={again} />;
  return (
    <Page title={t('gifts.title')} {...frame}>
      {state === 'loading' ? (
        <Loading />
      ) : state === 'problem' ? (
        <Trouble error={error} again={again} />
      ) : (
        <EmptyState
          large
          icon="friends"
          title={t('gifts.nobody')}
          action={{
            label: t('gifts.toFriends'),
            icon: 'friends',
            onPress: () => {
              nav.back();
              nav.push('friends');
            },
            testID: 'to-friends',
          }}
        />
      )}
    </Page>
  );
}

type Leaf = 'whom' | 'picture' | 'treat';
const TYING_MS = 750;
/** Holds its line open, so that nothing jumps under a finger. A common space alone has no height in a browser. */
const NO_WORD_YET = '\u00a0';

function Pages({
  me,
  to,
  people,
  onBack,
  onDone,
  friendsAgain,
}: GiveGiftProps & { people: Person[]; friendsAgain(): void }) {
  const t = useText();
  const { width, height } = useFreeWindow();
  const own = useGame((g) => g.player.profile.avatar);
  const content = useGame((g) => g.content);
  const bag = useGame((g) => g.player.bag);
  const given = useGiven();
  const page = pageOf(me);

  const only = people.length === 1 ? people[0]!.playerId : null;
  const [who, setWho] = useState<string | null>(to ?? only);
  const person = people.find(({ playerId }) => playerId === who) ?? null;
  const enough = person !== null && hadEnough(given, page, person.playerId);
  const [emote, setEmote] = useState<EmoteId | null>(null);
  const [item, setItem] = useState<ItemId | null>(null);
  const [turned, setLeaf] = useState<Leaf>(person && !enough ? 'picture' : 'whom');
  /** A friendship may end while its parcel is packed. Then nobody is chosen any more, and only the first page can go on from there. */
  const leaf = person ? turned : 'whom';
  const [sent, setSent] = useState<Person | null>(null);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** Nobody has answered when a parcel was sent to this one. It may be there all the same. */
  const unclear = useRef<string | null>(null);
  const treat = item ? content.itemById.get(item) : undefined;

  const turn = (next: Leaf): void => {
    setNote(null);
    setLeaf(next);
  };
  /** Whoever has gone leaves an empty label, and the only one who is left is chosen by itself. The page stays, so that everybody sees for whom it is now. */
  const choose = (playerId: string): void => {
    setWho(playerId);
    setLeaf('whom');
  };
  /** With one person at the table there is nothing to choose on the first page. */
  const isFirst = leaf === 'whom' || (leaf === 'picture' && only !== null && !enough);
  const back = (): void => {
    if (!isFirst) return turn(leaf === 'treat' ? 'picture' : 'whom');
    if (onBack) onBack();
    else nav.back();
  };
  useWayBack(sent ? null : back);

  async function send(): Promise<void> {
    if (!person || !emote || sending) return;
    setSending(true);
    setNote(null);
    const body = { to: person.playerId, emote, ...(item ? { item } : {}) };
    services.audio.play('page-turn');
    try {
      await Promise.all([
        useGame.getState().onServer(() => services.net.call('POST /v1/gifts', { body })),
        // a fast answer would take away the moment in which the bow is tied
        sleep(TYING_MS),
      ]);
      arrived(person);
    } catch (error) {
      refused(error, person);
    } finally {
      setSending(false);
    }
  }
  function arrived(to: Person): void {
    useGiven.setState((now) => giveTo(now, page, to.playerId));
    feel.success();
    setSent(to);
  }
  /** Everything that was chosen stays in the box, except what cannot go. */
  function refused(error: unknown, to: Person): void {
    const code = error instanceof NetError ? error.code : '';
    // the first one was not lost, only the answer to it. "One a day" would be a no to something that has worked
    if (code === 'dailyCap' && unclear.current === to.playerId) return arrived(to);
    feel.softNo();
    switch (code) {
      case 'dailyCap':
        // the first page says why, and somebody else can be chosen there
        useGiven.setState((now) => giveTo(now, page, to.playerId));
        return setLeaf('whom');
      case 'notEnoughItems':
        setItem(null);
        return setNote(t('gifts.eaten'));
      case 'notFound':
      case 'notReady':
        setWho(null);
        setLeaf('whom');
        friendsAgain();
        return setNote(t('gifts.notThere'));
      default:
        if (mayTryAgain(error)) unclear.current = to.playerId;
        return setNote(problemText(t, error));
    }
  }

  const question = leaf === 'whom' ? t('gifts.whom') : leaf === 'picture' ? t('gifts.picture') : t('gifts.treat');
  const said = enough && leaf === 'whom' ? t('gifts.enough', { count: limitPerDay }) : note;
  // without a treat in the bag somebody says so on that page, and nobody asks for one
  const asks = !sent && (leaf !== 'treat' || treatsOf(content, bag).length > 0);
  useSaid(asks ? question : null);
  // after the question, so that it is the one who speaks when both are new
  useSaid(sent ? null : said);

  if (sent) {
    const others = people.some(({ playerId }) => !hadEnough(given, page, playerId));
    return (
      <Sent
        person={sent}
        onDone={onDone}
        onAnother={
          others && only === null
            ? () => {
                setSent(null);
                setWho(null);
                setEmote(null);
                setItem(null);
                turn('whom');
              }
            : undefined
        }
      />
    );
  }

  // on a low phone the box leaves its room to what can be chosen
  const size = Math.round(
    isLarge(width) ? Math.min(240, height * 0.21) : Math.max(72, Math.min(170, height * 0.28 - 87)),
  );
  // while nothing looks out of the box it moves up and leaves more room for the faces. On a low phone the last row of pictures needs a little of it
  const up = leaf === 'whom' && !emote ? size * 0.36 : isLow(height) ? SPACE.small : 0;
  return (
    <>
      <Page
        title={question}
        icon="gift"
        onBack={back}
        backSign={isFirst && !onBack ? 'close' : 'back'}
        testID={`give-${leaf}`}
        footer={
          <>
            {said ? <Note text={said} /> : null}
            {leaf === 'treat' ? (
              <Button
                label={treat ? t('gifts.send') : t('gifts.onlyPicture')}
                picture={<Drawn drawing={parcelArt(own.color).whole} size={44} />}
                size="big"
                wide
                busy={sending}
                onPress={() => void send()}
                testID="send"
              />
            ) : enough && leaf === 'whom' ? null : (
              <Button
                label={t('common.button.next')}
                icon="sign-next"
                size="big"
                wide
                disabled={leaf === 'whom' ? !person : !emote}
                onPress={() => turn(leaf === 'whom' ? 'picture' : 'treat')}
                testID="next"
              />
            )}
          </>
        }
      >
        {/* the ear hears what is chosen from the faces and pictures */}
        <View style={[styles.packed, { marginTop: -up }]} aria-hidden>
          <OpenBox
            colour={own.color}
            to={person?.avatar ?? null}
            emote={emote}
            treat={treat ? iconOr(treat.icon) : null}
            closed={sending}
            size={size}
          />
          <Words kind="heading" align="center" lines={1} style={styles.word}>
            {leaf === 'whom'
              ? person
                ? t.nickname(person.nickname)
                : NO_WORD_YET
              : leaf === 'picture'
                ? emote
                  ? t(`common.emote.${emote}`)
                  : NO_WORD_YET
                : (treat?.name ?? NO_WORD_YET)}
          </Words>
        </View>
        {leaf === 'whom' ? (
          <PeoplePicker people={people} value={who} onChange={choose} label={t('gifts.whom')} testID="whom" />
        ) : leaf === 'picture' ? (
          <Pictures value={emote} onChange={setEmote} />
        ) : (
          <Treats value={item} onChange={setItem} />
        )}
      </Page>
      {/* "Only the picture" lies where "Next" was: the second touch of a quick finger would send the parcel */}
      <FirstMoments key={leaf} />
    </>
  );
}

function Sent({ person, onDone, onAnother }: { person: Person; onDone(): void; onAnother?: (() => void) | undefined }) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  const name = t.nickname(person.nickname);
  return (
    <>
      <Page
        // a screen reader begins here: "Gifts" would sound as if nothing had happened
        title={t('gifts.send')}
        icon="gift"
        onBack={nav.back}
        backSign="close"
        testID="gift-sent"
        footer={
          <>
            <Button label={t('gifts.lovely')} icon="heart" size="big" wide onPress={onDone} testID="lovely" />
            {onAnother ? (
              <Button label={t('gifts.another')} icon="gift" kind="quiet" wide onPress={onAnother} testID="another" />
            ) : null}
          </>
        }
      >
        <UnderWay
          from={own}
          to={person.avatar}
          words={t('gifts.onItsWay', { name })}
          name={name}
          travels={(size) => <Drawn drawing={parcelArt(own.color).whole} size={size * 1.1} />}
        />
      </Page>
      {/* whoever touches "Off it goes!" again and again still sees it go */}
      <FirstMoments />
    </>
  );
}

const styles = StyleSheet.create({
  // where it moves up it lies over the way back, and a touch has to go through it
  packed: { alignItems: 'center', gap: SPACE.tiny, pointerEvents: 'none' },
  word: { alignSelf: 'stretch' },
});
