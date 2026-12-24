/** Creatures that do not appear in the wild for now. */

import { content } from '@game/content';
import { useMemo } from 'react';
import { homeOf, speciesChoices, speciesName, title } from '../../lib/names.ts';
import { setMember } from '../../live/config.ts';
import { SpeciesDot } from '../../parts/species-dot.tsx';
import { Button } from '../../ui/button.tsx';
import { Card } from '../../ui/card.tsx';
import { ComboField } from '../../ui/combo.tsx';
import { Empty } from '../../ui/states.tsx';
import type { PartProps } from './live.tsx';
import { creatureTexts as t } from './texts.ts';

export function RestingCreatures({ live, edit, canEdit }: PartProps & { canEdit: boolean }) {
  const choices = useMemo(
    () =>
      speciesChoices((s) => !live.disabledSpecies.includes(s.id) && (s.role ?? 'wild') === 'wild').map((c) => ({
        ...c,
        mark: <SpeciesDot id={c.id} />,
      })),
    [live.disabledSpecies],
  );
  const setResting = (id: string, resting: boolean): void =>
    edit((old) => ({ ...old, disabledSpecies: setMember(old.disabledSpecies, id, resting) }));
  return (
    <Card title={t.title} text={t.text}>
      {canEdit && (
        <div className="add-resting">
          <ComboField
            label={t.add}
            placeholder={t.addPlaceholder}
            choices={choices}
            value=""
            onPick={(id) => setResting(id, true)}
          />
        </div>
      )}
      {live.disabledSpecies.length ? (
        <ul className="resting">
          {live.disabledSpecies.map((id) => {
            const species = content.speciesById.get(id);
            return (
              <li key={id}>
                <SpeciesDot id={id} size={26} />
                <span className="two-lines grow">
                  <span className="strong">{speciesName(id)}</span>
                  <br />
                  <span>{species ? `${title(species.rarity)}, ${t.of(homeOf(species))}` : id}</span>
                </span>
                {canEdit && (
                  <Button small onClick={() => setResting(id, false)}>
                    {t.back}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty icon="moon" title={t.empty}>
          {t.emptyText}
        </Empty>
      )}
    </Card>
  );
}
