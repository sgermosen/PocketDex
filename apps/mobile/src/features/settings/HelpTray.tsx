import type { Profile } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Icon, Page, Plate, SPACE, Speaker, toSay, useText, Wick, Words } from '../../ui/index.ts';
import { useAnswer } from './voice.ts';

type Helper = Profile['helper'];
const ANSWERS: readonly Helper[] = ['little', 'classic', 'explorer'];
/** Points. On a narrow phone the words need the room, so that the third answer can be seen without looking for it. */
const NARROW = 360;

/** Wick asks how much he may help. Whoever cannot read counts the flames, and one of them sleeps until it is needed. */
export function HelpTray() {
  const t = useText();
  const answer = useAnswer();
  const helper = useGame((g) => g.player.profile.helper);
  const flame = useWindowDimensions().width < NARROW ? 42 : 52;

  const choose = (next: Helper): void => {
    if (next !== helper) useGame.getState().run({ type: 'profile.update', patch: { helper: next } });
    answer(toSay(t(`settings.help.${next}.name`), t(`settings.help.${next}.text`)), 'wick');
  };
  return (
    <Page title={t('settings.help.title')} onBack={nav.back} backSign="close" testID="help">
      <Speaker text={t('settings.help.ask')} face="happy" />
      <View style={styles.answers} accessibilityRole="radiogroup" accessibilityLabel={t('settings.help.title')}>
        {ANSWERS.map((id) => {
          const [name, text] = [t(`settings.help.${id}.name`), t(`settings.help.${id}.text`)];
          return (
            <Plate
              key={id}
              label={toSay(name, text)}
              selected={id === helper}
              tick={id === helper}
              onPress={() => choose(id)}
              style={styles.answer}
              testID={`help-${id}`}
            >
              <View style={[styles.flames, { width: flame * 2 }]}>
                <HelpPicture helper={id} size={flame} alight={id === helper} />
              </View>
              <View style={styles.words}>
                <Words kind="heading" accessibilityRole="text">
                  {name}
                </Words>
                <Words kind="label" color="soft">
                  {text}
                </Words>
              </View>
            </Plate>
          );
        })}
      </View>
      <Words kind="label" color="soft" align="center">
        {t('settings.help.when')}
      </Words>
    </Page>
  );
}

/** As many flames as there is help. Only what is chosen is alight and moves: a page to find rest on has no fireworks. */
export function HelpPicture({ helper, size, alight = false }: { helper: Helper; size: number; alight?: boolean }) {
  const flame = (points: number) => (alight ? <Wick size={points} /> : <Icon name="wick" size={points} />);
  if (helper === 'explorer') return <Icon name="wick-asleep" size={size} />;
  if (helper === 'classic') return flame(size);
  const small = size * 0.62;
  return (
    <View style={styles.many}>
      {flame(small)}
      <View style={{ marginHorizontal: -size * 0.12 }}>{flame(size)}</View>
      {flame(small)}
    </View>
  );
}

const styles = StyleSheet.create({
  answers: { gap: SPACE.medium },
  answer: {
    flexDirection: 'row',
    gap: SPACE.medium,
    paddingVertical: SPACE.medium,
    paddingHorizontal: SPACE.medium,
  },
  flames: { alignItems: 'center' },
  many: { flexDirection: 'row', alignItems: 'flex-end' },
  words: { flex: 1, minWidth: 0, gap: 2 },
});
