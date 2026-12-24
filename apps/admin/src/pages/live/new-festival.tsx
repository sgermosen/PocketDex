/** Name and id come first, because the id can never be changed again. */
import type { FormEvent } from 'react';
import { useState } from 'react';
import { freeId, isId, slug } from '../../lib/slug.ts';
import { Button } from '../../ui/button.tsx';
import { Dialog, DialogBody, DialogFoot } from '../../ui/dialog.tsx';
import { TextField } from '../../ui/field.tsx';
import { t as shared } from '../../ui/texts.ts';
import { FESTIVAL_ROOM } from './festival-form.tsx';
import { t } from './texts.ts';

export function NewFestival({
  taken,
  onCreate,
  onClose,
}: {
  taken: readonly string[];
  onCreate: (id: string, name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  /** Follows the name until somebody writes another one. */
  const [ownId, setOwnId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const id = ownId ?? (slug(name) ? freeId(slug(name), taken) : '');
  const nameProblem = !name.trim()
    ? t.nameProblem
    : name.trim().length > FESTIVAL_ROOM.name
      ? t.nameTooLong(FESTIVAL_ROOM.name)
      : undefined;
  const idProblem = !isId(id) ? t.idProblem : taken.includes(id) ? t.idTaken : undefined;
  const create = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    if (nameProblem || idProblem) return;
    onClose();
    onCreate(id, name.trim());
  };
  return (
    <Dialog title={t.newFestival} onClose={onClose}>
      <form className="dialog-form" onSubmit={create} noValidate>
        <DialogBody>
          <p>{t.createText}</p>
          <TextField
            label={t.name}
            value={name}
            onChange={setName}
            max={FESTIVAL_ROOM.name}
            error={tried ? nameProblem : undefined}
          />
          <TextField
            label={t.id}
            hint={t.idHint}
            value={id}
            onChange={setOwnId}
            className="mono"
            spellCheck={false}
            autoCapitalize="none"
            error={(tried && !nameProblem) || ownId ? idProblem : undefined}
          />
        </DialogBody>
        <DialogFoot>
          <Button onClick={onClose}>{shared.cancel}</Button>
          <Button kind="primary" type="submit">
            {t.create}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
