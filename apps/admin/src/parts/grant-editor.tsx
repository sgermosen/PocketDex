/** A list of rewards as a form. Used for gifts to players and for the rewards of festival quests. */

import type { Grant } from '@game/core';
import { useMemo } from 'react';
import type { GrantType } from '../lib/grants.ts';
import { emptyGrant, GRANT_TYPES, grantProblem } from '../lib/grants.ts';
import { cosmeticChoices, itemChoices, speciesChoices } from '../lib/names.ts';
import { Button, IconButton } from '../ui/button.tsx';
import { ComboField } from '../ui/combo.tsx';
import { NumberField, SelectField } from '../ui/field.tsx';
import { SpeciesDot } from './species-dot.tsx';
import { t } from './texts.ts';

export function GrantEditor({
  grants,
  onChange,
  types = GRANT_TYPES,
  showProblems,
}: {
  grants: readonly Grant[];
  onChange: (grants: Grant[]) => void;
  /** What can be chosen here. */
  types?: typeof GRANT_TYPES;
  /** After the first try to save. */
  showProblems: boolean;
}) {
  const put = (index: number, grant: Grant): void => onChange(grants.map((g, i) => (i === index ? grant : g)));
  return (
    <div className="lines">
      {grants.map((grant, i) => (
        <div className="line" key={i}>
          <SelectField
            label={t.kind}
            value={grant.type}
            options={types}
            onChange={(type: GrantType) => put(i, emptyGrant(type))}
          />
          <GrantFields
            grant={grant}
            onChange={(g) => put(i, g)}
            problem={showProblems ? grantProblem(grant) : undefined}
          />
          <div className="line-remove">
            <IconButton
              icon="trash"
              label={t.removeLine}
              disabled={grants.length < 2}
              onClick={() => onChange(grants.filter((_, k) => k !== i))}
            />
          </div>
        </div>
      ))}
      <div>
        <Button kind="quiet" small icon="plus" onClick={() => onChange([...grants, emptyGrant('item')])}>
          {t.addLine}
        </Button>
      </div>
    </div>
  );
}

function GrantFields({
  grant,
  onChange,
  problem,
}: {
  grant: Grant;
  onChange: (grant: Grant) => void;
  problem: string | undefined;
}) {
  const species = useMemo(() => speciesChoices().map((c) => ({ ...c, mark: <SpeciesDot id={c.id} /> })), []);
  const pickSpecies = (speciesId: string, change: (id: string) => void) => (
    <ComboField
      label={t.creature}
      choices={species}
      value={speciesId}
      placeholder={t.typeToSearch}
      onPick={change}
      error={speciesId ? undefined : problem}
    />
  );
  switch (grant.type) {
    case 'item':
      return (
        <>
          <ComboField
            label={t.item}
            choices={itemChoices()}
            value={grant.id}
            placeholder={t.typeToSearch}
            onPick={(id) => onChange({ ...grant, id })}
            error={grant.id ? undefined : problem}
          />
          <NumberField
            label={t.quantity}
            min={1}
            value={grant.qty}
            onChange={(qty) => onChange({ ...grant, qty })}
            error={grant.id ? problem : undefined}
          />
        </>
      );
    case 'cosmetic':
      return (
        <ComboField
          label={t.look}
          choices={cosmeticChoices()}
          value={grant.id}
          placeholder={t.typeToSearch}
          onPick={(id) => onChange({ ...grant, id })}
          error={problem}
        />
      );
    case 'creature':
    case 'meet':
      return pickSpecies(grant.speciesId, (speciesId) => onChange({ ...grant, speciesId }));
    case 'seed':
      return (
        <>
          {pickSpecies(grant.speciesId, (speciesId) => onChange({ ...grant, speciesId }))}
          <NumberField
            label={t.metres}
            min={100}
            step={100}
            value={grant.meters}
            onChange={(meters) => onChange({ ...grant, meters })}
            error={grant.speciesId ? problem : undefined}
          />
        </>
      );
    case 'pot':
      return <p className="line-note">{t.potNote}</p>;
    case 'pass':
      return (
        <NumberField
          label={t.days}
          min={1}
          value={grant.days}
          onChange={(days) => onChange({ ...grant, days })}
          error={problem}
        />
      );
    default:
      return (
        <NumberField
          label={t.quantity}
          min={1}
          step={10}
          value={grant.amount}
          onChange={(amount) => onChange({ ...grant, amount })}
          error={problem}
        />
      );
  }
}
