/** The first tab of a player: what they own, what they have done, and the rules of their grown-up. */

import { content, rawContent } from '@game/content';
import type { AdminPlayerDetail, AdminPlayerRow, PlayerState } from '@game/core';
import { hasPass } from '@game/core';
import type { ReactNode } from 'react';
import { useClient } from '../../api/context.tsx';
import { Meter } from '../../charts/small.tsx';
import { useLoad } from '../../hooks/use-load.ts';
import { hrefOf } from '../../hooks/use-route.ts';
import { date, dayOf, distance, minuteOfDay, money, number } from '../../lib/format.ts';
import { AGE_NAMES, globeName, itemName } from '../../lib/names.ts';
import { Badge } from '../../ui/badge.tsx';
import { Card, Pairs } from '../../ui/card.tsx';
import { Id } from '../../ui/copy.tsx';
import { LoadView, Skeleton } from '../../ui/states.tsx';
import { t } from './texts.ts';

export function Profile({ player }: { player: AdminPlayerDetail }) {
  const { state } = player;
  return (
    <div className="grid profile">
      <div className="stack side-by-side">
        <Belongings state={state} />
        <Album state={state} />
        <Rules state={state} />
      </div>
      <div className="stack side-by-side">
        <About player={player} />
        <Family player={player} />
        <Adventures state={state} />
      </div>
    </div>
  );
}

const Figures = ({ list }: { list: ReadonlyArray<readonly [name: string, value: ReactNode]> }) => (
  <dl className="figures">
    {list.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

function Belongings({ state }: { state: PlayerState }) {
  const bag = Object.entries(state.bag)
    .filter(([, qty]) => qty > 0)
    .sort(([a, x], [b, y]) => y - x || itemName(a).localeCompare(itemName(b)));
  return (
    <Card title={t.belongings}>
      <Figures
        list={[
          [t.buttons, number(state.wallet.buttons)],
          [t.thread, number(state.wallet.thread)],
          [t.light, number(Math.floor(state.light.current))],
          [t.pass, hasPass(state) ? t.passDays(state.passDays) : t.noPass],
        ]}
      />
      <h3 className="card-section">{t.bag}</h3>
      {bag.length ? (
        <ul className="bag">
          {bag.map(([id, qty]) => (
            <li key={id}>
              <span>{itemName(id)}</span>
              <span className="nums">{number(qty)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t.bagEmpty}</p>
      )}
    </Card>
  );
}

const Adventures = ({ state: { stats } }: { state: PlayerState }) => (
  <Card title={t.adventures}>
    <Figures
      list={[
        [t.walked, distance(stats.meters)],
        [t.outings, number(stats.outings)],
        [t.helped, number(stats.purified)],
        [t.together, number(stats.together)],
        [t.glowUps, number(stats.glowUps)],
        [t.matches, number(stats.matchesWon)],
        [t.hatched, number(stats.hatched)],
        [t.trades, number(stats.trades)],
      ]}
    />
  </Card>
);

/** Pages per globe and for the festivals, in the order of the game. */
function Album({ state }: { state: PlayerState }) {
  const has = (id: string): boolean => (state.album[id]?.purified ?? 0) > 0;
  const chapters = [
    ...rawContent.realms.map((r) => ({
      name: r.name,
      species: rawContent.species.filter((s) => !s.eventId && s.realm === r.id),
    })),
    { name: t.festivals, species: rawContent.species.filter((s) => s.eventId) },
  ].map(({ name, species }) => ({ name, all: species.length, have: species.filter((s) => has(s.id)).length }));
  const have = chapters.reduce((n, c) => n + c.have, 0);
  const all = chapters.reduce((n, c) => n + c.all, 0);
  return (
    <Card title={t.album} text={t.albumText(have, all)}>
      <ul className="album-chapters">
        {chapters
          .filter((c) => c.all > 0)
          .map((c) => (
            <li key={c.name}>
              <span>{c.name}</span>
              <Meter value={c.have / c.all} label={t.albumText(c.have, c.all)} />
              <span className="nums muted">
                {c.have}/{c.all}
              </span>
            </li>
          ))}
      </ul>
    </Card>
  );
}

function About({ player }: { player: AdminPlayerDetail }) {
  const { state } = player;
  const globe = content.realmById.get(state.realm);
  const stage = state.realms[state.realm]?.stage ?? 0;
  return (
    <Card title={t.about}>
      <Pairs
        list={[
          [t.since, date(player.createdAt)],
          [t.lastDay, player.lastDay ? dayOf(player.lastDay) : '–'],
          [t.age, AGE_NAMES[state.profile.ageBand]],
          [
            t.language,
            new Intl.DisplayNames('en', { type: 'language', fallback: 'code' }).of(state.profile.locale) ??
              state.profile.locale,
          ],
          [t.progress, `${globeName(state.realm)}, ${t.stage(stage, globe?.stages.length ?? 0)}`],
          [t.playerId, <Id key="player" value={player.playerId} />],
          [t.familyId, <Id key="family" value={player.familyId} />],
        ]}
      />
    </Card>
  );
}

/** The search finds everybody of a family by its id. */
function Family({ player }: { player: AdminPlayerDetail }) {
  const client = useClient();
  const load = useLoad(`family-${player.familyId}-${player.household.playing}`, (signal) =>
    client.call('GET /admin/api/players', { query: { query: player.familyId }, signal }),
  );
  return (
    <Card title={t.members}>
      <LoadView load={load} waiting={<Skeleton height={34} />}>
        {({ rows }) => {
          const others = rows.filter((p) => p.playerId !== player.playerId && p.familyId === player.familyId);
          return others.length ? (
            <ul className="members">
              {others.map((p) => (
                <Member key={p.playerId} player={p} />
              ))}
            </ul>
          ) : (
            <p className="muted">{t.noMembers}</p>
          );
        }}
      </LoadView>
    </Card>
  );
}

const Member = ({ player }: { player: AdminPlayerRow }) => (
  <li>
    <span className="avatar" aria-hidden="true">
      {player.nickname.slice(0, 2).toUpperCase()}
    </span>
    <span className="two-lines grow">
      <a className="strong" href={hrefOf('players', [player.playerId])}>
        {player.nickname}
      </a>
      <br />
      <span>
        {t.roles[player.role]}, {t.level.toLowerCase()} {player.level}, {t.joined(date(player.createdAt))}
      </span>
    </span>
    {player.suspended && <Badge tone="bad">{t.suspended}</Badge>}
  </li>
);

const quietHours = ({ quietFrom, quietTo }: PlayerState['safety']): string =>
  quietFrom === quietTo ? t.quietNone : t.quietText(minuteOfDay(quietFrom), minuteOfDay(quietTo));

function Rules({ state: { safety } }: { state: PlayerState }) {
  const modes = (Object.keys(t.modeNames) as Array<keyof typeof t.modeNames>)
    .filter((m) => safety.modes[m])
    .map((m) => t.modeNames[m]);
  return (
    <Card title={t.rules}>
      <Pairs
        list={[
          [t.radius, t.radiusText(distance(safety.radiusM))],
          [t.minutes, t.minutesText(safety.dailyMinutes)],
          [t.quiet, quietHours(safety)],
          [t.modes, modes.join(', ') || '–'],
          [t.trading, t.tradingNames[safety.trading]],
          [t.purchases, safety.purchases === 'on' ? t.purchasesOn(money(safety.monthlyCapCents)) : t.purchasesOff],
          [t.gentle, safety.gentle ? t.on : t.off],
        ]}
      />
    </Card>
  );
}
