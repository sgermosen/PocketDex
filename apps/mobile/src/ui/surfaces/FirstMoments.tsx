import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

/** Children touch everything twice, and so does a hand that trembles. Whoever has read what is new needs longer than this. */
export const SECOND_TOUCH_MS = 400;

/**
 * Lies on top of what has just come up and catches the touches of the first moments: the second one of a quick finger was meant for
 * what was there before. Put it in as the last child, with a new key for whatever comes next.
 */
export function FirstMoments() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), SECOND_TOUCH_MS);
    return () => clearTimeout(timer);
  }, []);
  // a phone leaves out a view that shows nothing, and the finger would go through
  return over ? null : <View style={styles.shield} collapsable={false} testID="first-moments" />;
}

const styles = StyleSheet.create({
  // Android looks for sliders, drags and taps on the stage behind everything that has no ground. Nobody sees this one
  shield: { ...StyleSheet.absoluteFill, backgroundColor: '#00000001' },
});
