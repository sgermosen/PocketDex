import { StyleSheet, View } from 'react-native';
import { Button, SPACE, Speaker, useText } from '../../ui/index.ts';
import type { RealRoom } from './useRealRoom.ts';

export interface RoomSignsProps {
  room: Pick<RealRoom, 'open' | 'hint' | 'leave'>;
  /** The screen has a small button of its own for the way back, because it needs the place. The big one only comes when Wick asks whether we go on. */
  small?: boolean;
}
/** What Wick says while he looks through the camera, and the way back to the picture. The screen decides where it lies. */
export function RoomSigns({ room: { open, hint, leave }, small = false }: RoomSignsProps) {
  const t = useText();
  if (!open || (small && !hint)) return null;
  const asks = hint === 'nothing' || hint === 'noTable';
  return (
    <View style={styles.signs} pointerEvents="box-none" testID="room-signs">
      {hint ? <Speaker text={hint === 'stand' ? t('ar.stand') : t(`ar.sign.${hint}`)} /> : null}
      {small && !asks ? null : (
        <Button
          label={t('ar.button.leave')}
          icon="sign-close"
          // on paper, because nobody knows what the camera sees behind it. And when Wick has just asked whether we go on with the
          // picture, this is the next step
          kind={asks ? 'primary' : 'secondary'}
          feeling="close"
          onPress={leave}
          style={styles.button}
          testID="room-leave"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  signs: { gap: SPACE.small },
  button: { alignSelf: 'center' },
});
