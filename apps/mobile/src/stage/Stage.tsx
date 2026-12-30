/**
 * The one 3D view of the app. It is mounted once behind all screens; screens only change what it shows. While somebody looks into the
 * real room its engine makes way for the one with the camera, and comes back afterwards.
 */
import { Viro3DSceneNavigator, ViroTelemetry } from '@reactvision/react-viro';
import type { ComponentProps, ComponentRef, RefObject } from 'react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useStore } from 'zustand';
import { RealRoom } from './ar/RealRoom.tsx';
import { Curtain } from './Curtain.tsx';
import { cameraNow } from './camera/now.ts';
import { rig } from './camera/rig.ts';
import { keepGoing } from './clock.ts';
import { director } from './director.ts';
import { Fingers } from './Fingers.tsx';
import { engineName, heard, registerMaterials } from './look/materials.ts';
import { loop } from './loop.ts';
import { setPictureRefs } from './picture';
import { Root } from './Root.tsx';
import { screenStore } from './screen.ts';
import { useCalm, useQuality } from './use-quality.ts';

// both must happen before the first view of the engine is created
ViroTelemetry.setEnabled(false);
registerMaterials();
const knowsOurs = (): boolean => heard.knows(engineName('sky'));

const FIRST_SCENE = { scene: Root } as unknown as ComponentProps<typeof Viro3DSceneNavigator>['initialScene'];
/** Only the test harness reads this. */
const HARNESS = { webRendererOptions: { assetBaseUrl: '/viro/' } } as object;

export interface StageProps {
  /** A page without a view of the stage lies on top: nothing moves until it is gone. */
  covered?: boolean;
}

export function Stage({ covered = false }: StageProps) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const navigator = useRef<unknown>(null);
  const quality = useQuality();
  const calm = useCalm();
  const engine = useStore(director.store, (state) => state.engine);
  const painted = useSyncExternalStore(heard.onChange, knowsOurs, knowsOurs);

  useEffect(() => {
    setPictureRefs({ view, navigator });
    return () => setPictureRefs(null);
  }, []);
  useEffect(() => {
    const listen = (state: string | null | undefined): void => director.cover(covered || state === 'background');
    listen(AppState.currentState);
    const subscription = AppState.addEventListener('change', listen);
    return () => subscription.remove();
  }, [covered]);
  useEffect(() => keepGoing(() => AppState.currentState === 'background'), []);
  useEffect(() => loop.limit(quality.fps), [quality.fps]);
  useEffect(() => rig.setCalm(calm), [calm]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View
        ref={view}
        collapsable={false}
        style={StyleSheet.absoluteFill}
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.width < 1 || layout.height < 1) return;
          cameraNow.screen = { width: layout.width, height: layout.height };
          screenStore.setState(cameraNow.screen);
        }}
      >
        {engine === 'stage' && painted ? (
          <Viro3DSceneNavigator
            ref={navigator as RefObject<Viro3DSceneNavigator | null>}
            style={styles.fill}
            initialScene={FIRST_SCENE}
            hdrEnabled
            pbrEnabled
            bloomEnabled={quality.bloom}
            shadowsEnabled={quality.shadowMap > 0}
            multisamplingEnabled
            {...HARNESS}
          />
        ) : null}
        {engine === 'room' ? <RealRoom navigator={navigator} /> : null}
      </View>
      {engine === 'stage' ? <Fingers /> : null}
      <Curtain />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
