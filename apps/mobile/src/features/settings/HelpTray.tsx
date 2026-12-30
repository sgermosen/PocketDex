import type { Profile } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Icon, Page, Plate, SPACE, Speaker, say, toSay, useText, useTheme, Wick, Words } from '../../ui/index.ts';

type Helper = Profile['helper'];
const ANSWERS: readonly Helper[] = ['little', 'classic', 'explorer'];

/** Wick asks how much he may help. Whoever cannot read counts the flames, and one of them sleeps until it is needed. */
export function HelpTray() {
  const t = useText();
  const { language, readAloud } = useTheme();
  const helper = useGame((g) => g.player.profile.helper);

  const choose = (next: Helper): void => {
    if (next !== helper) useGame.getState().run({ type: 'profile.update', patch: { helper: next } });
    if (readAloud)
      say({ text: toSay(t(`settings.help.${next}.name`), t(`settings.help.${next}.text`)), who: 'wick', language });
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
              <View style={styles.flames}>
                <HelpPicture helper={id} size={52} />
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

/** As many flames as there is help. */
export function HelpPicture({ helper, size }: { helper: Helper; size: number }) {
  if (helper === 'explorer') return <Icon name="wick-asleep" size={size} />;
  if (helper === 'classic') return <Wick size={size} />;
  const small = size * 0.62;
  return (
    <View style={styles.many}>
      <Wick size={small} />
      <View style={{ marginHorizontal: -size * 0.12 }}>
        <Wick size={size} />
      </View>
      <Wick size={small} />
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
  flames: { width: 104, alignItems: 'center' },
  many: { flexDirection: 'row', alignItems: 'flex-end' },
  words: { flex: 1, minWidth: 0, gap: 2 },
});
