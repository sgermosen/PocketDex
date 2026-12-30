/** What Wick says in each beat. Always one or two short sentences, and always about somebody's need, never about a mistake. */
import type { Profile, Species } from '@game/core';
import type { Translator } from '@game/i18n';
import type { SpeakerProps } from '../../ui/index.ts';
import type { Scene, Why } from './beats.ts';
import { helpFor, whyOf } from './beats.ts';
import { HELP_MS } from './pace.ts';

export interface Listeners {
  helper: Profile['helper'];
  /** Somebody has waited or asked for the hint about what it needs. */
  helped: boolean;
  /** The phone reads to them. */
  aloud: boolean;
}

/** null: nobody talks now. In a game, over a ribbon and in front of true colours one voice would already be too much. */
export function wickSays(
  scene: Scene,
  species: Pick<Species, 'mood' | 'element' | 'softSpot'>,
  { helper, helped, aloud }: Listeners,
  t: Translator,
): Pick<SpeakerProps, 'text' | 'face'> | null {
  const { beat, e, hint, found, answer, trail } = scene;
  const { mood, element, softSpot } = species;
  const because = (why: Why): string =>
    why === 'own' && softSpot
      ? softSpot.because
      : t(`common.because.${element}.${why === 'second' ? 'second' : 'first'}`);
  switch (beat) {
    case 'meet':
      return { text: t('encounter.meet.somebody'), face: 'surprised' };

    case 'feel': {
      if (found) return { text: t('encounter.feel.found', { mood: t(`common.mood.${mood}`) }), face: 'laughing' };
      if (hint) return { text: t(`encounter.hint.${mood}`), face: 'calm' };
      const [first, second, third] = e.feelings.map((one, i) => {
        const word = t(`common.mood.${one}`);
        return i ? word.toLocaleLowerCase() : word;
      });
      // whoever cannot read has to hear the three words
      const text = aloud && third ? t('encounter.feel.askAloud', { first: first!, second: second!, third }) : null;
      return { text: text ?? t('encounter.feel.ask'), face: 'happy' };
    }

    case 'soothe': {
      const question = t(e.round > 1 ? 'encounter.soothe.next' : 'encounter.soothe.ask');
      const soft = helped ? helpFor(species, e.charms) : null;
      if (!soft) return { text: question, face: 'happy' };
      const reason = because(soft.why);
      // little ones hear it from the beginning, so they have not heard the question yet
      return { text: HELP_MS[helper] === 0 ? `${question} ${reason}` : reason, face: 'happy' };
    }

    case 'answer': {
      if (!answer) return null;
      const { charm, effect, favouriteTreat } = answer.round;
      if (effect === 'soft') return { text: because(whyOf(species, charm)), face: 'laughing' };
      if (effect === 'prickly') return { text: t(`common.grumble.${element}`), face: 'surprised' };
      return { text: t(favouriteTreat ? 'encounter.soothe.favourite' : 'common.effect.plain'), face: 'happy' };
    }

    case 'walk':
      return {
        text:
          trail > 0
            ? t('encounter.walk.far', { distance: t('common.count.metres', { count: trail }) })
            : t('encounter.walk.here'),
        face: 'calm',
      };

    default:
      return null;
  }
}
