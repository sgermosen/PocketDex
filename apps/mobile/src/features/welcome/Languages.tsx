import type { Locale } from '@game/i18n';
import { LANGUAGES } from '@game/i18n';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Card, Segmented, SPACE, useText } from '../../ui/index.ts';

const CHOICES = LANGUAGES.map(({ id, name }) => ({ id, label: name }));

/** Every language is written in itself: whoever needs it cannot read the other one. */
export function Languages({ value, onChange }: { value: Locale; onChange(locale: Locale): void }) {
  const t = useText();
  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.place}>
      <Card style={styles.card}>
        <Segmented choices={CHOICES} value={value} onChange={onChange} label={t('onboarding.lantern.language')} />
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', top: 0, right: SPACE.normal, width: 264 },
  card: { padding: SPACE.small },
});
