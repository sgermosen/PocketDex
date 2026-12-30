import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useSession } from '../../state/index.ts';
import { Button, Card, feel, Icon, problemText, SPACE, toast, useText, Words } from '../../ui/index.ts';
import { Leaf, Note } from './parts.tsx';

/** The first letter is on its way. Its link opens in the browser, so the app asks whenever somebody comes back from there. */
export function Letter({ back, onManage }: { back: (() => void) | null; onManage(): void }) {
  const t = useText();
  const inFront = useInFront();
  const email = useSession((s) => s.email);
  const [busy, setBusy] = useState<'look' | 'send' | null>(null);
  const [note, setNote] = useState<'sent' | 'notYet' | { error: unknown } | null>(null);
  const latest = useRef(t);
  latest.current = t;

  /** true = confirmed. The page about the account takes the place of this one by itself. */
  const look = useCallback(async (): Promise<boolean> => {
    await useSession.getState().refresh();
    const { emailVerified } = useSession.getState();
    if (emailVerified) {
      feel.success();
      toast({ text: latest.current('account.letter.done'), icon: 'envelope', key: 'letter' });
    }
    return emailVerified;
  }, []);
  useEffect(() => {
    if (!inFront) return;
    // nobody has asked for it, so nobody hears when it did not work
    const quietly = (): void => void look().catch(() => undefined);
    // somebody may have opened it on another machine, long before they came to this page
    quietly();
    return watchForeground((here) => {
      if (here) quietly();
    });
  }, [inFront, look]);

  async function attempt(what: 'look' | 'send', work: () => Promise<'sent' | 'notYet' | null>): Promise<void> {
    setBusy(what);
    setNote(null);
    try {
      setNote(await work());
    } catch (error) {
      setNote({ error });
    } finally {
      setBusy(null);
    }
  }
  const opened = (): Promise<void> => attempt('look', async () => ((await look()) ? null : 'notYet'));
  const again = (): Promise<void> =>
    attempt('send', async () => {
      await services.net.call('POST /v1/account/verification');
      return 'sent';
    });

  return (
    <Leaf
      title={t('account.title')}
      back={back}
      icon="envelope"
      middle
      heading={t('account.letter.title')}
      text={email ? t('account.letter.textTo', { email }) : t('account.letter.text')}
      footer={
        <Button
          label={t('account.letter.opened')}
          icon="sign-check"
          size="big"
          wide
          busy={busy === 'look'}
          disabled={busy === 'send'}
          onPress={() => void opened()}
          testID="account-opened"
        />
      }
    >
      {note ? (
        <Note
          icon={note === 'sent' ? 'envelope' : 'sign-info'}
          text={typeof note === 'string' ? t(`account.letter.${note}`) : problemText(t, note.error)}
          important
        />
      ) : null}
      <Button
        label={t('account.letter.again')}
        icon="sign-mail"
        kind="secondary"
        busy={busy === 'send'}
        disabled={busy === 'look'}
        onPress={() => void again()}
        testID="account-letter-again"
      />
      <Card style={styles.waits}>
        <Icon name="friends" size={48} />
        <View style={styles.words}>
          <Words kind="heading">{t('account.letter.waits')}</Words>
          <Words>{t('account.letter.waitsText')}</Words>
        </View>
      </Card>
      <Words kind="label" color="soft" align="center">
        {t('account.letter.forgets')}
      </Words>
      <Button label={t('account.letter.more')} icon="account" kind="quiet" onPress={onManage} testID="account-more" />
    </Leaf>
  );
}

const styles = StyleSheet.create({
  waits: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: SPACE.tiny },
});
