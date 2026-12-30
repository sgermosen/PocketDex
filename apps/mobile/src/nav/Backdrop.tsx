import { Component, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { HARNESS } from '../config.ts';
import { services } from '../services/index.ts';
import { director } from '../stage/director.ts';
import { Stage } from '../stage/index.ts';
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
  if (ONLY_SKY) return <Sky />;
  return (
    <OrSky>
      <Stage covered={covered} />
    </OrSky>
  );
}

class OrSky extends Component<{ children: React.ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = (): { broken: boolean } => ({ broken: true });
  override componentDidCatch(error: unknown): void {
    void remember(services.local, error, { where: 'stage', version: services.device.version, at: Date.now() });
  }
  override render(): React.ReactNode {
    return this.state.broken ? <Sky /> : this.props.children;
  }
}

function Sky() {
  const { realm } = useTheme();
  useEffect(() => director.missing(), []);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundImage: `linear-gradient(180deg, ${realm.sky[0]} 0%, ${realm.sky[1]} 62%)` },
        ]}
      />
      <View style={[styles.hill, { backgroundColor: realm.ground }]} />
    </View>
  );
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
