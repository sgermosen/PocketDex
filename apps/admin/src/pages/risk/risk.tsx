import type { RiskRow } from '@game/core';
import { useState } from 'react';
import { useClient } from '../../api/context.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf } from '../../hooks/use-route.ts';
import { date, dateTime, fromNow } from '../../lib/format.ts';
import { ruleName, signalText } from '../../lib/ledger.ts';
import type { Choice } from '../../parts/pause-why.tsx';
import { lettersSaid, PauseWhy, pauseReasonHint } from '../../parts/pause-why.tsx';
import { t as words } from '../../parts/texts.ts';
import { useWaiting } from '../../shell/use-counts.ts';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { ConfirmDialog } from '../../ui/dialog.tsx';
import { PageHead } from '../../ui/page.tsx';
import { riskTone } from '../../ui/risk-mark.tsx';
import { Empty, LoadView } from '../../ui/states.tsx';
import type { Column } from '../../ui/table.tsx';
import { RowLink, Table } from '../../ui/table.tsx';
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
        {(all) => {
          const players = all.filter((p) => !p.suspended);
          const paused = all.filter((p) => p.suspended);
          const queue = players.length ? (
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
          );
          return (
            <div className="stack">
              {queue}
              {paused.length > 0 && (
                <Card flush title={t.pausedTitle} text={t.pausedText}>
                  <Table
                    caption={t.pausedTitle}
                    columns={PAUSED}
                    rows={paused}
                    rowKey={(p) => p.playerId}
                    href={(p) => hrefOf('players', [p.playerId])}
                  />
                </Card>
              )}
            </div>
          );
        }}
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

const PAUSED: ReadonlyArray<Column<RiskRow>> = [
  {
    key: 'name',
    title: t.name,
    cell: (p) => <RowLink href={hrefOf('players', [p.playerId])}>{p.nickname}</RowLink>,
  },
  { key: 'role', title: t.role, minor: 'upright', cell: (p) => t.roles[p.role] },
  { key: 'since', title: t.pausedSince, cell: (p) => (p.pause ? date(p.pause.at) : '–') },
  {
    key: 'why',
    title: t.pausedWhy,
    cell: ({ pause }) => {
      const why = pause?.why ? words.pauseReasons[pause.why] : words.pauseUnknown;
      if (!pause?.family) return why;
      return (
        <span className="two-lines">
          <span>{why}</span>
          <br />
          <span>{t.pausedFamily}</span>
        </span>
      );
    },
  },
];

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
  const [why, setWhy] = useState<Choice>('');
  const clear = decision === 'clear';
  const params = { id: player.playerId };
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
              { icon: 'person', text: t.pauseEffects.person },
              { icon: 'undo', text: t.pauseEffects.back },
            ]
      }
      reason={{
        label: clear ? t.clearNote : t.pauseNote,
        hint: clear ? shared.familyReads : pauseReasonHint(why),
        placeholder: clear ? t.clearPlaceholder : t.pausePlaceholder,
      }}
      ready={clear || why !== ''}
      onConfirm={async (note) => {
        if (clear) {
          await client.call('POST /admin/api/risk/:id', { params, body: { decision: 'clear', note } });
          toast.good(t.cleared(nickname));
        } else if (why !== '') {
          const body = { decision: 'suspend', note, why } as const;
          const { letters } = await client.call('POST /admin/api/risk/:id', { params, body });
          toast.good(`${t.paused(nickname)} ${lettersSaid(letters, why)}`);
        }
        onDone();
      }}
      onClose={onClose}
    >
      {(tried) => !clear && <PauseWhy value={why} who={player.role} tried={tried} onChange={setWhy} />}
    </ConfirmDialog>
  );
}
