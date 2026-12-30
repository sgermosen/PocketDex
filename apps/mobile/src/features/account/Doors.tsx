/** The pages that only show the way: for a guest, for the phone of a child, and for a phone that is not connected yet or not any more. */
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { playOnHere } from '../../state/play-on.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  CharacterPortrait,
  Icon,
  KeeperMedallion,
  Loading,
  SPACE,
  Trouble,
  useText,
  Words,
} from '../../ui/index.ts';
import type { Step } from './account.ts';
import { forgetGuest, signOut } from './leaving.ts';
import { Leaf, useLow } from './parts.tsx';

interface WayProps {
  icon: IconName;
  title: string;
  text: string;
  onPress(): void;
  testID: string;
}
const Way = ({ icon, title, text, onPress, testID }: WayProps) => (
  <Card label={`${title}. ${text}`} onPress={onPress} style={styles.way} testID={testID}>
    <Icon name={icon} size={52} />
    <View style={styles.words}>
      <Words kind="heading">{title}</Words>
      <Words kind="label" color="soft">
        {text}
      </Words>
    </View>
  </Card>
);

/** Somebody from the story stands at the door, so that a page about addresses is still a page of this game. */
export function Host({ who }: { who: 'nana' | 'wick' }) {
  const t = useText();
  const low = useLow();
  return (
    <View style={styles.me}>
      <CharacterPortrait speaker={who} face="happy" size={low ? 92 : 132} label={t(`common.cast.${who}`)} />
    </View>
  );
}

/** A guest: three ways in, and a small one out. */
export function Choose({ onStep }: { onStep(step: Step): void }) {
  const t = useText();
  const playing = useGame((g) => g.phase === 'playing');
  return (
    <Leaf
      title={t('account.title')}
      back={null}
      picture={<Host who="nana" />}
      middle
      heading={t('account.choose.title')}
      text={t('account.choose.text')}
    >
      <Way
        icon="tab-family"
        title={t('account.choose.make')}
        text={t('account.choose.makeText')}
        onPress={() => onStep('register')}
        testID="account-make"
      />
      <Way
        icon="lantern"
        title={t('account.choose.have')}
        text={t('account.choose.haveText')}
        onPress={() => onStep('login')}
        testID="account-have"
      />
      {nav.has('joinFamily') ? (
        <Way
          icon="phone-pair"
          title={t('account.choose.join')}
          text={t('account.choose.joinText')}
          onPress={() => nav.push('joinFamily')}
          testID="account-join"
        />
      ) : null}
      {playing ? (
        <Button
          label={t('account.choose.forget')}
          icon="sign-trash"
          kind="quiet"
          onPress={() => void forgetGuest()}
          style={styles.last}
          testID="account-forget"
        />
      ) : null}
    </Leaf>
  );
}

/** Who sits in front of this phone, big enough to be recognised by somebody who cannot read. named: the words below it say who that is. */
function Me({ named = false }: { named?: boolean }) {
  const t = useText();
  const { avatar, nickname } = useGame((g) => g.player.profile);
  const low = useLow();
  const name = t.nickname(nickname);
  return (
    <View style={styles.me}>
      <KeeperMedallion avatar={avatar} size={low ? 104 : 148} label={named ? '' : name} />
    </View>
  );
}

/** The phone of a child: who plays here, and the way off the table. Everything else is on the phones of the grown-ups. */
export function Child() {
  const t = useText();
  const { nickname } = useGame((g) => g.player.profile);
  return (
    <Leaf
      title={t('account.kid.title')}
      back={null}
      picture={<Me named />}
      middle
      heading={t.nickname(nickname)}
      text={t('account.kid.text')}
    >
      <Button
        label={t('account.kid.leave')}
        icon="phone-pair"
        kind="secondary"
        onPress={() => void signOut()}
        style={styles.last}
        testID="account-sign-out"
      />
    </Leaf>
  );
}

/** Somebody has just signed in, and the server has not said yet who belongs to them. */
export function Arriving() {
  const t = useText();
  const [error, setError] = useState<unknown>(null);
  const ask = useCallback((): void => {
    setError(null);
    useSession.getState().refresh().catch(setError);
  }, []);
  useEffect(ask, [ask]);
  return (
    <Leaf title={t('account.title')} back={null} middle>
      {error ? <Trouble error={error} again={ask} /> : <Loading />}
    </Leaf>
  );
}

/** The server does not know this phone any more. The game is still on it, and that comes first. */
export function Again({ onLogin }: { onLogin(): void }) {
  const t = useText();
  const kid = useSession((s) => s.role === 'kid');
  return (
    <Leaf
      title={t('account.title')}
      back={null}
      picture={<Me />}
      middle
      heading={t('account.again.title')}
      text={t('account.again.text')}
      footer={
        <>
          {!kid ? (
            <Button
              label={t('account.again.signIn')}
              icon="lantern"
              size="big"
              wide
              onPress={onLogin}
              testID="account-again"
            />
          ) : nav.has('joinFamily') ? (
            <Button
              label={t('account.again.join')}
              icon="phone-pair"
              size="big"
              wide
              onPress={() => nav.push('joinFamily')}
              testID="account-join"
            />
          ) : null}
          <Button
            label={t('account.again.playOn')}
            icon="walk"
            kind="quiet"
            onPress={() => void playOnHere()}
            testID="account-play-on"
          />
        </>
      }
    >
      <Words align="center" kind="strong">
        {t(kid ? 'account.again.kid' : 'account.again.adult')}
      </Words>
    </Leaf>
  );
}

const styles = StyleSheet.create({
  way: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
  last: { marginTop: SPACE.normal },
  me: { alignItems: 'center' },
});
