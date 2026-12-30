import type { AdminPlayerDetail, Grant, PauseRequest } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { hrefOf } from '../../hooks/use-route.ts';
import { describeGrants, emptyGrant, grantProblem } from '../../lib/grants.ts';
import { GrantEditor } from '../../parts/grant-editor.tsx';
import type { Choice } from '../../parts/pause-why.tsx';
import { lettersSaid, PauseWhy, pauseReasonHint } from '../../parts/pause-why.tsx';
import { t as words } from '../../parts/texts.ts';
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

/** Pauses an account, or everybody in the family, or takes that pause back. */
export function PauseDialog({ player, whole, onClose, onDone }: DialogProps & { whole: boolean }) {
  const client = useClient();
  const toast = useToast();
  const [why, setWhy] = useState<Choice>('');
  const { nickname, household } = player;
  const params = { id: player.playerId };
  const send = (body: PauseRequest) =>
    whole
      ? client.call('POST /admin/api/players/:id/suspend-family', { params, body })
      : client.call('POST /admin/api/players/:id/suspend', { params, body });

  if (whole ? household.paused : player.suspended) {
    return (
      <ConfirmDialog
        title={whole ? t.resumeFamilyTitle(nickname) : t.resumeTitle(nickname)}
        confirm={whole ? t.confirmResumeFamily : t.confirmResume}
        effects={[
          { icon: 'done', tone: 'good', text: whole ? t.resumeEffects.familyWorks : t.resumeEffects.works },
          ...(whole ? [{ icon: 'person', text: t.resumeEffects.alone } as const] : []),
          { icon: 'mail', text: t.resumeEffects.letter },
          { icon: 'shield', text: t.resumeEffects.signals },
        ]}
        reason={{ label: t.reasonResume, hint: shared.familyReads }}
        onConfirm={async (reason) => {
          const { letters } = await send({ suspended: false, reason });
          const done = whole ? t.resumedFamily(nickname) : t.resumed(nickname);
          toast.good(letters ? `${done} ${words.letters(letters)}` : done);
          onDone();
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      title={whole ? t.pauseFamilyTitle(nickname) : t.pauseTitle(nickname)}
      confirm={whole ? t.confirmPauseFamily : t.confirmPause}
      kind="danger"
      effects={[
        { icon: 'stop', tone: 'bad', text: t.pauseEffects.stops },
        { icon: 'package', text: t.pauseEffects.keeps },
        whole
          ? { icon: 'players', text: t.pauseEffects.family(household.playing) }
          : { icon: 'person', text: t.pauseEffects.person },
        { icon: 'undo', text: t.pauseEffects.back },
      ]}
      ready={why !== ''}
      reason={{ label: t.reasonPause, hint: pauseReasonHint(why) }}
      onConfirm={async (reason) => {
        if (why === '') return;
        const { letters } = await send({ suspended: true, reason, why });
        toast.good(`${whole ? t.pausedFamily(nickname) : t.paused(nickname)} ${lettersSaid(letters, why)}`);
        onDone();
      }}
      onClose={onClose}
    >
      {(tried) => <PauseWhy value={why} who={whole ? 'family' : player.role} tried={tried} onChange={setWhy} />}
    </ConfirmDialog>
  );
}
