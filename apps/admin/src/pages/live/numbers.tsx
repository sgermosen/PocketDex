/** Multipliers of the economy and switches of the app. */

import type { LiveConfig } from '@game/core';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { percent } from '../../lib/format.ts';
import { title } from '../../lib/names.ts';
import { MULTIPLIER_LIMITS } from '../../live/check.ts';
import { MULTIPLIER_NAMES } from '../../live/diff.ts';
import { Badge } from '../../ui/badge.tsx';
import { Button, IconButton } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { NumberField, Switch, TextField } from '../../ui/field.tsx';
import type { PartProps } from './live.tsx';
import { numberTexts as t } from './texts.ts';

type Multiplier = keyof LiveConfig['multipliers'];

export function Numbers({ live, edit, canEdit }: PartProps & { canEdit: boolean }) {
  return (
    <>
      <Card title={t.multipliers} text={t.multipliersText}>
        {(Object.keys(MULTIPLIER_NAMES) as Multiplier[]).map((key) => (
          <MultiplierRow
            key={key}
            name={key}
            value={live.multipliers[key]}
            onChange={(value) => edit((old) => ({ ...old, multipliers: { ...old.multipliers, [key]: value } }))}
          />
        ))}
      </Card>
      <Switches live={live} edit={edit} canEdit={canEdit} />
    </>
  );
}

function meaning(value: number): string {
  if (value === 1 || Number.isNaN(value)) return t.normal;
  return value > 1 ? t.more(percent(value - 1)) : t.less(percent(1 - value));
}

function MultiplierRow({
  name,
  value,
  onChange,
}: {
  name: Multiplier;
  value: number;
  onChange: (value: number) => void;
}) {
  const { min, max, calm } = MULTIPLIER_LIMITS;
  const allowed = value >= min && value <= max;
  const far = allowed && (value < calm[0] || value > calm[1]);
  return (
    <div className="setting">
      <div className="setting-text">
        <h3>{MULTIPLIER_NAMES[name]}</h3>
        <p>{t.names[name]}</p>
      </div>
      <span className="multiplier-meaning">
        {far && <Badge tone="warn">{t.outside}</Badge>}
        <span className={value === 1 ? 'muted' : 'strong'}>{meaning(value)}</span>
      </span>
      <div className="multiplier-field">
        <NumberField
          label={t.factor(MULTIPLIER_NAMES[name])}
          hideLabel
          min={min}
          max={max}
          step={0.05}
          value={value}
          onChange={onChange}
          error={allowed ? undefined : `${min} to ${max}`}
        />
      </div>
    </div>
  );
}

/** 'sellShortcuts' -> 'Sell shortcuts' */
const readable = (key: string): string => title(key.replace(/([A-Z])/g, (letter) => ` ${letter.toLowerCase()}`));

function Switches({ live, edit, canEdit }: PartProps & { canEdit: boolean }) {
  const setFlag = (key: string, on: boolean): void => edit((old) => ({ ...old, flags: { ...old.flags, [key]: on } }));
  const dropFlag = (key: string): void =>
    edit((old) => ({ ...old, flags: Object.fromEntries(Object.entries(old.flags).filter(([k]) => k !== key)) }));
  const keys = [...new Set([...Object.keys(t.known), ...Object.keys(live.flags)])];
  return (
    <Card title={t.switches} text={t.switchesText}>
      {keys.map((key) => (
        <div className="setting" key={key}>
          <div className="setting-text">
            <h3>
              {readable(key)} <code className="muted">{key}</code>
            </h3>
            <p>{t.known[key] ?? t.unknown}</p>
          </div>
          {canEdit && !(key in t.known) && <IconButton icon="trash" label={t.remove} onClick={() => dropFlag(key)} />}
          <Switch label={readable(key)} checked={live.flags[key] ?? false} onChange={(on) => setFlag(key, on)} />
        </div>
      ))}
      {canEdit && <AddSwitch taken={keys} onAdd={(key) => setFlag(key, true)} />}
    </Card>
  );
}

function AddSwitch({ taken, onAdd }: { taken: readonly string[]; onAdd: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const [tried, setTried] = useState(false);
  const problem = !/^[a-z][A-Za-z0-9]{2,40}$/.test(key) ? t.addProblem : taken.includes(key) ? t.addTaken : undefined;
  const add = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    if (problem) return;
    onAdd(key);
    setOpen(false);
    setKey('');
    setTried(false);
  };
  if (!open) {
    return (
      <Button kind="quiet" small icon="plus" onClick={() => setOpen(true)}>
        {t.add}
      </Button>
    );
  }
  return (
    <form className="add-switch" onSubmit={add} noValidate>
      <TextField
        label={t.addName}
        hint={t.addHint}
        value={key}
        onChange={setKey}
        spellCheck={false}
        autoCapitalize="none"
        autoFocus
        error={tried ? problem : undefined}
      />
      <Button type="submit">{t.addConfirm}</Button>
    </form>
  );
}
