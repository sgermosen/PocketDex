import { useRef, useState } from 'react';
import { NetError } from '../../contracts/services.ts';
import { nav } from '../../nav/index.ts';
import { askForNewPassword, tellAboutLetter } from '../../state/forgotten.ts';
import { useSession } from '../../state/index.ts';
import type { TextFieldHandle } from '../../ui/index.ts';
import { Button, Card, PasswordField, problemText, Together, useText } from '../../ui/index.ts';
import { Leaf, useRoomFor, wait } from './parts.tsx';

export interface PasswordProps {
  back: (() => void) | null;
  /** Refuses with the reason of the server. */
  onTyped(password: string): Promise<void>;
}
/** Another grown-up may do everything that this one may do. So a phone that lies on the table is not enough to invite one. */
export function Password({ back, onTyped }: PasswordProps) {
  const t = useText();
  const { low } = useRoomFor();
  const email = useSession((s) => s.email);
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<{ error: unknown } | null>(null);
  const [busy, setBusy] = useState<'code' | 'letter' | null>(null);
  const field = useRef<TextFieldHandle>(null);
  const isWrong = (error: unknown): boolean => error instanceof NetError && error.code === 'credentials';

  async function send(what: 'code' | 'letter', job: () => Promise<unknown>): Promise<boolean> {
    if (busy) return false;
    setBusy(what);
    setProblem(null);
    try {
      await job();
      return true;
    } catch (error) {
      // after a broken connection nobody types it all again
      if (isWrong(error)) setPassword('');
      setProblem({ error });
      // brings the reason into view
      field.current?.focus();
      return false;
    } finally {
      setBusy(null);
    }
  }
  async function show(): Promise<void> {
    // a pale button would not say what it waits for
    if (!password) return field.current?.focus();
    await send('code', () => onTyped(password));
  }
  async function forgot(address: string): Promise<void> {
    if (!(await send('letter', () => askForNewPassword(address, () => nav.push('pairPhone'))))) return;
    // the next one that is typed here is the new one, and not behind the dots of an old try
    setPassword('');
    await tellAboutLetter(t('pairing.password.sent'));
  }

  return (
    <Leaf
      title={t('pairing.title')}
      back={busy ? wait : back}
      // on a small phone the way to a new password would lie below the edge, just when somebody needs it
      icon={low ? undefined : 'parents'}
      heading={t('pairing.password.title')}
      text={t('pairing.password.text')}
      footer={
        <Button
          label={t('pairing.password.show')}
          icon="sign-code"
          size="big"
          wide
          busy={busy === 'code'}
          onPress={() => void show()}
          testID="pairing-show-code"
        />
      }
      testID="pairing-password"
    >
      <Card>
        <Together>
          <PasswordField
            ref={field}
            kind="current"
            label={t('account.field.passwordAgain')}
            value={password}
            onChange={(text) => {
              setPassword(text);
              if (text) setProblem(null);
            }}
            problem={
              problem
                ? isWrong(problem.error)
                  ? t('account.field.passwordWrong')
                  : problemText(t, problem.error)
                : undefined
            }
            onSubmit={() => void show()}
          />
          {email ? (
            <Button
              label={t('account.login.forgot')}
              icon="sign-mail"
              kind="quiet"
              busy={busy === 'letter'}
              onPress={() => void forgot(email)}
              testID="pairing-forgot"
            />
          ) : null}
        </Together>
      </Card>
    </Leaf>
  );
}
