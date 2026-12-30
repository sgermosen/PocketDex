import type { MemberInfo } from '@game/core';
import type { Translator } from '@game/i18n';
import { useRef, useState } from 'react';
import { NetError } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import type { TextFieldHandle } from '../../ui/index.ts';
import { Button, problemText, toast, useText, Words } from '../../ui/index.ts';
import { farewellText, lastDayFrom } from './account.ts';
import { Leaf, Lines, Paper, PasswordField } from './parts.tsx';

const whyNot = (t: Translator, error: unknown): string =>
  error instanceof NetError && error.code === 'credentials' ? t('account.field.passwordWrong') : problemText(t, error);

export interface LeaveProps {
  /** Left out: the account of whoever holds this phone. */
  kid?: MemberInfo;
  back(): void;
  onGone(): void;
}
/**
 * Leaving is as easy as coming. The page says what goes, when, and what stays, and keeps saying it while somebody types. It does not ask for a
 * reason, offers nothing, and nobody on it is sad.
 */
export function Leave({ kid, back, onGone }: LeaveProps) {
  const t = useText();
  const { family, playerId } = useSession();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<{ error: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<TextFieldHandle>(null);
  const name = kid ? t.nickname(kid.nickname) : '';
  const tz = services.clock.tz();
  const what = farewellText(family, playerId);
  const fullDay = (day: string): string => t.date(day, 'full');

  async function go(): Promise<void> {
    if (busy) return;
    // the field lies below the explanation, on a small phone outside of the screen: a pale button would not say what it waits for
    if (!password) return field.current?.focus();
    setBusy(true);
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
      setProblem({ error });
      // brings the field with the reason into view
      field.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Leaf
      title={kid ? t('account.leave.titleChild', { name }) : t('account.leave.title')}
      back={busy ? () => undefined : back}
      footer={
        <Button
          label={t('account.leave.button')}
          icon="sign-trash"
          kind="danger"
          size="big"
          wide
          busy={busy}
          onPress={() => void go()}
          testID="account-delete-now"
        />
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
          problem={problem ? whyNot(t, problem.error) : undefined}
          onSubmit={() => void go()}
        />
      </Paper>
    </Leaf>
  );
}
