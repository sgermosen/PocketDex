import { StyleSheet, View } from 'react-native';
import { Button, SPACE, Speaker, useText } from '../../ui/index.ts';
import type { RealRoom } from './useRealRoom.ts';

/** What Wick says while he looks through the camera, and the way back to the picture. The screen decides where it lies. */
export function RoomSigns({ room: { open, hint, leave } }: { room: Pick<RealRoom, 'open' | 'hint' | 'leave'> }) {
  const t = useText();
  if (!open) return null;
  return (
    <View style={styles.signs} pointerEvents="box-none" testID="room-signs">
      {hint ? <Speaker text={hint === 'stand' ? t('ar.stand') : t(`ar.sign.${hint}`)} /> : null}
      <Button
        label={t('ar.button.leave')}
        icon="sign-close"
        // on paper, because nobody knows what the camera sees behind it. And when Wick has just asked whether we go on with the
        // picture, this is the next step
        kind={hint === 'nothing' ? 'primary' : 'secondary'}
        feeling="close"
        onPress={leave}
        style={styles.button}
        testID="room-leave"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  signs: { gap: SPACE.small },
  button: { alignSelf: 'center' },
});
