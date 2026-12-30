/** Shows every change next to the published state, the result of the checks, and then publishes. */

import type { ContentProblem } from '@game/content';
import { rawContent } from '@game/content';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { checkDraft } from '../../live/check.ts';
import { festivalsOf } from '../../live/config.ts';
import type { Change, FieldChange } from '../../live/diff.ts';
import { AREA_NAMES } from '../../live/diff.ts';
import { useDraft } from '../../live/draft-context.tsx';
import type { NamedProblem } from '../../live/problems.ts';
import { nameProblem } from '../../live/problems.ts';
import type { BadgeTone } from '../../ui/badge.tsx';
import { Badge } from '../../ui/badge.tsx';
import { Button } from '../../ui/button.tsx';
import { Dialog, DialogBody, DialogFoot, useAction } from '../../ui/dialog.tsx';
import { Checkbox } from '../../ui/field.tsx';
import { Icon } from '../../ui/icon.tsx';
import { FailureNote, Note } from '../../ui/states.tsx';
import { t as shared } from '../../ui/texts.ts';
import { useToast } from '../../ui/toast.tsx';
import { t } from './texts.ts';

const TONES: Record<Change['kind'], BadgeTone> = { added: 'good', removed: 'bad', changed: 'info' };

export function ReviewDialog({ onClose }: { onClose: () => void }) {
  const client = useClient();
  const toast = useToast();
  const { draft, published, changes, load, accept } = useDraft();
  const [understood, setUnderstood] = useState(false);
  const { busy, failure, run, clear } = useAction();
  const { errors, warnings } = useMemo(() => {
    if (!draft) return { errors: [], warnings: [] };
    const festivals = festivalsOf(rawContent, draft);
    const named = (problems: readonly ContentProblem[]): NamedProblem[] =>
      problems.map((p) => {
        const { festival, where, message } = nameProblem(p, festivals);
        return { where: festival ? `${festival.name || festival.id}: ${where}` : where, message };
      });
    const all = checkDraft(draft, rawContent, Date.now(), published);
    return { errors: named(all.errors), warnings: named(all.warnings) };
  }, [draft, published]);
  const conflict = failure?.kind === 'conflict';

  const publish = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!draft || errors.length || (warnings.length && !understood)) return;
    const done = await run(async () => {
      const saved = await client.call('PUT /admin/api/live', { body: draft });
      accept(saved);
      toast.good(t.published(saved.version));
    });
    if (done) onClose();
  };

  return (
    <Dialog title={t.reviewTitle} wide onClose={onClose}>
      <form className="dialog-form" onSubmit={publish}>
        <DialogBody>
          {errors.length > 0 && <ProblemNote tone="bad" title={t.errorsTitle(errors.length)} problems={errors} />}
          {warnings.length > 0 && (
            <ProblemNote tone="warn" title={t.warningsTitle(warnings.length)} problems={warnings} />
          )}
          {!errors.length && !warnings.length && <Note tone="good">{t.checkFine}</Note>}
          {!errors.length && warnings.length > 0 && (
            <Checkbox checked={understood} onChange={setUnderstood}>
              {t.warningsRead}
            </Checkbox>
          )}
          <ChangeList changes={changes} />
          {!errors.length && <p className="muted">{t.effects}</p>}
          {conflict ? (
            <Note
              tone="warn"
              title={t.conflictTitle}
              action={
                <Button
                  small
                  icon="refresh"
                  onClick={() => {
                    clear();
                    load.reload();
                  }}
                >
                  {t.conflictLoad}
                </Button>
              }
            >
              <p>{t.conflictText}</p>
            </Note>
          ) : (
            failure && <FailureNote failure={failure} />
          )}
        </DialogBody>
        <DialogFoot>
          <Button onClick={onClose}>{shared.cancel}</Button>
          <Button
            kind="primary"
            type="submit"
            busy={busy || load.loading}
            disabled={!changes.length || errors.length > 0 || (warnings.length > 0 && !understood) || conflict}
          >
            {t.publish(changes.length)}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}

export function ProblemNote({
  tone,
  title,
  problems,
}: {
  tone: 'warn' | 'bad';
  title: string;
  problems: readonly NamedProblem[];
}) {
  return (
    <Note tone={tone} title={title}>
      <ul>
        {problems.map((p, i) => (
          <li key={i}>
            <span className="strong">{p.where}</span> {p.message}
          </li>
        ))}
      </ul>
    </Note>
  );
}

function ChangeList({ changes }: { changes: readonly Change[] }) {
  const areas = [...new Set(changes.map((c) => c.area))];
  return (
    <div className="stack" style={{ gap: 18 }}>
      {areas.map((area) => (
        <section key={area}>
          <h3 className="change-area">{AREA_NAMES[area]}</h3>
          <ul className="changes">
            {changes
              .filter((c) => c.area === area)
              .map((c, i) => (
                <li key={i}>
                  <div className="row" style={{ gap: 10 }}>
                    <Badge tone={TONES[c.kind]}>{t.kinds[c.kind]}</Badge>
                    <span className="strong">{c.title}</span>
                  </div>
                  {c.fields.length > 0 && <FieldChanges fields={c.fields} added={c.kind === 'added'} />}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

const Side = ({ text }: { text: string | undefined }) =>
  text ? <span>{text}</span> : <span className="muted">{t.nothing}</span>;

/** Before and after side by side. A new entry has no "before". */
function FieldChanges({ fields, added }: { fields: readonly FieldChange[]; added: boolean }) {
  return (
    <table className="field-changes">
      <thead className="visually-hidden">
        <tr>
          <th scope="col">{t.field}</th>
          {!added && <th scope="col">{t.before}</th>}
          <th scope="col">{t.after}</th>
        </tr>
      </thead>
      <tbody>
        {fields.map((f) => (
          <tr key={f.field}>
            <th scope="row">{f.field}</th>
            {!added && (
              <td className="muted">
                <Side text={f.before} />
              </td>
            )}
            <td className="becomes">
              {!added && <Icon name="right" size={14} />}
              <Side text={f.after} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
