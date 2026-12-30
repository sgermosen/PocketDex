import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { NetError } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import type { TextFieldHandle } from '../../ui/index.ts';
import { Button, Card, Icon, problemText, SPACE, tell, useText, Words } from '../../ui/index.ts';
import { emailLooksRight } from './account.ts';
import { Host } from './Doors.tsx';
import { AddressField, Leaf, Note, Paper, PasswordField } from './parts.tsx';

type Say = 'account.field.emailWrong' | 'account.login.forgotFirst';
/** `say` and no words: the language may change while they stand there. */
type Problem = { at: 'email' | 'password' | 'page'; say: Say | { error: unknown } } | null;

export interface LoginProps {
  back: (() => void) | null;
  /** The session of this phone is over, and its game waits for the same address. */
  again: boolean;
  onRegister(): void;
}
/** Signing in. A guest with friends reads first what happens to them, and the other way stands right there. */
export function Login({ back, again, onRegister }: LoginProps) {
  const t = useText();
  const hasFriends = useGame((g) => g.phase === 'playing' && Object.keys(g.player.creatures).length > 0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'login' | 'forgot' | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [sent, setSent] = useState(false);
  const second = useRef<TextFieldHandle>(null);
  const replaces = hasFriends && !again;
  const words = problem && (typeof problem.say === 'string' ? t(problem.say) : problemText(t, problem.say.error));

  async function login(): Promise<void> {
    if (busy) return;
    setSent(false);
    if (!emailLooksRight(email)) return setProblem({ at: 'email', say: 'account.field.emailWrong' });
    if (!password) return second.current?.focus();
    setBusy('login');
    setProblem(null);
    try {
      await useSession.getState().login({ email: email.trim(), password });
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
      setProblem({
        at: error instanceof NetError && error.code === 'credentials' ? 'password' : 'page',
        say: { error },
      });
    } finally {
      setBusy(null);
    }
  }

  async function forgot(): Promise<void> {
    if (busy) return;
    setSent(false);
    if (!emailLooksRight(email)) return setProblem({ at: 'email', say: 'account.login.forgotFirst' });
    setBusy('forgot');
    setProblem(null);
    try {
      await services.net.call('POST /v1/auth/forgot', { body: { email: email.trim() } });
      setSent(true);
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
      {...(replaces ? {} : { picture: <Host who="wick" />, heading: t('account.login.welcome') })}
      {...(again ? { text: t('account.login.sameAddress') } : {})}
      footer={
        <Button
          label={t('account.login.go')}
          icon="lantern"
          size="big"
          wide
          busy={busy === 'login'}
          onPress={() => void login()}
          testID="account-login"
        />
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
      {problem?.at === 'page' ? <Note icon="sign-careful" text={words ?? ''} important /> : null}
      {sent ? <Note icon="envelope" text={t('account.login.forgotSent')} important /> : null}
      <Paper>
        <AddressField
          value={email}
          onChange={setEmail}
          problem={problem?.at === 'email' && !emailLooksRight(email) ? (words ?? undefined) : undefined}
          onSubmit={() => second.current?.focus()}
        />
        <PasswordField
          ref={second}
          kind="current"
          value={password}
          onChange={setPassword}
          problem={problem?.at === 'password' && !password ? (words ?? undefined) : undefined}
          onSubmit={() => void login()}
        />
      </Paper>
      <Button
        label={t('account.login.forgot')}
        icon="sign-mail"
        kind="quiet"
        busy={busy === 'forgot'}
        onPress={() => void forgot()}
        testID="account-forgot"
      />
    </Leaf>
  );
}

const styles = StyleSheet.create({ replaces: { alignItems: 'center', gap: SPACE.small } });
