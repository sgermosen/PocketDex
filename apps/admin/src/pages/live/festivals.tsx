/** All festivals on the calendar of one year: when they run, which ones meet, and the switch of each. */

import { rawContent } from '@game/content';
import type { EventDef, LiveConfig } from '@game/core';
import type { CSSProperties } from 'react';
import { useMemo, useState } from 'react';
import { go, hrefOf } from '../../hooks/use-route.ts';
import { plural } from '../../lib/format.ts';
import { byId, festivalsOf, putFestival, sameData, setMember } from '../../live/config.ts';
import { windowText } from '../../live/diff.ts';
import type { FestivalState } from '../../live/festival.ts';
import { newFestival, stateOf } from '../../live/festival.ts';
import type { YearRow } from '../../live/year.ts';
import { dayInYear, daysInYear, monthStarts, overlapsOf, planYear } from '../../live/year.ts';
import type { BadgeTone } from '../../ui/badge.tsx';
import { Badge } from '../../ui/badge.tsx';
import { Button, IconButton } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { Switch } from '../../ui/field.tsx';
import { Note } from '../../ui/states.tsx';
import type { PartProps } from './live.tsx';
import { NewFestival } from './new-festival.tsx';
import { t } from './texts.ts';

const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2024, m, 1).toLocaleDateString('en', { month: 'short' }));
const percentOf = (day: number, year: number): string => `${(day / daysInYear(year)) * 100}%`;

const STATE_TONES: Record<FestivalState['kind'], BadgeTone> = {
  running: 'good',
  coming: 'plain',
  off: 'outline',
  over: 'outline',
};

export function StateBadge({ state }: { state: FestivalState }) {
  const text = state.kind === 'coming' ? t.startsIn(state.days) : t.states[state.kind];
  return <Badge tone={STATE_TONES[state.kind]}>{text}</Badge>;
}

/** Where a festival comes from, compared with what the app has shipped. */
export function OriginBadge({ festival, live }: { festival: EventDef; live: LiveConfig }) {
  if (!byId(live.events, festival.id)) return null;
  return <Badge tone="info">{byId(rawContent.events, festival.id) ? t.states.changed : t.states.only}</Badge>;
}

export function Festivals({ live, edit, canEdit }: PartProps & { canEdit: boolean }) {
  const now = Date.now();
  const thisYear = new Date(now).getFullYear();
  const [year, setYear] = useState(thisYear);
  const [creating, setCreating] = useState(false);
  const festivals = festivalsOf(rawContent, live);
  const rows = useMemo(() => planYear(festivalsOf(rawContent, live), year), [live, year]);
  const resting = festivals.filter((f) => !rows.some((r) => r.festival.id === f.id));
  const overlaps = overlapsOf(rows.filter((r) => !live.disabledEvents.includes(r.festival.id)));
  const add = canEdit && (
    <Button icon="plus" onClick={() => setCreating(true)}>
      {t.newFestival}
    </Button>
  );
  const row = (festival: EventDef, stretches: YearRow['stretches']) => (
    <FestivalRow
      key={festival.id}
      festival={festival}
      stretches={stretches}
      year={year}
      live={live}
      now={now}
      onToggle={(on) => edit((old) => ({ ...old, disabledEvents: setMember(old.disabledEvents, festival.id, !on) }))}
    />
  );
  return (
    <>
      {overlaps.length > 0 && (
        <Note tone="warn" title={t.overlapTitle}>
          <ul>
            {overlaps.map((o) => (
              <li key={`${o.a.id}-${o.b.id}`}>{t.overlap(o.a.name, o.b.name, plural(o.days, 'day'))}</li>
            ))}
          </ul>
        </Note>
      )}
      <Card title={t.calendar} text={t.calendarText} action={add}>
        <div className="year">
          <div className="year-row year-head">
            <div className="row year-switch">
              <IconButton
                icon="left"
                label={t.previousYear}
                disabled={year <= thisYear}
                onClick={() => setYear(year - 1)}
              />
              <strong className="nums" aria-live="polite">
                {year}
              </strong>
              <IconButton
                icon="right"
                label={t.nextYear}
                disabled={year >= thisYear + 5}
                onClick={() => setYear(year + 1)}
              />
            </div>
            <div className="year-months" aria-hidden="true">
              {monthStarts(year).map((day, m) => (
                <span key={day} style={{ left: percentOf(day, year) }}>
                  {MONTHS[m]!.charAt(0)}
                  <span>{MONTHS[m]!.slice(1)}</span>
                </span>
              ))}
            </div>
          </div>
          <ul>
            {rows.map((r) => row(r.festival, r.stretches))}
            {resting.map((f) => row(f, []))}
          </ul>
          {year === thisYear && (
            <div className="year-row year-foot" aria-hidden="true">
              <span />
              <div className="year-track">
                <span style={{ left: percentOf(dayInYear(now, year) + 0.5, year) }}>{t.today}</span>
              </div>
            </div>
          )}
        </div>
      </Card>
      {creating && (
        <NewFestival
          taken={festivals.map((f) => f.id)}
          onClose={() => setCreating(false)}
          onCreate={(id, name) => {
            edit((old) => putFestival(old, newFestival(id, name), rawContent));
            go(hrefOf('live', ['festivals', id]));
          }}
        />
      )}
    </>
  );
}

const barColors = (festival: EventDef): CSSProperties => {
  const [top, bottom] = festival.theme.sky ?? [
    festival.theme.accent ?? 'var(--chart-1)',
    festival.theme.accent ?? 'var(--chart-1)',
  ];
  return { background: `linear-gradient(90deg, ${top}, ${bottom})` };
};

function FestivalRow({
  festival,
  stretches,
  year,
  live,
  now,
  onToggle,
}: {
  festival: EventDef;
  stretches: YearRow['stretches'];
  year: number;
  live: LiveConfig;
  now: number;
  onToggle: (on: boolean) => void;
}) {
  const on = !live.disabledEvents.includes(festival.id);
  const today = dayInYear(now, year);
  const name = festival.name || festival.id;
  const last = stretches.at(-1);
  const changed =
    byId(live.events, festival.id) && !sameData(byId(live.events, festival.id), byId(rawContent.events, festival.id));
  return (
    <li className="year-row" data-off={!on || undefined}>
      <div className="year-name">
        <a href={hrefOf('live', ['festivals', festival.id])}>{name}</a>
        <span className="muted">{windowText(festival.window)}</span>
      </div>
      <div className="year-track">
        {monthStarts(year).map((day) => (
          <span key={day} className="year-month" style={{ left: percentOf(day, year) }} />
        ))}
        {today >= 0 && today < daysInYear(year) && (
          <span className="year-today" style={{ left: percentOf(today + 0.5, year) }} />
        )}
        {stretches.map((s) => (
          <span
            key={s.first}
            className="year-bar"
            style={{
              left: percentOf(s.first, year),
              width: percentOf(s.last - s.first + 1, year),
              ...barColors(festival),
            }}
          />
        ))}
        {!last && <span className="year-none">{t.notInYear}</span>}
      </div>
      <div className="year-state">
        {changed && <OriginBadge festival={festival} live={live} />}
        <StateBadge state={stateOf(festival, live, now)} />
      </div>
      <Switch label={t.onOff(name)} checked={on} onChange={onToggle} />
    </li>
  );
}
