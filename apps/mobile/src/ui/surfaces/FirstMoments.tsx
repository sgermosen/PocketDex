import { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** Children touch everything twice, and so does a hand that trembles. Whoever has read what is new needs longer than this. */
const SECOND_TOUCH_MS = 400;

/**
 * Lies on top of what has just come up and catches the touches of the first moments: the second one of a quick finger was meant for
 * what was there before. Put it in as the last child, with a new key for whatever comes next.
 */
export function FirstMoments() {
  const [over, setOver] = useState(false);
  const end = useCallback(() => setOver(true), []);
  return over ? null : <Shield onEnd={end} />;
}

const Shield = memo(function Shield({ onEnd }: { onEnd: () => void }) {
  const since = useSharedValue(0);
  // a slow phone needs a while until the first picture of what is new, and fingers do not wait: the time begins with that picture
  useFrameCallback(({ timestamp, timeSincePreviousFrame }) => {
    'worklet';
    if (timeSincePreviousFrame === null) return;
    if (since.value === 0) since.value = timestamp;
    else if (timestamp - since.value > SECOND_TOUCH_MS) scheduleOnRN(onEnd);
  });
  // a phone leaves out a view that shows nothing, and the finger would go through
  return <View style={styles.shield} collapsable={false} testID="first-moments" />;
});

const styles = StyleSheet.create({
  // Android looks for sliders, drags and taps on the stage behind everything that has no ground. Nobody sees this one
  shield: { ...StyleSheet.absoluteFill, backgroundColor: '#00000001' },
});
