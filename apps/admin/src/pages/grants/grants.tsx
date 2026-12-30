import type { PendingGrant } from '@game/core';
import { useState } from 'react';
import { useClient, useSession } from '../../api/context.tsx';
import { asFailure } from '../../api/failure.ts';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf } from '../../hooks/use-route.ts';
import { dateTime, fromNow } from '../../lib/format.ts';
import { describeGrant, describeGrants } from '../../lib/grants.ts';
import { PlayerNameLink } from '../../parts/player-link.tsx';
import { useWaiting } from '../../shell/use-counts.ts';
import { Button, ButtonLink } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { ConfirmDialog } from '../../ui/dialog.tsx';
import { PageHead } from '../../ui/page.tsx';
import { Empty, LoadView } from '../../ui/states.tsx';
import { useToast } from '../../ui/toast.tsx';
import { t } from './texts.ts';

interface Decision {
  grant: PendingGrant;
  approve: boolean;
}

export default function GrantsPage() {
  const client = useClient();
  const waiting = useWaiting();
  const { email } = useSession();
  const load = useLoad('grants', (signal) => client.call('GET /admin/api/grants', { signal }));
  const [decision, setDecision] = useState<Decision | null>(null);
  const decided = (): void => {
    load.reload();
    waiting.refresh();
  };
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <LoadView load={load}>
        {(grants) =>
          grants.length ? (
            <ul className="stack">
              {grants.map((grant) => (
                <li key={grant.id}>
                  <GrantCard
                    grant={grant}
                    own={grant.requestedBy === email}
                    onDecide={(approve) => setDecision({ grant, approve })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Card flush>
              <Empty
                icon="gift"
                tone="good"
                title={t.emptyTitle}
                action={<ButtonLink href={hrefOf('players')}>{t.toPlayers}</ButtonLink>}
              >
                {t.emptyText}
              </Empty>
            </Card>
          )
        }
      </LoadView>
      {decision && (
        <DecisionDialog
          {...decision}
          own={decision.grant.requestedBy === email}
          onClose={() => setDecision(null)}
          onDone={decided}
        />
      )}
    </>
  );
}

function GrantCard({
  grant,
  own,
  onDecide,
}: {
  grant: PendingGrant;
  own: boolean;
  onDecide: (approve: boolean) => void;
}) {
  return (
    <article className="card request">
      <div className="grow stack" style={{ gap: 12 }}>
        <h2 className="request-what">
          {grant.grants.map((g, i) => (
            <span key={i} className="chip">
              {describeGrant(g)}
            </span>
          ))}
          <span className="request-for">
            {t.for.toLowerCase()} <PlayerNameLink id={grant.playerId} />
          </span>
        </h2>
        <blockquote>{grant.reason}</blockquote>
        <p className="muted small" title={dateTime(grant.createdAt)}>
          {t.askedBy(own ? t.you : grant.requestedBy, fromNow(grant.createdAt))}
          {own && <> · {t.own}</>}
        </p>
      </div>
      <div className="row request-actions">
        <Button onClick={() => onDecide(false)}>{own ? t.takeBack : t.reject}</Button>
        {!own && (
          <Button kind="primary" icon="check" onClick={() => onDecide(true)}>
            {t.approve}
          </Button>
        )}
      </div>
    </article>
  );
}

function DecisionDialog({
  grant,
  approve,
  own,
  onClose,
  onDone,
}: Decision & { own: boolean; onClose: () => void; onDone: () => void }) {
  const client = useClient();
  const toast = useToast();
  return (
    <ConfirmDialog
      title={approve ? t.approveTitle : own ? t.takeBackTitle : t.rejectTitle}
      confirm={approve ? t.approve : own ? t.takeBack : t.reject}
      kind={approve ? 'primary' : 'danger'}
      effects={
        approve
          ? [
              { icon: 'gift', text: t.approveEffects.gives(describeGrants(grant.grants)) },
              { icon: 'players', text: t.approveEffects.names(grant.requestedBy) },
              { icon: 'info', text: t.approveEffects.back },
            ]
          : [
              { icon: 'stop', text: t.rejectEffects.nothing },
              { icon: 'undo', text: t.rejectEffects.again },
            ]
      }
      onConfirm={async () => {
        try {
          await client.call('POST /admin/api/grants/:id', { params: { id: grant.id }, body: { approve } });
        } catch (error) {
          // somebody else was quicker, so the list behind this dialog is old as well
          if (asFailure(error).kind === 'notFound') onDone();
          throw error;
        }
        toast.good(approve ? t.approved : own ? t.tookBack : t.rejected);
        onDone();
      }}
      onClose={onClose}
    />
  );
}
