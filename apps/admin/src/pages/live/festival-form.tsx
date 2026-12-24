/** Words, time, bonus and look of a festival. Every change goes into the draft right away. */

import { content, rawContent } from '@game/content';
import type { EventDef, RealmTheme } from '@game/core';
import { useState } from 'react';
import { hrefOf } from '../../hooks/use-route.ts';
import { speciesName, title } from '../../lib/names.ts';
import { BONUS_LIMITS } from '../../live/check.ts';
import { lengthOf, repeatWindow, setBonus } from '../../live/festival.ts';
import { SpeciesDot } from '../../parts/species-dot.tsx';
import { Card } from '../../ui/card.tsx';
import { Field, NumberField, Segmented, SelectField, TextArea, TextField } from '../../ui/field.tsx';
import { t } from './texts.ts';

interface FormProps {
  festival: EventDef;
  onChange: (festival: EventDef) => void;
}

/** The content check has the last word; these only show how much room is left. */
export const FESTIVAL_ROOM = { name: 40, tagline: 80, description: 220 } as const;

export function FestivalForm({ festival, onChange }: FormProps) {
  const set = (patch: Partial<EventDef>): void => onChange({ ...festival, ...patch });
  return (
    <>
      <Card title={t.words} text={t.toneHint}>
        <div className="stack">
          <TextField label={t.name} value={festival.name} onChange={(name) => set({ name })} max={FESTIVAL_ROOM.name} />
          <TextField
            label={t.tagline}
            value={festival.tagline}
            onChange={(tagline) => set({ tagline })}
            max={FESTIVAL_ROOM.tagline}
          />
          <TextArea
            label={t.description}
            value={festival.description}
            onChange={(description) => set({ description })}
            max={FESTIVAL_ROOM.description}
            rows={3}
          />
        </div>
      </Card>
      <TimeCard festival={festival} onChange={onChange} />
      <CreatureCard festival={festival} onChange={onChange} />
      <LookCard festival={festival} onChange={onChange} />
    </>
  );
}

const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, '0'),
  label: new Date(2024, i, 1).toLocaleDateString('en', { month: 'long' }),
}));

/** Day and month without a year, as 'MM-DD'. */
function MonthDayField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [month = '01', day = '01'] = value.split('-');
  return (
    <fieldset className="month-day">
      <legend className="field-label">{label}</legend>
      <select
        className="input"
        aria-label={`${label}: ${t.day}`}
        value={day}
        onChange={(e) => onChange(`${month}-${e.target.value}`)}
      >
        {DAYS.map((d) => (
          <option key={d} value={d}>
            {Number(d)}
          </option>
        ))}
      </select>
      <select
        className="input"
        aria-label={`${label}: ${t.month}`}
        value={month}
        onChange={(e) => onChange(`${e.target.value}-${day}`)}
      >
        {MONTHS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

function TimeCard({ festival, onChange }: FormProps) {
  const { window } = festival;
  const set = (next: EventDef['window']): void => onChange({ ...festival, window: next });
  const days = lengthOf(window);
  return (
    <Card title={t.time}>
      <div className="stack">
        <div>
          <Segmented
            label={t.repeats}
            value={'start' in window ? 'yearly' : 'once'}
            options={[
              { value: 'yearly', label: t.yearly },
              { value: 'once', label: t.once },
            ]}
            onChange={(value) => set(repeatWindow(window, value === 'yearly', Date.now()))}
          />
        </div>
        <div className="form-pair">
          {'start' in window ? (
            <>
              <MonthDayField label={t.firstDay} value={window.start} onChange={(start) => set({ ...window, start })} />
              <MonthDayField label={t.lastDay} value={window.end} onChange={(end) => set({ ...window, end })} />
            </>
          ) : (
            <>
              <TextField
                label={t.firstDay}
                type="date"
                value={window.from}
                onChange={(from) => set({ ...window, from })}
              />
              <TextField label={t.lastDay} type="date" value={window.to} onChange={(to) => set({ ...window, to })} />
            </>
          )}
        </div>
        <p className="muted small">
          {days !== undefined && days > 0 && `${t.lasts(days)} `}
          {'start' in window && window.end < window.start && `${t.acrossYears} `}
          {t.lastsLong}
        </p>
      </div>
    </Card>
  );
}

type Stat = keyof typeof t.bonusNames;

function CreatureCard({ festival, onChange }: FormProps) {
  const share = Math.round(festival.spawnShare * 100);
  return (
    <Card title={t.creatures}>
      <div className="stack" style={{ gap: 20 }}>
        {festival.species.length > 0 ? (
          <>
            <div>
              <h3 style={{ marginBottom: 8 }}>{t.festivalCreatures}</h3>
              <ul className="chips">
                {festival.species.map((id) => (
                  <li key={id}>
                    <a className="chip" href={hrefOf('content', ['creatures', id])}>
                      <SpeciesDot id={id} />
                      {speciesName(id)}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <Field label={t.share} hint={t.shareHint}>
              {(control) => (
                <div className="range">
                  <input
                    {...control}
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={share}
                    onChange={(e) => onChange({ ...festival, spawnShare: Number(e.target.value) / 100 })}
                  />
                  <output className="nums strong">{share} %</output>
                </div>
              )}
            </Field>
          </>
        ) : (
          <p className="muted">{t.shareNone}</p>
        )}
        <fieldset>
          <legend className="field-label">{t.bonus}</legend>
          <p className="field-hint">{t.bonusHint}</p>
          <div className="bonus-fields">
            {(Object.keys(t.bonusNames) as Stat[]).map((stat) => (
              <NumberField
                key={stat}
                label={t.bonusNames[stat]}
                min={BONUS_LIMITS.min}
                max={BONUS_LIMITS.max}
                step={0.25}
                value={festival.bonus?.[stat] ?? 1}
                onChange={(times) => onChange(setBonus(festival, stat, times))}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </Card>
  );
}

/** Icons that the app surely has: the ones of the festivals that came with it. */
const icons = [...new Set(rawContent.events.map((e) => e.theme.icon))].sort();
const particles = Object.keys(t.particleNames) as Array<RealmTheme['particles']>;

function LookCard({ festival, onChange }: FormProps) {
  const { theme } = festival;
  const set = (patch: Partial<EventDef['theme']>): void => onChange({ ...festival, theme: { ...theme, ...patch } });
  const usual = content.realms[0]?.theme;
  const sky = theme.sky ?? usual?.sky ?? ['#4a5a9a', '#ffd0a0'];
  return (
    <Card title={t.look}>
      <div className="look-fields">
        <SelectField
          label={t.icon}
          value={theme.icon}
          options={(icons.includes(theme.icon) ? icons : [theme.icon, ...icons]).map((value) => ({
            value,
            label: title(value),
          }))}
          onChange={(icon) => set({ icon })}
        />
        <SelectField<RealmTheme['particles'] | ''>
          label={t.particles}
          value={theme.particles ?? ''}
          options={[
            { value: '', label: t.asGlobe },
            ...particles.map((value) => ({ value, label: t.particleNames[value] })),
          ]}
          onChange={(value) => {
            const { particles: _old, ...rest } = theme;
            onChange({ ...festival, theme: value ? { ...rest, particles: value } : rest });
          }}
        />
        <ColorField label={t.skyTop} value={sky[0]} onChange={(top) => set({ sky: [top, sky[1]] })} />
        <ColorField label={t.skyBottom} value={sky[1]} onChange={(bottom) => set({ sky: [sky[0], bottom] })} />
        <ColorField
          label={t.accent}
          value={theme.accent ?? usual?.accent ?? '#ffb648'}
          onChange={(accent) => set({ accent })}
        />
      </div>
    </Card>
  );
}

const isColor = (text: string): boolean => /^#[0-9a-f]{6}$/i.test(text);

/** The colour picker of the browser, and the hex value for exact work. */
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  const [text, setText] = useState(value);
  const shown = isColor(text) && text.toLowerCase() !== value.toLowerCase() ? value : text;
  return (
    <Field label={label} error={isColor(text) ? undefined : '#rrggbb'}>
      {(control) => (
        <div className="row" style={{ gap: 8 }}>
          <input
            type="color"
            className="input input-color"
            aria-label={`${label}: colour`}
            value={value}
            onChange={(e) => {
              setText(e.target.value);
              onChange(e.target.value);
            }}
          />
          <input
            {...control}
            className="input mono"
            value={shown}
            maxLength={7}
            spellCheck={false}
            onChange={(e) => {
              setText(e.target.value);
              if (isColor(e.target.value)) onChange(e.target.value.toLowerCase());
            }}
          />
        </div>
      )}
    </Field>
  );
}
