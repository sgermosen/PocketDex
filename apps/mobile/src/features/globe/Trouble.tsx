/** One thing that is not right, in one sentence. */
import type { WalkMode } from '@game/core';
import { StyleSheet } from 'react-native';
import { services } from '../../services/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Button, Card, Icon, Live, SPACE, useText, Words } from '../../ui/index.ts';
import type { Trouble } from './now.ts';

const SIGN: Record<Trouble, IconName> = {
  tooFast: 'walk',
  battery: 'sign-battery',
  outside: 'place-globe',
  asking: 'steps',
  denied: 'steps',
  noMap: 'map',
  weak: 'cloud',
  dusk: 'moon',
  thread: 'thread',
};

export function TroubleLine({ trouble, mode, size = 56 }: { trouble: Trouble; mode: WalkMode; size?: number }) {
  const t = useText();
  // the live map asks for the place, everybody else for the steps
  const place = mode === 'gps' && (trouble === 'asking' || trouble === 'denied');
  const text = t(place ? `home.trouble.place.${trouble}` : `home.trouble.${trouble}`);
  return (
    <Live style={styles.line} accessible says={text}>
      <Icon name={place ? 'map' : SIGN[trouble]} size={size} />
      <Words kind="strong" style={styles.words}>
        {text}
      </Words>
    </Live>
  );
}

/** The walk goes on, only something about it is good to know. `onPress`: something can be done about it on another screen. */
export function TroubleNote({ trouble, mode, onPress }: { trouble: Trouble; mode: WalkMode; onPress?: () => void }) {
  const t = useText();
  return (
    <Card
      style={styles.note}
      round={18}
      {...(onPress ? { onPress, label: t(`home.trouble.${trouble}`) } : {})}
      testID={`trouble-${trouble}`}
    >
      <TroubleLine trouble={trouble} mode={mode} size={36} />
    </Card>
  );
}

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
  /** How they want to walk. */
  mode: WalkMode;
  /** The phone would show its question again. Then nobody needs its settings, and three large buttons do not fit on a small phone. */
  askable: boolean;
  /** What the grown-up allows. */
  modes: Record<WalkMode, boolean>;
  onMode: (mode: WalkMode) => void;
}
/** What can be done when nobody can walk like this. The first one is the large button. */
export function WaysOut({ trouble, mode, askable, modes, onMode }: WaysOutProps) {
  const t = useText();
  const count: Way = {
    label: t('home.trouble.countSteps'),
    icon: 'steps',
    onPress: () => onMode('steps'),
    testID: 'use-steps',
  };
  const sofa: Way = {
    label: t('common.walkMode.stroll'),
    icon: 'sofa',
    onPress: () => onMode('stroll'),
    testID: 'use-sofa',
  };
  const again: Way = {
    label: t('home.trouble.askAgain'),
    icon: mode === 'gps' ? 'map' : 'steps',
    onPress: () => onMode(mode),
    testID: 'ask-again',
  };
  const settings: Way = {
    label: t('home.trouble.phoneSettings'),
    icon: 'settings',
    onPress: () => services.device.openSettings(),
    testID: 'phone-settings',
    small: true,
  };
  const ways = ((): Way[] => {
    if (trouble === 'noMap') return modes.steps ? [count] : [];
    if (trouble !== 'denied') return [];
    // steps need no place: whoever stands on the street already walks on with them, and nobody has to say yes after a no
    if (mode === 'gps' && modes.steps) return [count, askable ? again : settings];
    const home = modes.stroll ? [sofa] : [];
    return askable ? [again, ...home] : [...home, settings];
  })();
  return ways.map(({ small, ...way }, i) => (
    <Button
      key={way.testID}
      {...way}
      // two large buttons would push the round ones under the ribbon on a small phone
      {...(i === 0 && !small ? { size: 'big' as const, wide: true } : { kind: 'secondary' as const })}
    />
  ));
}
interface Way {
  label: string;
  icon: IconName;
  onPress: () => void;
  testID: string;
  /** Never the large one: it leads out of the game. */
  small?: true;
}

const styles = StyleSheet.create({
  note: { paddingVertical: SPACE.small, paddingHorizontal: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1 },
  stop: { alignItems: 'center', gap: SPACE.small },
});
