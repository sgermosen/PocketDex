import type { MoodId, Species } from '@game/core';
import { FeelingQuestion } from '../../meet/index.ts';
import { GrownUpLine, Speaker, useText, useTheme } from '../../ui/index.ts';
import type { Scene } from './beats.ts';

export interface FeelProps {
  scene: Scene;
  species: Species;
  onGuess(guess: MoodId): void;
  onFound(): void;
}

/** "How does it feel?" It acts its feeling, and two people look at it. */
export function Feel({ scene, species, onGuess, onFound }: FeelProps) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const { e, hint, found } = scene;
  const [first, second, third] = e.feelings.map((mood) => t(`common.mood.${mood}`).toLocaleLowerCase(language));
  const line = found
    ? t('encounter.feel.found', { mood: t(`common.mood.${species.mood}`) })
    : hint
      ? t(`encounter.hint.${species.mood}`)
      : readAloud && first && second && third
        ? t('encounter.feel.askAloud', { first, second, third })
        : t('encounter.feel.ask');
  return (
    <>
      <Speaker text={line} face={found ? 'laughing' : 'calm'} />
      <FeelingQuestion feelings={e.feelings} mood={species.mood} onGuess={onGuess} onFound={onFound} />
      <GrownUpLine text={t('encounter.feel.how')} />
    </>
  );
}
