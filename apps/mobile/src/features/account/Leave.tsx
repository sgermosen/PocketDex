import type { MemberInfo } from '@game/core';
import type { Translator } from '@game/i18n';
import { useRef, useState } from 'react';
import { NetError } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { tellAboutLetter } from '../../state/forgotten.ts';
import { useSession } from '../../state/index.ts';
import type { TextFieldHandle } from '../../ui/index.ts';
import { ask, Button, PasswordField, problemText, toast, useText, Words } from '../../ui/index.ts';
import { farewellText, lastDayFrom } from './account.ts';
import { Leaf, Lines, Note, Paper } from './parts.tsx';

const isWrong = (error: unknown): boolean => error instanceof NetError && error.code === 'credentials';
const whyNot = (t: Translator, error: unknown): string =>
  isWrong(error) ? t('account.field.passwordWrong') : problemText(t, error);

export interface LeaveProps {
  /** Left out: the account of whoever holds this phone. */
  kid?: MemberInfo;
  back(): void;
  /** Sends the letter with which somebody chooses a new password. This page opens again when they have signed in with it. */
  forgotten(email: string): Promise<void>;
  onGone(): void;
}
/**
 * Leaving is as easy as coming. The page says what goes, when, and what stays, and keeps saying it while somebody types. It does not ask for a
 * reason, offers nothing, and nobody on it is sad.
 */
export function Leave({ kid, back, forgotten, onGone }: LeaveProps) {
  const t = useText();
  const { family, playerId, email } = useSession();
  const [password, setPassword] = useState('');
  /** The password was refused, or the letter with a new one could not go out. */
  const [problem, setProblem] = useState<{ at: 'field' | 'letter'; error: unknown } | null>(null);
  const [busy, setBusy] = useState<'leave' | 'letter' | null>(null);
  /** From the first refusal on, also while they try again: they may need another password. */
  const [stuck, setStuck] = useState(false);
  const field = useRef<TextFieldHandle>(null);
  const name = kid ? t.nickname(kid.nickname) : '';
  const tz = services.clock.tz();
  const what = farewellText(family, playerId);
  const fullDay = (day: string): string => t.date(day, 'full');

  async function go(): Promise<void> {
    if (busy) return;
    // the field lies below the explanation, on a small phone outside of the screen: a pale button would not say what it waits for
    if (!password) return field.current?.focus();
    setBusy('leave');
    setProblem(null);
    const body = { password };
    try {
      if (kid) {
        await services.net.call('DELETE /v1/family/players/:id', { params: { id: kid.playerId }, body });
        toast({ text: t('account.leave.goneChild', { name }), icon: 'account', key: 'account' });
      } else {
        // the date stands on top of the page that comes next
        await services.net.call('DELETE /v1/account', { body });
      }
      // the server has done it. Without a connection in this moment the page learns it a little later
      await useSession
        .getState()
        .refresh()
        .catch(() => undefined);
      onGone();
    } catch (error) {
      setPassword('');
      setProblem({ at: 'field', error });
      if (isWrong(error)) setStuck(true);
      // brings the field with the reason into view
      field.current?.focus();
    } finally {
      setBusy(null);
    }
  }
  async function forgot(address: string): Promise<void> {
    if (busy) return;
    const yes = await ask({
      title: t('account.leave.forgotAsk'),
      text: t('account.leave.forgotText', { email: address }),
      icon: 'envelope',
      yes: { label: t('account.leave.forgotYes'), icon: 'sign-mail' },
      no: true,
      grownUp: true,
    });
    if (!yes) return;
    setBusy('letter');
    setProblem(null);
    try {
      await forgotten(address);
      setBusy(null);
      // the next one that is typed here is the new one
      setPassword('');
      await tellAboutLetter(t('account.leave.forgotSent'));
    } catch (error) {
      setProblem({ at: 'letter', error });
      setStuck(true);
    } finally {
      setBusy(null);
    }
  }

  // without a connection nobody knows the address, and no letter leaves this phone
  const another = email ? (
    <Button
      label={t('account.login.forgot')}
      icon="sign-mail"
      kind="quiet"
      busy={busy === 'letter'}
      onPress={() => void forgot(email)}
      testID="account-forgot"
    />
  ) : null;
  return (
    <Leaf
      title={kid ? t('account.leave.titleChild', { name }) : t('account.leave.title')}
      back={busy ? () => undefined : back}
      footer={
        <>
          {/* not at the field: with the password itself nothing is wrong */}
          {problem?.at === 'letter' ? (
            <Note icon="sign-careful" text={problemText(t, problem.error)} important />
          ) : null}
          {/* the page moves to the field and its reason, or a keyboard opens: below the field it would be out of sight just now */}
          {stuck ? another : null}
          <Button
            label={t('account.leave.button')}
            icon="sign-trash"
            kind="danger"
            size="big"
            wide
            busy={busy === 'leave'}
            onPress={() => void go()}
            testID="account-delete-now"
          />
        </>
      }
    >
      <Lines
        title={t('account.leave.whatGoes')}
        lines={
          kid
            ? [{ icon: 'account', text: t('account.leave.child', { name }) }]
            : what === 'family'
              ? [{ icon: 'tab-family', text: t('account.leave.family') }]
              : [
                  { icon: 'account', text: t('account.leave.me') },
                  { icon: 'tab-family', text: t('account.leave.others') },
                ]
        }
      />
      <Lines
        title={t('account.leave.when')}
        lines={
          kid
            ? [{ icon: 'sign-careful', text: t('account.leave.whenNow') }]
            : [
                {
                  icon: 'calendar',
                  text: t('account.leave.whenDay', { date: fullDay(lastDayFrom({ now: services.clock.now(), tz })) }),
                },
                { icon: 'sign-swap', text: t('account.leave.whenChange') },
              ]
        }
      />
      <Lines
        title={t('account.leave.stays')}
        lines={
          kid
            ? [{ icon: 'phone', text: t('account.leave.staysPhone', { name }) }]
            : [{ icon: 'purse', text: t('account.leave.staysBills') }]
        }
      />
      <Paper>
        <Words color="soft">{t('account.leave.type')}</Words>
        <PasswordField
          ref={field}
          kind="current"
          label={t('account.field.passwordAgain')}
          value={password}
          onChange={(text) => {
            setPassword(text);
            if (text) setProblem(null);
          }}
          problem={problem?.at === 'field' ? whyNot(t, problem.error) : undefined}
          onSubmit={() => void go()}
        />
      </Paper>
      {stuck ? null : another}
    </Leaf>
  );
}
