import { Component, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useStore } from 'zustand';
import { HARNESS } from '../config.ts';
import { services } from '../services/index.ts';
import { director } from '../stage/director.ts';
import { FlatGlobe } from '../stage/flat/FlatGlobe.tsx';
import { ground } from '../stage/flat/ground.ts';
import { Stage } from '../stage/index.ts';
import { useWorld } from '../state/index.ts';
import { useSize } from '../ui/surfaces/use-size.ts';
import { useTheme } from '../ui/theme/theme.tsx';
import { useStageHidden } from './hooks.ts';
import { remember } from './stumbles.ts';

/**
 * Tests of buttons and words open the app with ?sky: much faster, and a proof that no flow needs a touch on the 3D picture. On an emulator it is the
 * only way to see what Skia draws (npm run look -- phone -g "without 3D: place-map").
 */
const ONLY_SKY =
  HARNESS &&
  ((process.env.EXPO_PUBLIC_PARADE ?? '').startsWith('without 3D: ') ||
    new URLSearchParams(globalThis.location?.search ?? '').has('sky'));

/** The 3D picture is the background of everything. When a phone cannot show it, the game goes on in front of a painted sky. */
export function Backdrop() {
  const covered = useStageHidden();
  if (ONLY_SKY) return <Sky covered={covered} />;
  return (
    <OrSky covered={covered}>
      <Stage covered={covered} />
    </OrSky>
  );
}

class OrSky extends Component<{ covered: boolean; children: React.ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = (): { broken: boolean } => ({ broken: true });
  override componentDidCatch(error: unknown): void {
    void remember(services.local, error, { where: 'stage', version: services.device.version, at: Date.now() });
  }
  override render(): React.ReactNode {
    return this.state.broken ? <Sky covered={this.props.covered} /> : this.props.children;
  }
}

function Sky({ covered }: { covered: boolean }) {
  const { realm } = useTheme();
  useEffect(() => director.missing(), []);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundImage: `linear-gradient(180deg, ${realm.sky[0]} 0%, ${realm.sky[1]} 62%)` },
          ]}
        />
        <View style={[styles.hill, { backgroundColor: realm.ground }]} />
      </View>
      <Flat covered={covered} />
    </View>
  );
}

/** The other scenes are drawn by their screens. The globe is not: without it there would be no streets and nobody to walk to. */
function Flat({ covered }: { covered: boolean }) {
  const [screen, view] = useSize();
  const scene = useStore(director.store, (state) => state.scene);
  const margins = useStore(director.store, (state) => state.margins);
  // the stage begins with a globe before any page has said what it wants: behind the first page of a start that is slow enough nobody sees it
  const asked = scene !== director.store.getInitialState().scene;
  const map = useWorld((state) => state.map);
  // whoever has moved the globe, or gives the phone to somebody else, leaves no streets behind
  // biome-ignore lint/correctness/useExhaustiveDependencies: every other map is a reason
  useEffect(() => () => ground.forget(), [map]);
  return (
    <View {...view} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {scene.kind === 'globe' && asked && !covered && screen.width > 0 ? (
        <OrNothing map={map}>
          <FlatGlobe screen={screen} scene={scene} margins={margins} />
        </OrNothing>
      ) : null}
    </View>
  );
}

/** Everything works without this picture: when it breaks, the painted sky is enough. */
class OrNothing extends Component<{ map: unknown; children: React.ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = (): { broken: boolean } => ({ broken: true });
  override componentDidCatch(error: unknown): void {
    // only what kind of mistake it was: its words could hold a place
    const kind = new Error(`The flat globe broke: ${error instanceof Error ? error.name : 'unknown'}`);
    void remember(services.local, kind, { where: 'stage', version: services.device.version, at: Date.now() });
  }
  /** Another map is another chance. */
  override componentDidUpdate(before: { map: unknown }): void {
    if (this.state.broken && before.map !== this.props.map) this.setState({ broken: false });
  }
  override render(): React.ReactNode {
    return this.state.broken ? null : this.props.children;
  }
}

const styles = StyleSheet.create({
  hill: {
    position: 'absolute',
    left: '-20%',
    right: '-20%',
    top: '60%',
    bottom: '-10%',
    borderTopLeftRadius: 600,
    borderTopRightRadius: 600,
  },
});
