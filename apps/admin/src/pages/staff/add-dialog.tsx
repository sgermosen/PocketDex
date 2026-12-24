/** Creates an account and shows its one-time password, which no page can show again. */

import type { AdminRole, StaffMember } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { Button } from '../../ui/button.tsx';
import { CopyButton } from '../../ui/copy.tsx';
import { Dialog, DialogBody, DialogFoot, Effects, useAction } from '../../ui/dialog.tsx';
import { TextField } from '../../ui/field.tsx';
import { FailureNote, Note } from '../../ui/states.tsx';
import { t as shared } from '../../ui/texts.ts';
import { RoleChoice } from './role-choice.tsx';
import { t } from './texts.ts';

export const looksLikeEmail = (text: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

export function AddDialog({ onAdded, onClose }: { onAdded: (member: StaffMember) => void; onClose: () => void }) {
  const client = useClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('viewer');
  const [tried, setTried] = useState(false);
  const [added, setAdded] = useState<{ member: StaffMember; oneTimePassword: string }>();
  const { busy, failure, run } = useAction();
  const taken = failure?.kind === 'conflict';

  const add = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    if (!looksLikeEmail(email)) return;
    void run(async () => {
      const answer = await client.call('POST /admin/api/staff', { body: { email: email.trim().toLowerCase(), role } });
      setAdded(answer);
      onAdded(answer.member);
    });
  };

  if (added) {
    return (
      <Dialog title={t.created(added.member.email)} onClose={onClose}>
        <DialogBody>
          <Note tone="warn" title={t.oneTime}>
            <p>{t.oneTimeText}</p>
          </Note>
          <div className="one-time">
            <code>{added.oneTimePassword}</code>
            <CopyButton text={added.oneTimePassword} />
          </div>
        </DialogBody>
        <DialogFoot>
          <Button kind="primary" onClick={onClose}>
            {t.done}
          </Button>
        </DialogFoot>
      </Dialog>
    );
  }
  return (
    <Dialog title={t.addTitle} onClose={onClose}>
      <form className="dialog-form" onSubmit={add} noValidate>
        <DialogBody>
          <TextField
            label={t.email}
            hint={t.emailHint}
            type="email"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            value={email}
            onChange={setEmail}
            error={taken ? t.taken : tried && !looksLikeEmail(email) ? t.badEmail : undefined}
          />
          <RoleChoice value={role} onChange={setRole} />
          <Effects
            list={[
              { icon: 'key', text: t.addEffects.password },
              { icon: 'phone', text: t.addEffects.first },
            ]}
          />
          {failure && !taken && <FailureNote failure={failure} />}
        </DialogBody>
        <DialogFoot>
          <Button onClick={onClose}>{shared.cancel}</Button>
          <Button kind="primary" type="submit" busy={busy}>
            {t.addConfirm}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
