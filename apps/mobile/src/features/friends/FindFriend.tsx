import type { FriendInfo } from '@game/core';
import { languageOf } from '@game/i18n';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import type { LegalId } from '../../contracts/legal.ts';
import { playFx } from '../../fx/index.ts';
import { LEGAL } from '../../generated/legal.ts';
import { askOnce, nav, openOutside } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { useFriends } from '../../state/people.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  EmptyState,
  feel,
  Icon,
  LegalText,
  Page,
  SPACE,
  TextField,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Outcome } from './friends.ts';
import { mayTryAgain, outcomeOf, readCode, whyNot } from './friends.ts';
import { useSaid } from './parts.tsx';
import { Way } from './Way.tsx';

/** The rules were read once, on this player's way to the first friend. */
const READ = 'seen:rules';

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
  if (role === 'adult' && confirmed === false) return <Unconfirmed />;
  if (!knows) return <Rules />;
  if (found) return <Result {...found} />;
  if (typing) return <Typed busy={busy} note={note} letter={letter} onBack={() => setTyping(false)} clear={clear} />;
  return (
    <Looking
      busy={busy}
      note={note}
      letter={letter}
      onType={() => {
        void askOnce().then((yes) => {
          if (!yes) return;
          clear();
          setTyping(true);
        });
      }}
    />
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

/** Read together, once, before the first friend. */
function Rules() {
  const t = useText();
  const { language } = useTheme();
  const read = (text: LegalId): void => {
    if (nav.has('legal')) nav.push('legal', { text });
  };
  return (
    <Page
      onBack={nav.back}
      backSign="close"
      testID="rules"
      footer={
        <Button
          label={t('friends.find.read')}
          icon="sign-check"
          size="big"
          wide
          onPress={() => useGame.getState().run({ type: 'flag', key: READ, value: 1 })}
          testID="read"
        />
      }
    >
      <LegalText
        blocks={LEGAL[languageOf(language)]['community-rules'].blocks}
        onDocument={read}
        onLink={(url) => void openOutside(url)}
      />
    </Page>
  );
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
    <Page title={t('friends.find.title')} icon="friends" onBack={nav.back} backSign="close" testID="looking">
      <ScanWindow hint={words} onCode={letter} paused={busy} />
      {note?.again ? (
        <Button
          label={t('common.button.tryAgain')}
          icon="sign-again"
          kind="secondary"
          onPress={() => letter(note.again!)}
          testID="again"
        />
      ) : null}
      <View style={styles.rest} />
      <Button label={t('friends.find.grownUpTypes')} icon="parents" kind="quiet" wide onPress={onType} testID="type" />
    </Page>
  );
}

interface TypedProps {
  busy: boolean;
  note: Note | null;
  letter(text: string): void;
  clear(): void;
  onBack(): void;
}
/** For a camera that is broken, and for a grandmother on the telephone. */
function Typed({ busy, note, letter, clear, onBack }: TypedProps) {
  const t = useText();
  const [code, setCode] = useState('');
  const [short, setShort] = useState(false);
  const send = (): void => {
    if (readCode(code)) return letter(code);
    feel.softNo();
    setShort(true);
  };
  const problem = short ? t('friends.find.short') : note?.text;
  return (
    <Page
      title={t('friends.find.title')}
      icon="friends"
      onBack={onBack}
      testID="typing"
      footer={
        <Button
          label={t('friends.find.send')}
          icon="envelope"
          size="big"
          wide
          busy={busy}
          onPress={send}
          testID="send"
        />
      }
    >
      <TextField
        label={t('friends.find.field')}
        hint={t('friends.find.short')}
        problem={problem}
        icon="sign-code"
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setShort(false);
          clear();
        }}
        maxLength={12}
        autoCapitalize="characters"
        autoComplete="off"
        autoFocus
        returnKeyType="send"
        onSubmitEditing={send}
        testID="code"
      />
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
  useSaid(words);

  const made = outcome === 'made';
  const place = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    feel.success();
    if (!made) return;
    const timer = setTimeout(
      () => place.current?.measureInWindow((x, y, w, h) => playFx('hearts', { at: { x: x + w / 2, y: y + h / 2 } })),
      TOGETHER_MS,
    );
    return () => clearTimeout(timer);
  }, [made]);
  return (
    <Page
      title={name}
      onBack={nav.back}
      backSign="close"
      testID={`sent-${outcome}`}
      footer={
        <Button
          label={t('friends.sent.lovely')}
          icon="heart"
          size="big"
          wide
          onPress={() => nav.back()}
          testID="lovely"
        />
      }
    >
      <View style={styles.result}>
        <View ref={place} collapsable={false} style={styles.way}>
          <Way
            from={own}
            to={friend.avatar}
            together={outcome === 'made' || outcome === 'already' || outcome === 'relative'}
            {...(SIGNS[outcome] ? { signs: SIGNS[outcome] } : {})}
          >
            <Icon name="envelope" size={68} />
          </Way>
        </View>
        <Words kind="heading" align="center" accessibilityLiveRegion="polite">
          {words}
        </Words>
      </View>
    </Page>
  );
}
const TOGETHER_MS = 600;

/** A grown-up without a confirmed address cannot sign for anybody. */
function Unconfirmed() {
  const t = useText();
  return (
    <Page title={t('friends.find.title')} icon="friends" onBack={nav.back} backSign="close" testID="unconfirmed">
      <EmptyState
        icon="envelope"
        title={t('problems.emailUnverified')}
        action={{
          label: t('friends.letter'),
          icon: 'parents',
          onPress: () => {
            nav.back();
            nav.push('account', { step: 'manage' });
          },
          testID: 'letter',
        }}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  rest: { flexGrow: 1 },
  result: { flexGrow: 1, justifyContent: 'center', gap: SPACE.large, paddingVertical: SPACE.large },
  way: { alignSelf: 'stretch' },
});
