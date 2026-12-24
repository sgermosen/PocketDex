import type { AdminSession } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { useClient, useSessions } from '../../api/context.tsx';
import type { Failure, FailureKind } from '../../api/failure.ts';
import { canSign } from '../../api/sign.ts';
import { brand } from '../../brand.ts';
import { ROLE_NAMES } from '../../lib/names.ts';
import { BrandMark } from '../../ui/brand-mark.tsx';
import { Button } from '../../ui/button.tsx';
import { useAction } from '../../ui/dialog.tsx';
import { PasswordField, TextField } from '../../ui/field.tsx';
import { FailureNote, Note } from '../../ui/states.tsx';
import { DEMO_ACCOUNTS, DEMO_CODE, DEMO_PASSWORD } from './demo-accounts.ts';
import { GlobePicture } from './globe-picture.tsx';
import { t } from './texts.ts';

/** `onSession` also gets the password, because the first visit replaces it right away. */
export function SignInPage({ onSession }: { onSession: (session: AdminSession, password: string) => void }) {
  const client = useClient();
  const sessions = useSessions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useAction();

  const emailError = !email.trim() ? t.need : /^\S+@\S+$/.test(email.trim()) ? undefined : t.badEmail;
  const passwordError = password ? undefined : t.need;

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    if (emailError || passwordError) return;
    const otp = recovery ? code.trim() : code.replace(/\s/g, '');
    void run(async () => {
      const session = await client.call('POST /admin/api/login', {
        body: { email: email.trim(), password, ...(otp ? { otp } : {}) },
      });
      onSession(session, password);
    });
  };

  return (
    <div className="entry">
      <aside className="entry-side">
        <GlobePicture />
        <p className="entry-tagline">{brand.tagline}</p>
      </aside>
      <main className="entry-main">
        <form className="entry-form" onSubmit={submit} noValidate>
          <div className="entry-brand">
            <BrandMark size={40} />
            <div>
              <p className="brand-name">{brand.game}</p>
              <p className="brand-sub">{t.console}</p>
            </div>
          </div>
          <div>
            <h1>{t.title}</h1>
            <p className="muted">{t.intro}</p>
          </div>
          {sessions.farewell && (
            <Note tone={sessions.farewell === 'expired' ? 'warn' : 'good'}>{t[sessions.farewell]}</Note>
          )}
          {!canSign() && (
            <Note tone="bad" title={t.insecure}>
              <p>{t.insecureText}</p>
            </Note>
          )}
          {failure && <Refused failure={failure} />}
          <TextField
            label={t.email}
            type="email"
            autoComplete="username"
            value={email}
            onChange={setEmail}
            error={tried ? emailError : undefined}
            autoFocus
          />
          <PasswordField
            label={t.password}
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={tried ? passwordError : undefined}
          />
          <div className="stack" style={{ gap: 6 }}>
            <TextField
              key={String(recovery)}
              label={recovery ? t.recovery : t.code}
              hint={recovery ? t.recoveryHint : t.codeHint}
              className="input-code"
              inputMode={recovery ? 'text' : 'numeric'}
              autoComplete="one-time-code"
              spellCheck={false}
              value={code}
              onChange={setCode}
            />
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setRecovery(!recovery);
                setCode('');
              }}
            >
              {recovery ? t.useCode : t.useRecovery}
            </button>
          </div>
          <Button kind="primary" type="submit" busy={busy} disabled={!canSign()}>
            {t.submit}
          </Button>
          {import.meta.env.MODE === 'demo' && (
            <DemoAccounts
              onPick={(address) => {
                setEmail(address);
                setPassword(DEMO_PASSWORD);
                setCode(DEMO_CODE);
                setRecovery(false);
              }}
            />
          )}
        </form>
      </main>
    </div>
  );
}

const DemoAccounts = ({ onPick }: { onPick: (email: string) => void }) => (
  <Note tone="warn" icon="key" title={t.demoTitle}>
    <p>{t.demoText(DEMO_CODE)}</p>
    <div className="row row-wrap" style={{ gap: 8, marginTop: 8 }}>
      {DEMO_ACCOUNTS.map((a) => (
        <Button key={a.email} small onClick={() => onPick(a.email)}>
          {a.fresh ? t.demoFresh : ROLE_NAMES[a.role]}
        </Button>
      ))}
    </div>
  </Note>
);

/** What the usual answers of the server mean on this page. */
const MEANING: Partial<Record<FailureKind, { title: string; text: string }>> = {
  session: t.wrong,
  refused: t.wrong,
  notFound: t.noConsole,
};

function Refused({ failure }: { failure: Failure }) {
  const words = MEANING[failure.kind];
  if (!words) return <FailureNote failure={failure} />;
  return (
    <Note tone="bad" title={words.title}>
      <p>{words.text}</p>
    </Note>
  );
}
