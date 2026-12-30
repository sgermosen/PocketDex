/** The first row of the overview: the four numbers that docs/ENGAGEMENT.md steers by. None of them grows by more time on the screen. */
import type { AdminMetrics } from '@game/core';
import { BALANCE } from '@game/core';
import type { ReactNode } from 'react';
import { change } from '../../charts/scale.ts';
import { Meter } from '../../charts/small.tsx';
import { percent, plural } from '../../lib/format.ts';
import { Icon } from '../../ui/icon.tsx';
import { t } from './texts.ts';
import { TooFew } from './too-few.tsx';

/** From here on they are good: docs/MARKETING.md, section 11. */
const GOOD = { together: 0.6, campfire: 0.7, weekSix: 0.5 } as const;

export function Charter({ charter }: { charter: AdminMetrics['charter'] }) {
  const { together, campfire, metersPerMinute, metersPerMinuteBefore, weekSix } = charter;
  const isIncomplete = [together, campfire, metersPerMinute, weekSix].includes(null);
  return (
    <section className="card charter">
      <div className="card-head">
        <div className="grow">
          <h2>{t.charter}</h2>
          <p>{t.charterText}</p>
        </div>
      </div>
      <div className="steer">
        <Share name={t.asTwo} text={t.asTwoText} value={together} good={GOOD.together} />
        <Share
          name={t.campfire}
          text={t.campfireText(BALANCE.limits.forgottenOutingHours)}
          value={campfire}
          good={GOOD.campfire}
        />
        <Steer name={t.pace} text={t.paceText} value={metersPerMinute === null ? null : metres(metersPerMinute)}>
          {metersPerMinute !== null && <Pace now={metersPerMinute} before={metersPerMinuteBefore} />}
        </Steer>
        <Share
          name={t.weekSix}
          text={t.weekSixText(weekSix ? plural(weekSix.families, 'family', 'families') : t.families.toLowerCase())}
          value={weekSix?.share ?? null}
          good={GOOD.weekSix}
        />
      </div>
      {isIncomplete && <p className="muted small">{t.smallGroup(BALANCE.limits.smallGroup)}</p>}
    </section>
  );
}

function Steer({
  name,
  text,
  value,
  children,
}: {
  name: string;
  text: string;
  value: string | null;
  children?: ReactNode;
}) {
  return (
    <div>
      <h3>{name}</h3>
      {value === null ? <TooFew /> : <p className="tile-value">{value}</p>}
      {children}
      <p className="muted small">{text}</p>
    </div>
  );
}

/** A share, how far it is and from where on it is good. */
function Share({ name, text, value, good }: { name: string; text: string; value: number | null; good: number }) {
  if (value === null) return <Steer name={name} text={text} value={null} />;
  // what is written must fit to what is said about it: 59.6 % reads as 60 % and is good then
  const isGood = Math.round(value * 100) >= Math.round(good * 100);
  return (
    <Steer name={name} text={text} value={percent(value)}>
      <span className="steer-bar">
        <Meter value={value} label={t.toGoal(name, percent(value), percent(good))} />
        <span className="steer-mark" style={{ insetInlineStart: percent(good) }} />
      </span>
      <p className="steer-state" data-good={isGood}>
        <Icon name={isGood ? 'done' : 'info'} size={16} />
        {isGood ? t.reached(percent(good)) : t.missed(percent(good))}
      </p>
    </Steer>
  );
}

/** It changes slowly, so whoever compares two of them needs the digit behind the point. */
const metres = (value: number): string => `${value.toFixed(value < 100 ? 1 : 0)} m`;

/** There is no number from which on it is good. It has to go up. */
function Pace({ now, before }: { now: number; before: number | null }) {
  if (before === null) return <p className="tile-change">{t.noBefore}</p>;
  const rounded = Math.round((change(now, before) ?? 0) * 100);
  if (!rounded) return <p className="tile-change">{t.same(metres(before))}</p>;
  return (
    <p className="tile-change">
      <strong data-up={rounded > 0}>
        <Icon name={rounded > 0 ? 'arrowUp' : 'arrowDown'} size={15} weight={2.4} />
        {percent(Math.abs(rounded) / 100)} {rounded > 0 ? t.more : t.less}
      </strong>{' '}
      {t.from(metres(before))}
    </p>
  );
}
