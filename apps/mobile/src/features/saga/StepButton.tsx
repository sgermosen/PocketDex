import { StyleSheet, View } from 'react-native';
import type { IconName } from '../../ui/index.ts';
import { Icon, SPACE, TOUCH_BIG, Toy, useTheme, Words } from '../../ui/index.ts';

export interface StepButtonProps {
  icon: IconName;
  /** Small, above the name: "Go on". */
  over: string;
  /** Name of a stage. Some of them are longer than a big button. */
  name: string;
  /** Both in one sentence. */
  label: string;
  onPress: () => void;
  testID?: string;
}

/** The one big step when it leads to a stage: what happens, and below it the name of the stage. */
export function StepButton({ icon, over, name, label, onPress, testID }: StepButtonProps) {
  const { accent } = useTheme();
  return (
    <Toy
      label={label}
      onPress={onPress}
      colour={accent}
      round={28}
      thick={8}
      style={styles.button}
      faceStyle={styles.face}
      testID={testID}
    >
      <Icon name={icon} size={46} />
      <View style={styles.words}>
        <Words kind="label" lines={1}>
          {over}
        </Words>
        <Words kind="button" lines={2}>
          {name}
        </Words>
      </View>
    </Toy>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: TOUCH_BIG, alignSelf: 'stretch' },
  face: {
    flexDirection: 'row',
    gap: SPACE.medium,
    paddingVertical: SPACE.tiny,
    paddingHorizontal: SPACE.normal,
    minHeight: TOUCH_BIG - 8,
  },
  words: { flexShrink: 1 },
});
