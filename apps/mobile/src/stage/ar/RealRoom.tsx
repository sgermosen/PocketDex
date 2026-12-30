/** The camera of the phone with friends in it. It takes the place of the stage while it is open; `room` says who is there and when it closes. */
import type { ViroARSceneNavigator as Navigator } from '@reactvision/react-viro';
import { ViroARSceneNavigator } from '@reactvision/react-viro';
import type { ComponentProps, RefObject } from 'react';
import { Component, useEffect } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useWorld } from '../../state/index.ts';
import { useQuality } from '../use-quality.ts';
import { RoomScene } from './RoomScene.tsx';
import { room } from './room.ts';
import { forgetGoogle } from './useRealRoom.ts';

type NavigatorProps = ComponentProps<typeof ViroARSceneNavigator>;
const ROOM = { scene: RoomScene } as unknown as NavigatorProps['initialScene'];
/** Four looks in a second are enough: a floor does not run away. */
const LOOK_MS = 250;

const usePretendCamera =
  process.env.EXPO_PUBLIC_HARNESS === '1' && Platform.OS === 'web'
    ? (require('./PretendRoom.tsx') as typeof import('./PretendRoom.tsx')).usePretendCamera
    : (): object => ({});

/** `navigator`: whoever takes a picture needs it. */
export function RealRoom({ navigator }: { navigator: RefObject<unknown> }) {
  return (
    <OrPicture>
      <Camera navigator={navigator} />
    </OrPicture>
  );
}

function Camera({ navigator }: { navigator: RefObject<unknown> }) {
  const quality = useQuality();
  const pretend = usePretendCamera();
  useEffect(() => {
    const timer = setInterval(() => room.step(LOOK_MS, useWorld.getState()), LOOK_MS);
    return () => {
      clearInterval(timer);
      room.forget();
    };
  }, []);
  return (
    <ViroARSceneNavigator
      ref={navigator as RefObject<Navigator | null>}
      // the other provider is the cloud of the maker of the engine
      provider="none"
      style={styles.fill}
      initialScene={ROOM}
      hdrEnabled
      pbrEnabled
      bloomEnabled={quality.bloom}
      shadowsEnabled={quality.shadowMap > 0}
      multisamplingEnabled
      onARSessionError={({ error }) => fail(error)}
      {...pretend}
    />
  );
}

/** The code of the engine says what is missing. Nothing else about this room is worth a line in a log. */
function fail(code?: string): void {
  // Google's service was refused or is too old: next time a grown-up has to be there again
  if (code?.startsWith('ARCORE_')) void forgetGoogle();
  room.close('broken');
}

/** Something breaks while the room is built: the picture comes back, and the game goes on. */
class OrPicture extends Component<{ children: React.ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = (): { broken: boolean } => ({ broken: true });
  override componentDidCatch(): void {
    fail();
  }
  override render(): React.ReactNode {
    return this.state.broken ? null : this.props.children;
  }
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
