/**
 * The steps after the very first sign-in: own password, authenticator app, recovery codes. Whoever has forgotten the
 * password only takes the first one.
 */
import { useEffect, useRef, useState } from 'react';
import { useSession, useSessions } from '../../api/context.tsx';
import { brand } from '../../brand.ts';
import { BrandMark } from '../../ui/brand-mark.tsx';
import { Icon } from '../../ui/icon.tsx';
import { LinkApp, RecoveryCodes } from './link-app.tsx';
import { PasswordForm } from './password-form.tsx';
import { t } from './texts.ts';

type Step = 'password' | 'app' | 'codes';
const STEPS: readonly Step[] = ['password', 'app', 'codes'];

/** Servers that do not tell whether the password is still the first one leave the decision to the person. */
export const needsFirstSteps = (session: { needsOtpSetup: boolean; needsPasswordChange?: boolean }): boolean =>
  session.needsOtpSetup || session.needsPasswordChange === true;

export function FirstVisit({
  password,
  onDone,
}: {
  /** Typed on the sign-in page a moment ago. Not known after a reload. */
  password: string | undefined;
  onDone: () => void;
}) {
  const session = useSession();
  const sessions = useSessions();
  const [steps] = useState<readonly Step[]>(session.needsOtpSetup ? STEPS : ['password']);
  const [step, setStep] = useState<Step>(session.needsPasswordChange === false ? 'app' : 'password');
  const [codes, setCodes] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: every step announces itself
  useEffect(() => heading.current?.focus(), [step]);

  const finish = (): void => {
    sessions.update({ needsOtpSetup: false, needsPasswordChange: false });
    onDone();
  };
  const afterPassword = (): void => {
    sessions.update({ needsPasswordChange: false });
    if (session.needsOtpSetup) setStep('app');
    else finish();
  };
  const texts = {
    password: [t.passwordTitle, t.passwordText],
    app: [t.otpTitle, t.otpText],
    codes: [t.codesTitle, t.codesText],
  }[step];

  return (
    <main className="first-visit">
      <div className="entry-brand">
        <BrandMark size={36} />
        <div>
          <p className="brand-name">{brand.game}</p>
          <p className="brand-sub">{session.email}</p>
        </div>
      </div>
      {steps.length > 1 && (
        <ol className="steps">
          {steps.map((s, i) => {
            const state = s === step ? 'now' : steps.indexOf(step) > i ? 'done' : 'later';
            return (
              <li key={s} data-state={state} aria-current={state === 'now' ? 'step' : undefined}>
                <span className="step-mark">
                  {state === 'done' ? <Icon name="check" size={14} weight={2.6} /> : i + 1}
                </span>
                {t.steps[i]}
              </li>
            );
          })}
        </ol>
      )}
      <section className="card first-visit-card">
        <h1 ref={heading} tabIndex={-1}>
          {texts[0]}
        </h1>
        <p className="muted">{texts[1]}</p>
        {step === 'password' && (
          <>
            <PasswordForm
              {...(password ? { known: password } : {})}
              onDone={afterPassword}
              labels={{ current: t.oneTime, currentHint: t.oneTimeHint, submit: t.savePassword }}
            />
            {session.needsPasswordChange === undefined && (
              <button type="button" className="text-button" onClick={afterPassword}>
                {t.skipPassword}
              </button>
            )}
          </>
        )}
        {step === 'app' && (
          <>
            <LinkApp
              onLinked={(list) => {
                setCodes(list);
                setStep('codes');
              }}
            />
            {import.meta.env.DEV && (
              <button type="button" className="text-button" onClick={finish}>
                {t.skipDev}
              </button>
            )}
          </>
        )}
        {step === 'codes' && <RecoveryCodes codes={codes} done={t.codesDone} onDone={finish} />}
      </section>
    </main>
  );
}
