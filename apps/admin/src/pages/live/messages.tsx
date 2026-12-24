/** Announcements: the list, and the dialog that writes one. */

import type { Announcement } from '@game/core';
import { DAY } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { dateTime, timeZone } from '../../lib/format.ts';
import { freeId, slug } from '../../lib/slug.ts';
import { ANNOUNCEMENT_LIMITS } from '../../live/check.ts';
import { dropById, putById } from '../../live/config.ts';
import type { BadgeTone } from '../../ui/badge.tsx';
import { Badge } from '../../ui/badge.tsx';
import { Button, IconButton } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { Dialog, DialogBody, DialogFoot } from '../../ui/dialog.tsx';
import { TextArea, TextField } from '../../ui/field.tsx';
import { Empty } from '../../ui/states.tsx';
import { t as shared } from '../../ui/texts.ts';
import type { PartProps } from './live.tsx';
import { messageTexts as t } from './texts.ts';

type State = keyof typeof t.states;
const TONES: Record<State, BadgeTone> = { running: 'good', later: 'info', over: 'plain' };
const stateOf = (a: Announcement, now: number): State => (now < a.from ? 'later' : now > a.to ? 'over' : 'running');

export function Messages({ live, edit, canEdit }: PartProps & { canEdit: boolean }) {
  const [open, setOpen] = useState<Announcement | 'new' | null>(null);
  const now = Date.now();
  const list = [...live.announcements].sort((a, b) => b.from - a.from);
  const add = canEdit && (
    <Button icon="plus" onClick={() => setOpen('new')}>
      {t.add}
    </Button>
  );
  return (
    <>
      <Card title={t.title} text={t.text} action={list.length > 0 && add}>
        {list.length ? (
          <ul className="messages">
            {list.map((a) => (
              <li key={a.id}>
                <div className="grow stack" style={{ gap: 4 }}>
                  <div className="row row-wrap" style={{ gap: 10 }}>
                    <h3>{a.title}</h3>
                    <Badge tone={TONES[stateOf(a, now)]}>{t.states[stateOf(a, now)]}</Badge>
                  </div>
                  <p>{a.body}</p>
                  <p className="muted small">{t.shown(dateTime(a.from), dateTime(a.to))}</p>
                </div>
                {canEdit && (
                  <div className="row" style={{ gap: 4 }}>
                    <IconButton icon="edit" label={`${t.edit}: ${a.title}`} onClick={() => setOpen(a)} />
                    <IconButton
                      icon="trash"
                      label={`${t.remove}: ${a.title}`}
                      onClick={() => edit((old) => ({ ...old, announcements: dropById(old.announcements, a.id) }))}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="megaphone" title={t.empty} action={add || undefined}>
            {t.emptyText}
          </Empty>
        )}
      </Card>
      {open && (
        <MessageDialog
          message={open === 'new' ? null : open}
          taken={live.announcements.map((a) => a.id)}
          onClose={() => setOpen(null)}
          onSave={(message) => edit((old) => ({ ...old, announcements: putById(old.announcements, message) }))}
        />
      )}
    </>
  );
}

const two = (n: number): string => String(n).padStart(2, '0');
/** Epoch milliseconds <-> what <input type="datetime-local"> understands. */
const toField = (at: number): string => {
  const d = new Date(at);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
};
const fromField = (text: string): number => new Date(text).getTime();

const lengthProblem = (text: string, max: number): string | undefined =>
  !text.trim() ? t.empty1 : text.length > max ? t.tooLong(max) : undefined;

function MessageDialog({
  message,
  taken,
  onClose,
  onSave,
}: {
  message: Announcement | null;
  taken: readonly string[];
  onClose: () => void;
  onSave: (message: Announcement) => void;
}) {
  const [title, setTitle] = useState(message?.title ?? '');
  const [body, setBody] = useState(message?.body ?? '');
  const [from, setFrom] = useState(() => toField(message?.from ?? Date.now()));
  const [to, setTo] = useState(() => toField(message?.to ?? Date.now() + 7 * DAY));
  const [tried, setTried] = useState(false);
  const [start, end] = [fromField(from), fromField(to)];
  const problems = {
    title: lengthProblem(title, ANNOUNCEMENT_LIMITS.title),
    body: lengthProblem(body, ANNOUNCEMENT_LIMITS.body),
    from: Number.isNaN(start) ? t.needsTime : undefined,
    to: Number.isNaN(end) ? t.needsTime : end <= start ? t.order : undefined,
  };
  const shown = tried ? problems : ({} as Partial<typeof problems>);
  const save = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    const id = message?.id ?? freeId(slug(title) || 'note', taken);
    onSave({ id, title: title.trim(), body: body.trim(), from: start, to: end });
    onClose();
  };
  return (
    <Dialog title={message ? t.editTitle : t.newTitle} wide onClose={onClose}>
      <form className="dialog-form" onSubmit={save} noValidate>
        <DialogBody>
          <div className="message-form">
            <div className="stack">
              <TextField
                label={t.fieldTitle}
                value={title}
                onChange={setTitle}
                max={ANNOUNCEMENT_LIMITS.title}
                error={shown.title}
              />
              <TextArea
                label={t.fieldBody}
                value={body}
                onChange={setBody}
                max={ANNOUNCEMENT_LIMITS.body}
                rows={5}
                error={shown.body}
              />
              <div className="form-pair">
                <TextField label={t.from} type="datetime-local" value={from} onChange={setFrom} error={shown.from} />
                <TextField label={t.to} type="datetime-local" value={to} onChange={setTo} error={shown.to} />
              </div>
              <p className="muted small">{t.zone(timeZone())}</p>
            </div>
            <div>
              <h3 className="preview-title">{t.preview}</h3>
              <div className="phone-note">
                <p className="strong">{title || t.fieldTitle}</p>
                <p>{body || t.fieldBody}</p>
              </div>
            </div>
          </div>
        </DialogBody>
        <DialogFoot>
          <Button onClick={onClose}>{shared.cancel}</Button>
          <Button kind="primary" type="submit">
            {t.save}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
