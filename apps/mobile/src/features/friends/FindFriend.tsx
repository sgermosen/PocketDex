import type { FriendInfo } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { askOnce, nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { useFriends } from '../../state/people.ts';
import type { IconName } from '../../ui/index.ts';
import { Button, EmptyState, FirstMoments, feel, Icon, Page, useSaid, useText } from '../../ui/index.ts';
import type { Outcome } from './friends.ts';
import { mayTryAgain, outcomeOf, readCode, whyNot } from './friends.ts';
import { OtherPhone } from './OtherPhone.tsx';
import { READ, Rules } from './Rules.tsx';
import { TypeCode } from './TypeCode.tsx';
import { UnderWay } from './Way.tsx';

interface Found {
  friend: FriendInfo;
  outcome: Outcome;
}
interface Note {
  text: string;
  /** Nobody has answered. The camera does not report a picture twice that stays in front of it, so a button asks again. */
  again?: string;
}

/** Two families stand side by side, and one phone looks at the other. A code is the only way: there is no search. */
export function FindFriend() {
  const knows = useGame((g) => !!g.player.flags[READ]);
  const role = useSession((s) => s.role);
  const confirmed = useSession((s) => s.emailVerified);
  const [found, setFound] = useState<Found | null>(null);
  const [typing, setTyping] = useState(false);
  const { friends, again } = useFriends();
  const { busy, note, letter, clear } = useLetter(friends, (one) => {
    setFound(one);
    again();
  });

  // the signature of a grown-up counts for the whole family, so we have to know that the letter arrives
  const at =
    role === 'adult' && confirmed === false
      ? 'unconfirmed'
      : !knows
        ? 'rules'
        : found
          ? 'found'
          : typing
            ? 'typing'
            : 'looking';
  const type = (): void => {
    void askOnce().then((yes) => {
      if (!yes) return;
      clear();
      setTyping(true);
    });
  };
  return (
    <>
      {at === 'unconfirmed' ? (
        <Unconfirmed />
      ) : at === 'rules' ? (
        <Rules />
      ) : found ? (
        <Result {...found} />
      ) : typing ? (
        <TypeCode
          busy={busy}
          note={note?.text ?? null}
          letter={letter}
          clear={clear}
          onBack={() => {
            clear();
            setTyping(false);
          }}
        />
      ) : (
        <Looking busy={busy} note={note} letter={letter} onType={type} />
      )}
      {/* these pages take each other's place, and each has a button at the bottom */}
      <FirstMoments key={at} />
    </>
  );
}

/** Sends the question to whoever has this code. */
function useLetter(friends: readonly FriendInfo[], onFound: (found: Found) => void) {
  const t = useText();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const running = useRef(false);

  async function letter(text: string): Promise<void> {
    if (running.current) return;
    const read = readCode(text);
    if (!read || 'family' in read)
      return refuse({ text: t(read ? 'friends.find.familyKey' : 'friends.find.stranger') });
    running.current = true;
    setBusy(true);
    setNote(null);
    try {
      const friend = await services.net.call('POST /v1/friends', { body: { code: read.code } });
      onFound({ friend, outcome: outcomeOf(friend, friends) });
    } catch (error) {
      refuse({ text: whyNot(t, error), ...(mayTryAgain(error) ? { again: read.code } : {}) });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  function refuse(why: Note): void {
    feel.softNo();
    AccessibilityInfo.announceForAccessibility(why.text);
    setNote(why);
  }
  return { busy, note, letter: (text: string) => void letter(text), clear: () => setNote(null) };
}

interface LookingProps {
  busy: boolean;
  note: Note | null;
  letter(text: string): void;
  onType(): void;
}
function Looking({ busy, note, letter, onType }: LookingProps) {
  const t = useText();
  const words = busy ? t('common.network.loading') : (note?.text ?? t('friends.find.hint'));
  useSaid(words);
  return (
    <Page
      title={t('friends.find.title')}
      icon="friends"
      onBack={nav.back}
      backSign="close"
      testID="looking"
      footer={
        // the code was read already, and typing it finds no answer either
        note?.again ? (
          <Button
            label={t('common.button.tryAgain')}
            icon="sign-again"
            kind="secondary"
            wide
            onPress={() => letter(note.again!)}
            testID="again"
          />
        ) : (
          <Button
            label={t('friends.find.grownUpTypes')}
            icon="parents"
            kind="quiet"
            wide
            onPress={onType}
            testID="type"
          />
        )
      }
    >
      <ScanWindow hint={words} onCode={letter} paused={busy} />
      <OtherPhone />
    </Page>
  );
}

/** Who has to say yes now. Nobody is called: the answer simply arrives. */
const SIGNS: Partial<Record<Outcome, readonly [IconName | null, IconName | null]>> = {
  both: ['parents', 'parents'],
  mine: ['parents', 'sign-check'],
  other: ['sign-check', 'parents'],
};

function Result({ friend, outcome }: Found) {
  const t = useText();
  const own = useGame((g) => g.player.profile.avatar);
  const name = t.nickname(friend.nickname);
  const words =
    outcome === 'mine'
      ? t('friends.waiting')
      : outcome === 'both' || outcome === 'other'
        ? t(`friends.sent.${outcome}`)
        : t(`friends.sent.${outcome}`, { name });
  useEffect(() => feel.success(), []);
  return (
    <Page
      title={name}
      onBack={nav.back}
      backSign="close"
      testID={`sent-${outcome}`}
      footer={
        <Button label={t('friends.sent.lovely')} icon="heart" size="big" wide onPress={nav.back} testID="lovely" />
      }
    >
      <UnderWay
        from={own}
        to={friend.avatar}
        words={words}
        name={name}
        together={outcome === 'made' ? 'now' : outcome === 'already' || outcome === 'relative'}
        {...(SIGNS[outcome] ? { signs: SIGNS[outcome] } : {})}
        travels={(size) => <Icon name="envelope" size={size} />}
      />
    </Page>
  );
}

/** A grown-up without a confirmed address cannot sign for anybody. */
function Unconfirmed() {
  const t = useText();
  return (
    <Page title={t('friends.find.title')} icon="friends" onBack={nav.back} backSign="close" testID="unconfirmed">
      <EmptyState
        large
        icon="envelope"
        title={t('problems.emailUnverified')}
        action={{
          label: t('friends.letter'),
          icon: 'parents',
          onPress: () => {
            nav.back();
            nav.push('account', { step: 'manage' });
          },
          testID: 'to-letter',
        }}
      />
    </Page>
  );
}
