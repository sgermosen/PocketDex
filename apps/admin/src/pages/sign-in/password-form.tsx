/** Changes the password. Used on the first visit and on the account page. */

import { PASSWORD_LENGTH } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { Button } from '../../ui/button.tsx';
import { useAction } from '../../ui/dialog.tsx';
import { PasswordField } from '../../ui/field.tsx';
import { FailureNote } from '../../ui/states.tsx';
import { t } from './texts.ts';

export interface PasswordEntry {
  current: string;
  next: string;
  repeat: string;
}

export function passwordProblems(entry: PasswordEntry): Partial<Record<keyof PasswordEntry, string>> {
  const { current, next, repeat } = entry;
  const problems: Partial<Record<keyof PasswordEntry, string>> = {};
  if (!current) problems.current = t.need;
  if (next.length < PASSWORD_LENGTH.min) problems.next = t.tooShort;
  else if (next.length > PASSWORD_LENGTH.max) problems.next = t.tooLong;
  else if (next === current) problems.next = t.same;
  if (repeat !== next) problems.repeat = t.differs;
  return problems;
}

export function PasswordForm({
  known,
  onDone,
  labels,
}: {
  /** The password that was typed a moment ago; then it is not asked for again. */
  known?: string;
  onDone: () => void;
  labels: { current: string; currentHint?: string; submit: string };
}) {
  const client = useClient();
  const [entry, setEntry] = useState<PasswordEntry>({ current: known ?? '', next: '', repeat: '' });
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useAction();
  const problems = tried ? passwordProblems(entry) : {};
  const set = (key: keyof PasswordEntry) => (value: string) => setEntry((old) => ({ ...old, [key]: value }));

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(passwordProblems(entry)).length) return;
    const saved = await run(async () => {
      await client.call('POST /admin/api/password', { body: { current: entry.current, next: entry.next } });
    });
    if (!saved) return;
    setEntry({ current: '', next: '', repeat: '' });
    setTried(false);
    onDone();
  };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      {!known && (
        <PasswordField
          label={labels.current}
          hint={labels.currentHint}
          autoComplete="current-password"
          value={entry.current}
          onChange={set('current')}
          error={problems.current}
        />
      )}
      <PasswordField
        label={t.next}
        hint={t.nextHint}
        autoComplete="new-password"
        value={entry.next}
        onChange={set('next')}
        error={problems.next}
      />
      <PasswordField
        label={t.repeat}
        autoComplete="new-password"
        value={entry.repeat}
        onChange={set('repeat')}
        error={problems.repeat}
      />
      {failure && <FailureNote failure={failure} />}
      <div>
        <Button kind="primary" type="submit" busy={busy}>
          {labels.submit}
        </Button>
      </div>
    </form>
  );
}
