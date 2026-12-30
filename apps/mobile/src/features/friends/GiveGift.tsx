import type { EmoteId, ItemId } from '@game/core';
import { dayKey } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';
import { NetError } from '../../contracts/services.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { sleep } from '../../services/shared/timing.ts';
import { useGame, useSession } from '../../state/index.ts';
import type { Person } from '../../state/people.ts';
import { peopleOf, useFriends } from '../../state/people.ts';
import {
  Button,
  colours,
  Drawn,
  EmptyState,
  feel,
  Icon,
  iconOr,
  Loading,
  Page,
  PeoplePicker,
  problemText,
  SHADOW,
  SPACE,
  useSaid,
  useText,
  Words,
} from '../../ui/index.ts';
import { isLarge } from './friends.ts';
import type { Given } from './gifts.ts';
import { giveTo, hadEnough, limitPerDay, NOTHING_GIVEN } from './gifts.ts';
import { OpenBox } from './OpenBox.tsx';
import { Pictures, Treats } from './Packing.tsx';
import { parcelArt } from './parcel-art.ts';
import { Trouble } from './parts.tsx';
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

type Leaf = 'whom' | 'picture' | 'treat' | 'sent';
const TYING_MS = 750;

function Pages({
  me,
  to,
  people,
  onBack,
  onDone,
  friendsAgain,
}: GiveGiftProps & { people: Person[]; friendsAgain(): void }) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const own = useGame((g) => g.player.profile.avatar);
  const content = useGame((g) => g.content);
  const given = useGiven();
  const page = pageOf(me);

  const only = people.length === 1 ? people[0]!.playerId : null;
  const [who, setWho] = useState<string | null>(to ?? only);
  const person = people.find(({ playerId }) => playerId === who) ?? null;
  const enough = person !== null && hadEnough(given, page, person.playerId);
  const [emote, setEmote] = useState<EmoteId | null>(null);
  const [item, setItem] = useState<ItemId | null>(null);
  const [leaf, setLeaf] = useState<Leaf>(person && !enough ? 'picture' : 'whom');
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const treat = item ? content.itemById.get(item) : undefined;

  const turn = (next: Leaf): void => {
    setNote(null);
    setLeaf(next);
  };
  /** With one person at the table there is nothing to choose on the first page. */
  const isFirst = leaf === 'whom' || (leaf === 'picture' && only !== null && !enough);
  const back = (): void => {
    if (!isFirst) return turn(leaf === 'treat' ? 'picture' : 'whom');
    if (onBack) onBack();
    else nav.back();
  };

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
      useGiven.setState((now) => giveTo(now, page, person.playerId));
      feel.success();
      setLeaf('sent');
    } catch (error) {
      feel.softNo();
      refused(error, person.playerId);
    } finally {
      setSending(false);
    }
  }
  /** Everything that was chosen stays in the box, except what cannot go. */
  function refused(error: unknown, playerId: string): void {
    switch (error instanceof NetError ? error.code : '') {
      case 'dailyCap':
        // the first page says why, and somebody else can be chosen there
        useGiven.setState((now) => giveTo(now, page, playerId));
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
        return setNote(problemText(t, error));
    }
  }

  const question =
    leaf === 'whom'
      ? t('gifts.whom')
      : leaf === 'picture'
        ? t('gifts.picture')
        : leaf === 'treat'
          ? t('gifts.treat')
          : null;
  useSaid(question);

  if (leaf === 'sent' && person) {
    const others = people.some(({ playerId }) => !hadEnough(given, page, playerId));
    return (
      <Sent
        person={person}
        onDone={onDone}
        onAnother={
          others && only === null
            ? () => {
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

  const size = Math.round(isLarge(width) ? Math.min(240, height * 0.21) : Math.max(92, Math.min(170, height * 0.16)));
  const said = enough && leaf === 'whom' ? t('gifts.enough', { count: limitPerDay }) : note;
  return (
    <Page
      title={question ?? ''}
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
      {/* nothing looks out of the box yet, so it moves up and leaves more room for the faces */}
      <View style={[styles.packed, leaf === 'whom' && { marginTop: -size * 0.36 }]}>
        <OpenBox
          colour={own.color}
          to={person?.avatar ?? null}
          emote={emote}
          treat={treat ? iconOr(treat.icon) : null}
          closed={sending}
          size={size}
        />
        {/* its line is there from the beginning, so nothing jumps under a finger */}
        <Words kind="heading" align="center" lines={1} style={styles.word}>
          {leaf === 'whom'
            ? person
              ? t.nickname(person.nickname)
              : ' '
            : leaf === 'picture'
              ? emote
                ? t(`common.emote.${emote}`)
                : ' '
              : (treat?.name ?? ' ')}
        </Words>
      </View>
      {leaf === 'whom' ? (
        <PeoplePicker people={people} value={who} onChange={setWho} label={t('gifts.whom')} testID="whom" />
      ) : leaf === 'picture' ? (
        <Pictures value={emote} onChange={setEmote} />
      ) : (
        <Treats value={item} onChange={setItem} />
      )}
    </Page>
  );
}

function Note({ text }: { text: string }) {
  return (
    <View style={styles.note} accessibilityLiveRegion="polite" testID="note">
      <Icon name="postman" size={40} />
      <Words kind="strong" style={styles.noteWords}>
        {text}
      </Words>
    </View>
  );
}

function Sent({ person, onDone, onAnother }: { person: Person; onDone(): void; onAnother?: (() => void) | undefined }) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  return (
    <Page
      title={t('gifts.title')}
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
        words={t('gifts.onItsWay', { name: t.nickname(person.nickname) })}
        travels={(size) => <Drawn drawing={parcelArt(own.color).whole} size={size * 1.1} />}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  packed: { alignItems: 'center', gap: SPACE.tiny },
  word: { alignSelf: 'stretch' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  noteWords: { flexGrow: 1, flexShrink: 1 },
});
