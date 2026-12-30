import type { GameContent } from '@game/core';
import { charmEffect } from '@game/core';
import type { Translator } from '@game/i18n';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import type { IconName } from '../../ui/index.ts';
import { colours, Icon, SHADOW, SPACE, toSay, useTheme, Words } from '../../ui/index.ts';
import type { Ear, Say } from './beats.ts';
import { LOW } from './measures.ts';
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
  return toSay(t(`match.play.${one.move}`), feelsOf(charmEffect(one.element, one.to), t));
}
/** What a wind does to a friend. undefined = nothing special. */
export const feelsOf = (effect: ReturnType<typeof charmEffect>, t: Translator): string | undefined =>
  effect === 'soft' ? t('match.play.windSoft') : effect === 'prickly' ? t('match.play.windPrickly') : undefined;

/** One short line between the guest and the friend. Always in the same place, and it takes no room of its own. */
export function SayLine({ text, icon }: { text: string; icon: IconName }) {
  const { calm } = useTheme();
  const low = useWindowDimensions().height < LOW;
  return (
    <Animated.View
      key={text}
      entering={calm ? FadeIn.duration(160) : ZoomIn.springify().damping(14).stiffness(320)}
      exiting={FadeOut.duration(160)}
      style={styles.line}
      pointerEvents="none"
      testID="match-says"
    >
      <Icon name={icon} size={low ? 24 : 30} />
      <View style={styles.words}>
        <Words kind={low ? 'strong' : 'heading'} maxFontSizeMultiplier={1.2}>
          {text}
        </Words>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: SPACE.small,
    maxWidth: '100%',
    paddingVertical: SPACE.tiny + 2,
    paddingLeft: SPACE.medium,
    paddingRight: SPACE.normal,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  words: { flexShrink: 1 },
});
