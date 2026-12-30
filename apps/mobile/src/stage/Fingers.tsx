/** An invisible layer over the 3D view. Buttons of the screens lie above it; whatever they do not catch moves the camera or taps things. */
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import * as hands from './hands.ts';

export function Fingers() {
  const drag = usePanGesture({
    runOnJS: true,
    disableReanimated: true,
    maxPointers: 2,
    minDistance: 8,
    averageTouches: true,
    onBegin: hands.begin,
    onActivate: hands.down,
    onUpdate: hands.drag,
    onDeactivate: hands.letGo,
    onFinalize: hands.up,
  });
  const pinch = usePinchGesture({ runOnJS: true, disableReanimated: true, onUpdate: hands.pinch });
  const twist = useRotationGesture({ runOnJS: true, disableReanimated: true, onUpdate: hands.twist });
  const tap = useTapGesture({
    runOnJS: true,
    disableReanimated: true,
    maxDuration: 400,
    maxDistance: 14,
    onActivate: hands.tap,
  });
  const all = useSimultaneousGestures(drag, pinch, twist, tap);
  return (
    <GestureDetector gesture={all}>
      <View style={StyleSheet.absoluteFill} testID="stage-touch" />
    </GestureDetector>
  );
}
