import type { RiskRow } from '@game/core';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf } from '../../hooks/use-route.ts';
import { date, dateTime, fromNow } from '../../lib/format.ts';
import { ruleName, signalText } from '../../lib/ledger.ts';
import { useWaiting } from '../../shell/use-counts.ts';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { ConfirmDialog } from '../../ui/dialog.tsx';
import { PageHead } from '../../ui/page.tsx';
import { riskTone } from '../../ui/risk-mark.tsx';
import { Empty, LoadView } from '../../ui/states.tsx';
import { t as shared } from '../../ui/texts.ts';
import { useToast } from '../../ui/toast.tsx';
import { t } from './texts.ts';

type Decision = { player: RiskRow; decision: 'clear' | 'suspend' };

export default function RiskPage() {
  const client = useClient();
  const waiting = useWaiting();
  const load = useLoad('risk', (signal) => client.call('GET /admin/api/risk', { signal }));
  const [decision, setDecision] = useState<Decision | null>(null);
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <LoadView load={load}>
        {(players) =>
          players.length ? (
            <ul className="stack">
              {players.map((player) => (
                <li key={player.playerId}>
                  <RiskCard player={player} onDecide={(d) => setDecision({ player, decision: d })} />
                </li>
              ))}
            </ul>
          ) : (
            <Card flush>
              <Empty icon="shield" tone="good" title={t.emptyTitle}>
                {t.emptyText}
              </Empty>
            </Card>
          )
        }
      </LoadView>
      {decision && (
        <DecisionDialog
          {...decision}
          onClose={() => setDecision(null)}
          onDone={() => {
            load.reload();
            waiting.refresh();
          }}
        />
      )}
    </>
  );
}

function RiskCard({ player, onDecide }: { player: RiskRow; onDecide: (decision: Decision['decision']) => void }) {
  return (
    <article className="card risk-card">
      <div className="risk-score" data-tone={riskTone(player.risk)}>
        <strong>{player.risk}</strong>
        <span>{t.ofHundred}</span>
      </div>
      <div className="grow">
        <header className="row row-wrap risk-head">
          <h2>
            <a href={hrefOf('players', [player.playerId], { tab: 'signals' })}>{player.nickname}</a>
          </h2>
          <span className="muted">
            {t.roles[player.role]}, {t.level(player.level)}, {t.since(date(player.createdAt))}
          </span>
        </header>
        <ul className="signal-list">
          {player.signals.map((s, i) => (
            <li key={i}>
              <span className="signal-points nums">+{s.points}</span>
              <span>
                <span className="strong">{ruleName(s.rule)}</span>
                <br />
                <span className="muted">{signalText(s)}</span>
              </span>
              <time className="muted small nowrap" dateTime={new Date(s.at).toISOString()} title={dateTime(s.at)}>
                {fromNow(s.at)}
              </time>
            </li>
          ))}
        </ul>
        <div className="row row-wrap risk-actions">
          <Button icon="check" onClick={() => onDecide('clear')}>
            {t.clear}
          </Button>
          <Button icon="stop" onClick={() => onDecide('suspend')}>
            {t.pause}
          </Button>
        </div>
      </div>
    </article>
  );
}

function DecisionDialog({ player, decision, onClose, onDone }: Decision & { onClose: () => void; onDone: () => void }) {
  const client = useClient();
  const toast = useToast();
  const { nickname } = player;
  const clear = decision === 'clear';
  return (
    <ConfirmDialog
      title={clear ? t.clearTitle(nickname) : t.pauseTitle(nickname)}
      confirm={clear ? t.clearConfirm : t.pause}
      kind={clear ? 'primary' : 'danger'}
      effects={
        clear
          ? [
              { icon: 'done', tone: 'good', text: t.clearEffects.leaves },
              { icon: 'person', text: t.clearEffects.nothing },
              { icon: 'refresh', text: t.clearEffects.again },
            ]
          : [
              { icon: 'stop', tone: 'bad', text: t.pauseEffects.stops },
              { icon: 'package', text: t.pauseEffects.keeps },
              { icon: 'undo', text: t.pauseEffects.back },
            ]
      }
      reason={{
        label: clear ? t.clearNote : t.pauseNote,
        hint: shared.familyReads,
        placeholder: clear ? t.clearPlaceholder : t.pausePlaceholder,
      }}
      onConfirm={async (note) => {
        await client.call('POST /admin/api/risk/:id', { params: { id: player.playerId }, body: { decision, note } });
        toast.good(clear ? t.cleared(nickname) : t.paused(nickname));
        onDone();
      }}
      onClose={onClose}
    />
  );
}
