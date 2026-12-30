import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, colours, Icon, SPACE, TOUCH_BIG, useText, Words } from '../../ui/index.ts';
import type { Step } from './poster.ts';

/** The one big button below the poster: a present, or a walk. */
export function NextStep({ step, busy, onCollect }: { step: Step; busy: boolean; onCollect: (id: string) => void }) {
  const t = useText();
  const content = useGame((g) => g.content);
  if (busy)
    // in the place of the button, and as high: a second touch finds nothing to take by mistake
    return (
      <View style={styles.did}>
        <Icon name="sign-check" size={34} color={colours.good} />
        <Words kind="buttonBig" color="good">
          {t('common.button.done')}
        </Words>
      </View>
    );
  if (step.do === 'collect')
    return (
      <Button
        label={t('quests.collect')}
        hint={content.questById.get(step.id)?.title}
        icon="gift"
        size="big"
        wide
        onPress={() => onCollect(step.id)}
        testID="collect"
      />
    );
  return (
    <Button
      label={t('common.button.letsGo')}
      icon="walk"
      size="big"
      wide
      onPress={() => nav.reset('globe')}
      testID="walk"
    />
  );
}

const styles = StyleSheet.create({
  did: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    minHeight: TOUCH_BIG,
    borderRadius: 28,
    backgroundColor: colours.paper,
  },
});
