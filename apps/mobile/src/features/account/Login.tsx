import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { NetError } from '../../contracts/services.ts';
import { askForNewPassword, tellAboutLetter } from '../../state/forgotten.ts';
import { useGame, useSession } from '../../state/index.ts';
import type { TextFieldHandle } from '../../ui/index.ts';
import {
  Button,
  Card,
  Icon,
  PasswordField,
  problemText,
  SPACE,
  Together,
  tell,
  useText,
  Words,
} from '../../ui/index.ts';
import { emailLooksRight } from './account.ts';
import { Host } from './Doors.tsx';
import { AddressField, Leaf, Note, Paper, useLow } from './parts.tsx';

type Say = 'account.field.emailWrong' | 'account.login.forgotFirst';
/** `say` and no words: the language may change while they stand there. */
type Problem = { at: 'email' | 'password' | 'page'; say: Say | { error: unknown } } | null;

export interface LoginProps {
  back: (() => void) | null;
  /** The session of this phone is over, and its game waits for the same address. */
  again: boolean;
  /** That address, when somebody comes back with a new password for it: that is all that is missing then. */
  address: string | null;
  onRegister(): void;
}
/** Signing in. A guest with friends reads first what happens to them, and the other way stands right there. */
export function Login({ back, again, address, onRegister }: LoginProps) {
  const t = useText();
  const hasFriends = useGame((g) => g.phase === 'playing' && Object.keys(g.player.creatures).length > 0);
  const [email, setEmail] = useState(address ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'login' | 'forgot' | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  /** Stays while they try again: whoever has a typing error loses nothing by it, and whoever has none finds the way on. */
  const [refusedOnce, setRefusedOnce] = useState(false);
  const second = useRef<TextFieldHandle>(null);
  const replaces = hasFriends && !again;
  // on a small phone the only field that is still empty would lie below the edge
  const picture = useLow() && address ? {} : { picture: <Host who="wick" /> };
  const words = problem && (typeof problem.say === 'string' ? t(problem.say) : problemText(t, problem.say.error));

  /** Somebody tries again: what was said about the whole page makes room for the keyboard. */
  const forgive = (): void => setProblem((now) => (now?.at === 'page' ? null : now));

  async function login(): Promise<void> {
    if (busy) return;
    if (!emailLooksRight(email)) return setProblem({ at: 'email', say: 'account.field.emailWrong' });
    if (!password) return second.current?.focus();
    setBusy('login');
    setProblem(null);
    try {
      await useSession.getState().login({ email: email.trim(), password });
      // they stand where they were, as it was said here
      if (address) return;
      // the flags of the account came along, and with them the first screen may have changed: only a question is still seen
      const { nickname } = useGame.getState().player.profile;
      await tell({
        title: t('account.login.doneTitle', { name: t.nickname(nickname) }),
        text: t('account.login.doneText'),
        icon: 'lantern',
        grownUp: true,
      });
    } catch (error) {
      setPassword('');
      // a paused account lets people in: the page about it says the rest
      if (error instanceof NetError && error.code === 'suspended') return;
      const wrong = error instanceof NetError && error.code === 'credentials';
      setProblem({ at: wrong ? 'password' : 'page', say: { error } });
      if (wrong) setRefusedOnce(true);
      // brings the empty field with the reason into view
      if (wrong) second.current?.focus();
    } finally {
      setBusy(null);
    }
  }

  async function forgot(): Promise<void> {
    if (busy) return;
    if (!emailLooksRight(email)) return setProblem({ at: 'email', say: 'account.login.forgotFirst' });
    setBusy('forgot');
    setProblem(null);
    try {
      await askForNewPassword(email.trim());
      setBusy(null);
      // on a small phone everything that this page could say about it would stand outside of the screen
      await tellAboutLetter(t('account.login.forgotSent'));
    } catch (error) {
      setProblem({ at: 'page', say: { error } });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Leaf
      title={t('account.login.title')}
      back={busy ? () => undefined : back}
      {...(replaces ? {} : { ...picture, heading: t('account.login.welcome') })}
      {...(again ? { text: t(address ? 'account.login.newPassword' : 'account.login.sameAddress') } : {})}
      footer={
        <>
          {/* beside the button that was touched: the upper end of the page may be far away */}
          {problem?.at === 'page' ? <Note icon="sign-careful" text={words ?? ''} important /> : null}
          <Button
            label={t('account.login.go')}
            icon="lantern"
            size="big"
            wide
            busy={busy === 'login'}
            onPress={() => void login()}
            testID="account-login"
          />
        </>
      }
    >
      {replaces ? (
        <Card style={styles.replaces}>
          <Icon name="sign-swap" size={34} />
          <Words align="center">{t('account.login.replaces')}</Words>
          <Words align="center" kind="strong">
            {t('account.login.keep')}
          </Words>
          <Button
            label={t('account.login.keepButton')}
            icon="tab-family"
            kind="secondary"
            onPress={onRegister}
            testID="account-instead"
          />
        </Card>
      ) : null}
      <Paper>
        <AddressField
          value={email}
          onChange={(text) => {
            setEmail(text);
            forgive();
          }}
          problem={problem?.at === 'email' && !emailLooksRight(email) ? (words ?? undefined) : undefined}
          onSubmit={() => second.current?.focus()}
        />
        <Together>
          <PasswordField
            ref={second}
            kind="current"
            value={password}
            onChange={(text) => {
              setPassword(text);
              forgive();
            }}
            problem={problem?.at === 'password' && !password ? (words ?? undefined) : undefined}
            onSubmit={() => void login()}
          />
          <Button
            label={t('account.login.forgot')}
            icon="sign-mail"
            kind="quiet"
            busy={busy === 'forgot'}
            onPress={() => void forgot()}
            testID="account-forgot"
          />
          {again && refusedOnce ? <Note icon="sign-info" text={t('account.login.forgotten')} important flat /> : null}
        </Together>
      </Paper>
    </Leaf>
  );
}

const styles = StyleSheet.create({ replaces: { alignItems: 'center', gap: SPACE.small } });
