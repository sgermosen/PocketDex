import { StyleSheet, View } from 'react-native';
import type { ManualGesture } from 'react-native-gesture-handler';
import { GestureDetector } from 'react-native-gesture-handler';
import type { Room } from '../room.ts';

/**
 * The whole glass takes the finger, so nobody has to aim. It begins below the upper corners, where the meeting has its buttons. What a
 * game finds under the finger by itself lies below it, all other buttons lie above it. Its own points begin at `room.top`.
 */
export const Glass = ({ room, gesture }: { room: Room; gesture: ManualGesture }) => (
  <GestureDetector gesture={gesture}>
    <View style={[styles.glass, { top: room.top }]} collapsable={false} testID="game-glass" />
  </GestureDetector>
);

const styles = StyleSheet.create({ glass: { ...StyleSheet.absoluteFill } });
