/** Why somebody is paused. The choice decides which letter the family gets, and what happens besides. */
import type { PauseReason } from '@game/core';
import { PAUSE_REASONS } from '@game/core';
import type { Option } from '../ui/field.tsx';
import { SelectField } from '../ui/field.tsx';
import { t as shared } from '../ui/texts.ts';
import { t } from './texts.ts';

export type Choice = PauseReason | '';
/** Whom the pause is for. */
export type PausedWho = 'adult' | 'kid' | 'family';

const OPTIONS: ReadonlyArray<Option<Choice>> = [
  { value: '', label: t.pauseChoose },
  ...PAUSE_REASONS.map((value) => ({ value, label: t.pauseReasons[value] })),
];

const hintOf = (why: Choice, who: PausedWho): string => {
  if (why === '') return t.pauseHints.none;
  if (why === 'danger') return t.pauseHints.danger;
  if (why === 'contact' && who !== 'family') return `${t.pauseHints.letter[who]} ${t.pauseHints.contactAlone}`;
  return why === 'takenOver' ? t.pauseHints.takenOver[who] : t.pauseHints.letter[who];
};

export const PauseWhy = ({
  value,
  who,
  tried,
  onChange,
}: {
  value: Choice;
  who: PausedWho;
  /** Somebody has pressed the button, so a missing choice is said now. */
  tried: boolean;
  onChange: (why: Choice) => void;
}) => (
  <SelectField
    label={t.pauseWhy}
    value={value}
    options={OPTIONS}
    onChange={onChange}
    hint={hintOf(value, who)}
    error={tried && value === '' ? t.pauseWhyMissing : undefined}
  />
);

/** Below the reason for the log. Only the words about a danger stay out of the export of the family. */
export const pauseReasonHint = (why: Choice): string => (why === 'danger' ? t.pauseLogOnly : shared.familyReads);

/** Behind "… is paused." */
export const lettersSaid = (letters: number, why: PauseReason): string => {
  if (why === 'danger') return t.lettersNone;
  return letters ? t.letters(letters) : t.lettersNobody;
};
