/** The one 3D view of the app. It is mounted once behind all screens and stays for ever; screens only change what it shows. */
import { Viro3DSceneNavigator, ViroTelemetry } from '@reactvision/react-viro';
import type { ComponentProps, ComponentRef } from 'react';
import { useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useStore } from 'zustand';
import { debugTargets } from '../debug/registry.ts';
import { Curtain } from './Curtain.tsx';
import { cameraNow } from './camera/now.ts';
import { rig } from './camera/rig.ts';
import { director } from './director.ts';
import { Fingers } from './Fingers.tsx';
import { stageApi } from './hooks.ts';
import { registerMaterials } from './look/materials.ts';
import { loop } from './loop.ts';
import { setPictureRefs } from './picture';
import { Root } from './Root.tsx';
import { screenStore } from './screen.ts';
import { useCalm, useQuality } from './use-quality.ts';

// both must happen before the first view of the engine is created
ViroTelemetry.setEnabled(false);
registerMaterials();

const FIRST_SCENE = { scene: Root } as unknown as ComponentProps<typeof Viro3DSceneNavigator>['initialScene'];
/** Only the test harness reads this. */
const HARNESS = { webRendererOptions: { assetBaseUrl: '/viro/' } } as object;

export interface StageProps {
  /** A page without a view of the stage lies on top: nothing moves until it is gone. */
  covered?: boolean;
}

export function Stage({ covered = false }: StageProps) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const navigator = useRef<Viro3DSceneNavigator>(null);
  const quality = useQuality();
  const calm = useCalm();
  const away = useStore(director.store, (state) => state.away);

  useEffect(() => {
    setPictureRefs({ view, navigator });
    debugTargets.stage = stageApi;
    return () => {
      setPictureRefs(null);
      delete debugTargets.stage;
    };
  }, []);
  useEffect(() => {
    const listen = (state: string | null | undefined): void => director.cover(covered || state === 'background');
    listen(AppState.currentState);
    const subscription = AppState.addEventListener('change', listen);
    return () => subscription.remove();
  }, [covered]);
  useEffect(() => loop.limit(quality.fps), [quality.fps]);
  useEffect(() => rig.setCalm(calm), [calm]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View
        ref={view}
        collapsable={false}
        style={[StyleSheet.absoluteFill, away && styles.hidden]}
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.width < 1 || layout.height < 1) return;
          cameraNow.screen = { width: layout.width, height: layout.height };
          screenStore.setState(cameraNow.screen);
        }}
      >
        <Viro3DSceneNavigator
          ref={navigator}
          style={styles.fill}
          initialScene={FIRST_SCENE}
          hdrEnabled
          pbrEnabled
          bloomEnabled={quality.bloom}
          shadowsEnabled={quality.shadowMap > 0}
          multisamplingEnabled
          {...HARNESS}
        />
      </View>
      <Fingers />
      <Curtain />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, hidden: { opacity: 0 } });
