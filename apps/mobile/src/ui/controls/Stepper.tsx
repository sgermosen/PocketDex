import { StyleSheet, View } from 'react-native';
import { feel } from '../feel.ts';
import { Live } from '../text/Live.tsx';
import { Words } from '../text/Words.tsx';
import { SPACE, TOUCH } from '../theme/tokens.ts';
import { IconButton } from './IconButton.tsx';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  /** Text for "less" and "more", read by screen readers. */
  lessLabel: string;
  moreLabel: string;
  format?: (value: number) => string;
  testID?: string;
}

/** Less, a number, more. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label,
  lessLabel,
  moreLabel,
  format = String,
  testID,
}: StepperProps) {
  const to = (next: number): void => {
    feel.step();
    onChange(Math.min(max, Math.max(min, next)));
  };
  return (
    <View testID={testID} style={styles.row} accessibilityLabel={label}>
      <IconButton
        icon="sign-minus"
        label={lessLabel}
        disabled={value <= min}
        feeling={null}
        onPress={() => to(value - step)}
      />
      {/* whoever touches five times wants to hear the fifth number, not all of them */}
      <Live style={styles.value} says={format(value)} how="assertive">
        <Words kind="heading" lines={1} align="center">
          {format(value)}
        </Words>
      </Live>
      <IconButton
        icon="sign-plus"
        label={moreLabel}
        disabled={value >= max}
        feeling={null}
        onPress={() => to(value + step)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  value: { minWidth: TOUCH, flexShrink: 1, justifyContent: 'center' },
});
