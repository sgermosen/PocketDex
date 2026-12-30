import type { AdminPlayerDetail, Grant } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { hrefOf } from '../../hooks/use-route.ts';
import { describeGrants, emptyGrant, grantProblem } from '../../lib/grants.ts';
import { GrantEditor } from '../../parts/grant-editor.tsx';
import { useWaiting } from '../../shell/use-counts.ts';
import { Button } from '../../ui/button.tsx';
import { ConfirmDialog, Dialog, DialogBody, DialogFoot, Effects, reasonProblem, useAction } from '../../ui/dialog.tsx';
import { TextArea } from '../../ui/field.tsx';
import { FailureNote } from '../../ui/states.tsx';
import { t as shared } from '../../ui/texts.ts';
import { useToast } from '../../ui/toast.tsx';
import { t } from './texts.ts';

interface DialogProps {
  player: AdminPlayerDetail;
  onClose: () => void;
  onDone: () => void;
}

export function GiveDialog({ player, onClose, onDone }: DialogProps) {
  const client = useClient();
  const toast = useToast();
  const waiting = useWaiting();
  const [grants, setGrants] = useState<Grant[]>([emptyGrant('item')]);
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useAction();
  const complete = grants.every((g) => !grantProblem(g));
  const what = describeGrants(grants.filter((g) => !grantProblem(g)));

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setTried(true);
    if (!complete || reasonProblem(reason)) return;
    const done = await run(async () => {
      const { status } = await client.call('POST /admin/api/players/:id/grant', {
        params: { id: player.playerId },
        body: { grants, reason: reason.trim() },
      });
      if (status === 'granted') toast.good(t.given(player.nickname, what));
      else {
        waiting.refresh();
        toast.good(
          <>
            {t.waits} <a href={hrefOf('grants')}>{t.showWaiting}</a>
          </>,
        );
      }
    });
    if (!done) return;
    onDone();
    onClose();
  };

  return (
    <Dialog title={t.giveTitle(player.nickname)} wide onClose={onClose}>
      <form className="dialog-form" onSubmit={submit} noValidate>
        <DialogBody>
          <GrantEditor grants={grants} onChange={setGrants} showProblems={tried} />
          <TextArea
            label={t.reasonGive}
            hint={shared.familyReads}
            placeholder={t.reasonGivePlaceholder}
            rows={2}
            value={reason}
            onChange={setReason}
            error={tried ? reasonProblem(reason) : undefined}
          />
          <Effects
            list={[
              { icon: 'gift', text: what ? t.gives(what) : t.givesNothing },
              { icon: 'players', text: t.large },
            ]}
          />
          {failure && <FailureNote failure={failure} />}
        </DialogBody>
        <DialogFoot>
          <Button onClick={onClose}>{shared.cancel}</Button>
          <Button kind="primary" type="submit" busy={busy}>
            {t.confirmGive}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}

/** Pauses an account or takes the pause back. */
export function PauseDialog({ player, onClose, onDone }: DialogProps) {
  const client = useClient();
  const toast = useToast();
  const suspended = !player.suspended;
  const { nickname } = player;
  const change = async (reason: string): Promise<void> => {
    await client.call('POST /admin/api/players/:id/suspend', {
      params: { id: player.playerId },
      body: { suspended, reason },
    });
    toast.good(suspended ? t.paused(nickname) : t.resumed(nickname));
    onDone();
  };
  if (!suspended) {
    return (
      <ConfirmDialog
        title={t.resumeTitle(nickname)}
        confirm={t.confirmResume}
        effects={[
          { icon: 'done', tone: 'good', text: t.resumeEffects.works },
          { icon: 'shield', text: t.resumeEffects.signals },
        ]}
        reason={{ label: t.reasonResume, hint: shared.familyReads }}
        onConfirm={change}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      title={t.pauseTitle(nickname)}
      confirm={t.confirmPause}
      kind="danger"
      effects={[
        { icon: 'stop', tone: 'bad', text: t.pauseEffects.stops },
        { icon: 'package', text: t.pauseEffects.keeps },
        { icon: 'person', text: t.pauseEffects.person },
        { icon: 'undo', text: t.pauseEffects.back },
      ]}
      reason={{ label: t.reasonPause, hint: shared.familyReads }}
      onConfirm={change}
      onClose={onClose}
    />
  );
}
