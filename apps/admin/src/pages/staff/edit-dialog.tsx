/** Everything that an owner can change about an account of the team. */

import type { AdminRole, RouteBody, StaffMember } from '@game/core';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { ROLE_NAMES } from '../../lib/names.ts';
import { Button } from '../../ui/button.tsx';
import { ConfirmDialog, Dialog, DialogBody, DialogFoot, useAction } from '../../ui/dialog.tsx';
import { FailureNote, Note } from '../../ui/states.tsx';
import { useToast } from '../../ui/toast.tsx';
import { OneTimePassword } from './one-time-password.tsx';
import { RoleChoice } from './role-choice.tsx';
import { t } from './texts.ts';

type Change = RouteBody<'PATCH /admin/api/staff/:id'>;

export function EditDialog({
  member,
  own,
  onChanged,
  onClose,
}: {
  member: StaffMember;
  /** Nobody locks themselves out by accident. */
  own: boolean;
  onChanged: (member: StaffMember) => void;
  onClose: () => void;
}) {
  const client = useClient();
  const toast = useToast();
  const [role, setRole] = useState<AdminRole>(member.role);
  const [asking, setAsking] = useState<'app' | 'password' | 'off' | null>(null);
  const [oneTimePassword, setOneTimePassword] = useState<string>();
  const { busy, failure, run } = useAction();
  const { email } = member;

  /** The password never reaches the list of the team, which stays in memory for longer. */
  const send = async (body: Change): Promise<string | undefined> => {
    const { oneTimePassword: fresh, ...changed } = await client.call('PATCH /admin/api/staff/:id', {
      params: { id: member.id },
      body,
    });
    onChanged(changed);
    return fresh;
  };
  const change = async (body: Change, done: string): Promise<void> => {
    await send(body);
    toast.good(done);
  };
  const save = async (body: Change, done: string): Promise<void> => {
    if (await run(() => change(body, done))) onClose();
  };

  if (oneTimePassword) {
    return <OneTimePassword title={t.passwordDone(email)} password={oneTimePassword} onClose={onClose} />;
  }
  if (asking === 'password') {
    return (
      <ConfirmDialog
        title={t.passwordConfirmTitle(email)}
        confirm={t.passwordButton}
        effects={[
          { icon: 'key', tone: 'bad', text: t.passwordEffects.old },
          { icon: 'signOut', text: t.signedOut },
          ...(member.otp ? [{ icon: 'phone', text: t.passwordEffects.app } as const] : []),
          { icon: 'warning', text: t.passwordEffects.check },
        ]}
        onConfirm={async () => setOneTimePassword(await send({ newPassword: true }))}
        // not onClose: what comes next is the password
        onClose={() => setAsking(null)}
      />
    );
  }
  if (asking === 'app') {
    return (
      <ConfirmDialog
        title={t.appConfirmTitle(email)}
        kind="danger"
        confirm={t.appButton}
        effects={[
          { icon: 'phone', tone: 'bad', text: t.appEffects.codes },
          { icon: 'signOut', text: t.signedOut },
          { icon: 'warning', text: t.appEffects.check },
        ]}
        onConfirm={() => change({ resetOtp: true }, t.appDone(email))}
        onClose={onClose}
      />
    );
  }
  if (asking === 'off') {
    return (
      <ConfirmDialog
        title={t.offConfirmTitle(email)}
        kind="danger"
        confirm={t.offButton}
        effects={[
          { icon: 'stop', tone: 'bad', text: t.offEffects.now },
          { icon: 'undo', text: t.offEffects.back },
        ]}
        onConfirm={() => change({ disabled: true }, t.offDone(email))}
        onClose={onClose}
      />
    );
  }
  return (
    <Dialog title={email} onClose={onClose}>
      <DialogBody>
        {own ? (
          <Note tone="info">{t.own}</Note>
        ) : (
          <>
            <div className="stack" style={{ gap: 12 }}>
              <RoleChoice value={role} onChange={setRole} />
              {role !== member.role && <p className="muted small">{t.signedOut}</p>}
              <div>
                <Button
                  kind="primary"
                  busy={busy}
                  disabled={role === member.role}
                  onClick={() => save({ role }, t.roleSaved(email, ROLE_NAMES[role]))}
                >
                  {t.roleSave}
                </Button>
              </div>
            </div>
            <div>
              <div className="setting">
                <div className="setting-text">
                  <h3>{t.passwordTitle}</h3>
                  <p>{member.disabled ? t.passwordOff : t.passwordText}</p>
                </div>
                <Button disabled={member.disabled} onClick={() => setAsking('password')}>
                  {t.passwordButton}
                </Button>
              </div>
              <div className="setting">
                <div className="setting-text">
                  <h3>{t.appTitle}</h3>
                  <p>{member.otp ? t.appText : t.appNone}</p>
                </div>
                <Button disabled={!member.otp} onClick={() => setAsking('app')}>
                  {t.appButton}
                </Button>
              </div>
              <div className="setting">
                <div className="setting-text">
                  <h3>{member.disabled ? t.onTitle : t.offTitle}</h3>
                  <p>{member.disabled ? t.onText : t.offText}</p>
                </div>
                {member.disabled ? (
                  <Button busy={busy} onClick={() => save({ disabled: false }, t.onDone(email))}>
                    {t.onButton}
                  </Button>
                ) : (
                  <Button onClick={() => setAsking('off')}>{t.offButton}</Button>
                )}
              </div>
            </div>
            {failure && <FailureNote failure={failure} />}
          </>
        )}
      </DialogBody>
      <DialogFoot>
        <Button onClick={onClose}>{t.close}</Button>
      </DialogFoot>
    </Dialog>
  );
}
