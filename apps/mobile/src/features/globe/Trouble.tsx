/** One thing that is not right, in one sentence. */
import type { WalkMode } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { services } from '../../services/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Button, Card, Icon, SPACE, useText, Words } from '../../ui/index.ts';
import type { Trouble } from './now.ts';

const SIGN: Record<Trouble, IconName> = {
  tooFast: 'walk',
  outside: 'place-globe',
  asking: 'steps',
  denied: 'steps',
  noMap: 'map',
  weak: 'cloud',
  dusk: 'moon',
};

export function TroubleLine({ trouble, size = 56 }: { trouble: Trouble; size?: number }) {
  const t = useText();
  return (
    <View style={styles.line} accessible accessibilityLiveRegion="polite">
      <Icon name={SIGN[trouble]} size={size} />
      <Words kind="strong" style={styles.words}>
        {t(`home.trouble.${trouble}`)}
      </Words>
    </View>
  );
}

/** The walk goes on, only something about it is good to know. */
export const TroubleNote = ({ trouble }: { trouble: Trouble }) => (
  <Card style={styles.note} round={18}>
    <TroubleLine trouble={trouble} size={36} />
  </Card>
);

/** They are on a bike or in a car. Nothing else is on the screen until that is over. */
export function TooFast() {
  const t = useText();
  return (
    <Card style={styles.stop} testID="too-fast">
      <Icon name={SIGN.tooFast} size={92} />
      <Words kind="title" align="center">
        {t('home.trouble.tooFast')}
      </Words>
    </Card>
  );
}

export interface WaysOutProps {
  trouble: Trouble;
  /** What the grown-up allows. */
  modes: Record<WalkMode, boolean>;
  onMode: (mode: WalkMode) => void;
}
/** What can be done when nobody can walk like this. */
export function WaysOut({ trouble, modes, onMode }: WaysOutProps) {
  const t = useText();
  if (trouble === 'noMap' && modes.steps)
    return (
      <Button
        label={t('home.trouble.countSteps')}
        icon="steps"
        size="big"
        wide
        onPress={() => onMode('steps')}
        testID="use-steps"
      />
    );
  if (trouble !== 'denied') return null;
  return (
    <>
      {modes.stroll ? (
        <Button
          label={t('common.walkMode.stroll')}
          icon="sofa"
          size="big"
          wide
          onPress={() => onMode('stroll')}
          testID="use-sofa"
        />
      ) : null}
      <Button
        label={t('home.trouble.phoneSettings')}
        icon="settings"
        kind="secondary"
        onPress={() => services.device.openSettings()}
        testID="phone-settings"
      />
    </>
  );
}

const styles = StyleSheet.create({
  note: { paddingVertical: SPACE.small, paddingHorizontal: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1 },
  stop: { alignItems: 'center', gap: SPACE.small },
});
