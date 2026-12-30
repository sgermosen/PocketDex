import type { Locale } from '@game/i18n';
import { createTranslator, LANGUAGES, languageOf } from '@game/i18n';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useDevice } from '../../state/index.ts';
import { Icon, Plate, SPACE, say, useText, useTheme, Words } from '../../ui/index.ts';
import { Group } from './Line.tsx';

/** The word "language" in every language, the one of this moment first: somebody else may have changed it, and wants to find the way back. */
function inAllLanguages(now: Locale): string {
  const all = [now, ...LANGUAGES.map((one) => one.id).filter((id) => id !== now)];
  return all.map((id) => createTranslator(id)('onboarding.lantern.language')).join(' · ');
}

/** `onChoose` is told before all words change their length. */
export function LanguageGroup({ onChoose }: { onChoose(): void }) {
  const t = useText();
  const { language, readAloud } = useTheme();
  const { fontScale } = useWindowDimensions();
  const chosen = useDevice((d) => d.settings.locale);

  const choose = (locale: 'auto' | Locale, name: string): void => {
    if (locale === chosen) return;
    onChoose();
    useDevice.getState().change({ locale });
    if (readAloud) say({ text: name, language: useDevice.getState().locale });
  };
  const plate = (id: 'auto' | Locale, name: string) => (
    <Plate
      key={id}
      label={name}
      selected={id === chosen}
      tick={id === chosen}
      feeling="tab"
      onPress={() => choose(id, name)}
      style={[styles.plate, { flexBasis: LEAST * Math.min(fontScale, 1.7) }]}
      testID={`language-${id}`}
    >
      {id === 'auto' ? <Icon name="phone" size={28} /> : null}
      <Words kind="strong" align="center">
        {name}
      </Words>
    </Plate>
  );
  return (
    <Group title={inAllLanguages(languageOf(language))} picture={<Icon name="sign-language" size={30} />}>
      <View style={styles.plates} accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.lantern.language')}>
        {plate('auto', t('settings.language.auto'))}
        {LANGUAGES.map(({ id, name }) => plate(id, name))}
      </View>
    </Group>
  );
}

/** Points: three of them side by side on the smallest phone. */
const LEAST = 88;
const styles = StyleSheet.create({
  plates: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small },
  plate: { minHeight: 72, gap: SPACE.hair, padding: SPACE.small },
});
