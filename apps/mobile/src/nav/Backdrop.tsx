import { Component } from 'react';
import { StyleSheet, View } from 'react-native';
import { services } from '../services/index.ts';
import { Stage } from '../stage/index.ts';
import { useTheme } from '../ui/theme/theme.tsx';
import { useStageHidden } from './hooks.ts';
import { remember } from './stumbles.ts';

/** The 3D picture is the background of everything. When a phone cannot show it, the game goes on in front of a painted sky. */
export function Backdrop() {
  const covered = useStageHidden();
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
