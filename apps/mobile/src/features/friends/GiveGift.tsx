import type { EmoteId, ItemId } from '@game/core';
import { dayKey, EMOTES } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';
import { NetError } from '../../contracts/services.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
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
  Plate,
  problemText,
  READING_WIDTH,
  SHADOW,
  SPACE,
  Speaker,
  say,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Given } from './gifts.ts';
import { giveTo, hadEnough, limitPerDay, NOTHING_GIVEN, treatsOf } from './gifts.ts';
import { OpenBox } from './OpenBox.tsx';
import { parcelArt } from './parcel-art.ts';
import { Trouble, useSaid } from './parts.tsx';
import { Way } from './Way.tsx';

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

  if (people.length) return <Packing {...props} people={people} friendsAgain={again} />;
  return (
    <Page title={t('gifts.title')} {...frame}>
      {state === 'loading' ? (
        <Loading />
      ) : state === 'problem' ? (
        <Trouble error={error} again={again} />
      ) : (
        <EmptyState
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

function Packing({
  me,
  to,
  people,
  onBack,
  onDone,
  friendsAgain,
}: GiveGiftProps & { people: Person[]; friendsAgain(): void }) {
  const t = useText();
  const { height } = useWindowDimensions();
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
    try {
      await useGame.getState().onServer(() => services.net.call('POST /v1/gifts', { body }));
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

  const size = Math.round(Math.max(92, Math.min(170, height * 0.16)));
  const said = enough && leaf === 'whom' ? t('gifts.enough', { count: limitPerDay }) : note;
  return (
    <Page
      title={question ?? ''}
      icon="gift"
      onBack={back}
      backSign={isFirst && !onBack ? 'close' : 'back'}
      testID={`give-${leaf}`}
      footer={
        <View style={styles.footer}>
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
        </View>
      }
    >
      <View style={styles.packed}>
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

/** Four side by side on every phone. On a tablet they stay together. */
const ACROSS = 4;
const GAP = 8;
const WIDEST = 480;
function usePlace(): number {
  const { width } = useWindowDimensions();
  const room = Math.min(WIDEST, READING_WIDTH, width - 2 * SPACE.normal);
  return Math.floor((room - (ACROSS - 1) * GAP) / ACROSS);
}

/** All that can be said: there is no chat. Every picture has its own voice. */
function Pictures({ value, onChange }: { value: EmoteId | null; onChange(emote: EmoteId): void }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const place = usePlace();
  const choose = (id: EmoteId): void => {
    services.audio.unlock();
    services.audio.play(`emote-${id}`);
    services.haptics.play('light');
    if (readAloud) say({ text: t(`common.emote.${id}`), language });
    onChange(id);
  };
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={t('gifts.picture')}>
      {EMOTES.map((id) => (
        <Plate
          key={id}
          label={t(`common.emote.${id}`)}
          selected={id === value}
          tick={id === value}
          feeling={null}
          onPress={() => choose(id)}
          style={[styles.plate, { width: place, height: place }]}
          testID={`emote-${id}`}
        >
          <Icon name={`emote-${id}`} size={Math.round(place * 0.7)} />
        </Plate>
      ))}
    </View>
  );
}

/** Whatever tasty is in the bag. A second touch puts it back. */
function Treats({ value, onChange }: { value: ItemId | null; onChange(item: ItemId | null): void }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const place = usePlace();
  const content = useGame((g) => g.content);
  const bag = useGame((g) => g.player.bag);
  const treats = useMemo(() => treatsOf(content, bag), [content, bag]);
  if (!treats.length) return <Speaker text={t('gifts.noTreats')} />;
  return (
    <View style={styles.grid} accessibilityLabel={t('gifts.treat')}>
      {treats.map(({ item, count }) => (
        <Plate
          key={item.id}
          role="checkbox"
          label={t('gifts.treatCount', { treat: item.name, count })}
          selected={item.id === value}
          tick={item.id === value}
          onPress={() => {
            const chosen = item.id !== value;
            if (chosen && readAloud) say({ text: item.name, language });
            onChange(chosen ? item.id : null);
          }}
          style={[styles.plate, { width: place, height: place }]}
          testID={`treat-${item.id}`}
        >
          <Icon name={iconOr(item.icon)} size={Math.round(place * 0.62)} />
          <View style={styles.count}>
            <Words kind="label" lines={1}>
              {t.number(count)}
            </Words>
          </View>
        </Plate>
      ))}
    </View>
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
  const words = t('gifts.onItsWay', { name: t.nickname(person.nickname) });
  useSaid(words);
  return (
    <Page
      title={t('gifts.title')}
      icon="gift"
      onBack={nav.back}
      backSign="close"
      testID="gift-sent"
      footer={
        <View style={styles.footer}>
          <Button label={t('gifts.lovely')} icon="heart" size="big" wide onPress={onDone} testID="lovely" />
          {onAnother ? (
            <Button label={t('gifts.another')} icon="gift" kind="quiet" wide onPress={onAnother} testID="another" />
          ) : null}
        </View>
      }
    >
      <View style={styles.sent}>
        <Way from={own} to={person.avatar}>
          <Drawn drawing={parcelArt(own.color).whole} size={76} />
        </Way>
        <Words kind="title" align="center" accessibilityLiveRegion="polite">
          {words}
        </Words>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  footer: { gap: SPACE.small },
  packed: { alignItems: 'center', gap: SPACE.tiny },
  word: { alignSelf: 'stretch' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: WIDEST,
    gap: GAP,
  },
  plate: { flexGrow: 0 },
  count: {
    position: 'absolute',
    right: 4,
    bottom: 3,
    minWidth: 26,
    paddingHorizontal: 5,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
  },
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
  sent: { flexGrow: 1, justifyContent: 'center', gap: SPACE.large, paddingVertical: SPACE.large },
});
