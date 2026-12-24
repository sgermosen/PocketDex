/** What a quest asks for. Filters that this form does not know stay in the data and in the description above it. */
import type { EventDef, Objective } from '@game/core';
import { ELEMENTS, MOODS, RARITIES, SEALS } from '@game/core';
import { title } from '../../lib/names.ts';
import { changeKind, OBJECTIVE_KINDS } from '../../lib/objectives.ts';
import type { Option } from '../../ui/field.tsx';
import { NumberField, SelectField } from '../../ui/field.tsx';
import { t } from './texts.ts';

type Of<K extends Objective['kind']> = Extract<Objective, { kind: K }>;

const orAny = <V extends string>(values: readonly V[]): Array<Option<V | ''>> => [
  { value: '', label: t.any },
  ...values.map((value) => ({ value, label: title(value) })),
];

/** A filter that is set to "any" leaves the data completely. */
function withFilter<T extends Objective>(objective: T, key: string, value: string): T {
  const { [key]: _old, ...rest } = objective as Record<string, unknown>;
  return (value ? { ...rest, [key]: value } : rest) as T;
}

export function ObjectiveEditor({
  objective,
  festival,
  onChange,
}: {
  objective: Objective;
  festival: EventDef;
  onChange: (objective: Objective) => void;
}) {
  return (
    <fieldset>
      <legend className="field-label" style={{ marginBottom: 8 }}>
        {t.goal}
      </legend>
      <div className="goal-fields">
        <SelectField
          label={t.goalKind}
          value={objective.kind}
          options={OBJECTIVE_KINDS}
          onChange={(kind) => onChange(changeKind(objective, kind))}
        />
        {objective.kind === 'walk' ? (
          <NumberField
            label={t.metres}
            hint={t.metresHint}
            min={100}
            step={100}
            value={objective.meters}
            onChange={(meters) => onChange({ ...objective, meters })}
          />
        ) : (
          <NumberField
            label={t.count}
            min={1}
            value={objective.count}
            onChange={(count) => onChange({ ...objective, count })}
          />
        )}
        {objective.kind === 'purify' && <PurifyFilters objective={objective} festival={festival} onChange={onChange} />}
        {objective.kind === 'feeling' && (
          <SelectField
            label={t.mood}
            value={objective.mood ?? ''}
            options={orAny(MOODS)}
            onChange={(mood) => onChange(withFilter(objective, 'mood', mood))}
          />
        )}
        {objective.kind === 'ribbon' && (
          <SelectField
            label={t.ribbon}
            value={objective.seal ?? ''}
            options={orAny(SEALS)}
            onChange={(seal) => onChange(withFilter(objective, 'seal', seal))}
          />
        )}
      </div>
    </fieldset>
  );
}

function PurifyFilters({
  objective,
  festival,
  onChange,
}: {
  objective: Of<'purify'>;
  festival: EventDef;
  onChange: (objective: Objective) => void;
}) {
  const set = (key: 'mood' | 'element' | 'rarity' | 'eventId') => (value: string) =>
    onChange(withFilter(objective, key, value));
  return (
    <>
      {(festival.species.length > 0 || objective.eventId) && (
        <SelectField
          label={t.who}
          value={objective.eventId ? 'festival' : 'all'}
          options={[
            { value: 'all', label: t.whoAll },
            { value: 'festival', label: t.whoFestival },
          ]}
          onChange={(who) => set('eventId')(who === 'festival' ? festival.id : '')}
        />
      )}
      <SelectField label={t.mood} value={objective.mood ?? ''} options={orAny(MOODS)} onChange={set('mood')} />
      <SelectField
        label={t.element}
        value={objective.element ?? ''}
        options={orAny(ELEMENTS)}
        onChange={set('element')}
      />
      <SelectField label={t.rarity} value={objective.rarity ?? ''} options={orAny(RARITIES)} onChange={set('rarity')} />
    </>
  );
}
