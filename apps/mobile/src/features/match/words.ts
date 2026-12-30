/** What the beats of a Cheer-Off say, in the language of the family. Pure. */
import type { GameContent } from '@game/core';
import { charmEffect } from '@game/core';
import type { Translator } from '@game/i18n';
import type { IconName } from '../../ui/index.ts';
import type { Ear, Say } from './beats.ts';
import type { Friend } from './people.ts';

const TAKES = ['a', 'b', 'c'] as const;

/** What a beat says, in the language of the family and with the names that they gave. */
export function wordsOf(
  one: Say,
  t: Translator,
  team: readonly Friend[],
  content: Pick<GameContent, 'speciesById'>,
): { text: string; icon: IconName } {
  const kind = (id: string) => content.speciesById.get(id);
  switch (one.say) {
    case 'effect':
      return { text: t(`common.effect.${one.effect}`), icon: one.effect === 'soft' ? 'soft-spot' : 'cloud' };
    case 'grade':
      return one.grade === 'miss'
        ? { text: t('match.say.soft'), icon: 'heart' }
        : {
            text: t(`match.say.grade.${one.grade}.${TAKES[one.take]}`),
            icon: one.grade === 'perfect' ? 'spark' : 'star',
          };
    case 'trick':
      return { text: kind(one.species)?.trick.name ?? '', icon: 'glow-up' };
    case 'hug':
      return { text: t(`match.say.hug.${one.grade}.${TAKES[one.take]}`), icon: 'emote-hug' };
    case 'happy':
    case 'warms':
      return { text: t(`match.say.${one.say}`, { name: kind(one.species)?.name ?? '' }), icon: 'heart' };
    case 'comes': {
      const guest = kind(one.species);
      return {
        text: t(guest?.role === 'guardian' ? 'match.say.guardian' : 'match.say.comes', { name: guest?.name ?? '' }),
        icon: 'emote-hi',
      };
    }
    default: {
      const name = team.find(({ uid }) => uid === one.key)?.name ?? kind(one.species)?.name ?? '';
      if (one.say === 'break') return { text: t('match.say.pause', { name }), icon: 'moon' };
      if (one.say === 'swap') return { text: t('match.say.swap', { name }), icon: 'emote-hi' };
      return { text: t('match.say.snack', { name }), icon: 'emote-snack' };
    }
  }
}

/** What a beat shows, for those who listen to it. */
export function heardOf(
  one: Ear,
  t: Translator,
  team: readonly Friend[],
  content: Pick<GameContent, 'speciesById'>,
): string {
  if (one.ear === 'courage') {
    const name = team.find(({ uid }) => uid === one.key)?.name ?? content.speciesById.get(one.species)?.name ?? '';
    return t('match.play.courage', { name, percent: t.percent(one.share) });
  }
  return [t(`match.play.${one.move}`), feelsOf(charmEffect(one.element, one.to), t)].filter(Boolean).join('. ');
}
/** What a wind does to a friend. undefined = nothing special. */
export const feelsOf = (effect: ReturnType<typeof charmEffect>, t: Translator): string | undefined =>
  effect === 'soft' ? t('match.play.windSoft') : effect === 'prickly' ? t('match.play.windPrickly') : undefined;
