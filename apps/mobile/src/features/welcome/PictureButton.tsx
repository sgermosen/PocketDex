import { StyleSheet } from 'react-native';
import type { IconName } from '../../ui/index.ts';
import { Icon, SPACE, Toy, toyColour, useCrowded, useTheme, Words } from '../../ui/index.ts';

export interface PictureButtonProps {
  icon: IconName;
  label: string;
  kind: 'primary' | 'secondary';
  onPress(): void;
  testID: string;
}

/** One of two answers side by side. The picture is the answer, the word stands below it: both are equally good. */
export function PictureButton({ icon, label, kind, onPress, testID }: PictureButtonProps) {
  const { accent } = useTheme();
  const crowded = useCrowded();
  return (
    <Toy
      label={label}
      colour={toyColour(kind, accent)}
      round={28}
      thick={8}
      onPress={onPress}
      style={styles.button}
      faceStyle={styles.face}
      testID={testID}
    >
      <Icon name={icon} size={crowded ? 44 : 52} />
      <Words kind="buttonBig" align="center" lines={1} minimumFontScale={0.7}>
        {label}
      </Words>
    </Toy>
  );
}

const styles = StyleSheet.create({
  button: { flex: 1 },
  face: { gap: SPACE.hair, paddingTop: SPACE.small, paddingBottom: SPACE.medium, paddingHorizontal: SPACE.small },
});
