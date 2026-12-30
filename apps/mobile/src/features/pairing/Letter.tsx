import { useCallback, useEffect, useRef, useState } from 'react';
import { useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useSession } from '../../state/index.ts';
import { Button, feel, problemText, toast, useText } from '../../ui/index.ts';
import { Leaf, Note, useRoomFor } from './parts.tsx';

/**
 * Nobody can say yes for a child before we know that the letters arrive. The link opens in the browser, so the app asks whenever somebody comes
 * back from there. As soon as the address is confirmed, the next page takes the place of this one by itself.
 */
export function Letter() {
  const t = useText();
  const inFront = useInFront();
  const { low } = useRoomFor();
  const email = useSession((s) => s.email);
  const [busy, setBusy] = useState<'look' | 'send' | null>(null);
  const [note, setNote] = useState<'sent' | 'notYet' | { error: unknown } | null>(null);
  const latest = useRef(t);
  latest.current = t;

  /** true = confirmed. */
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
    const quietly = (): void => void look().catch(() => undefined);
    // the link may have been opened long ago, on another phone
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
      title={t('pairing.title')}
      back={null}
      // a small phone has no room for the picture, a note and the way to another letter
      icon={low && note ? undefined : 'envelope'}
      heading={t('pairing.letter.title')}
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
          testID="pairing-opened"
        />
      }
      testID="pairing-letter"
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
        testID="pairing-letter-again"
      />
    </Leaf>
  );
}
