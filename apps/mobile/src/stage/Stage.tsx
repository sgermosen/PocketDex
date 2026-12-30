/**
 * The one 3D view of the app. It is mounted once behind all screens; screens only change what it shows. While somebody looks into the
 * real room its engine makes way for the one with the camera, and comes back afterwards.
 */
import { Viro3DSceneNavigator, ViroTelemetry } from '@reactvision/react-viro';
import type { ComponentProps, RefObject } from 'react';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useStore } from 'zustand';
import { services } from '../services/index.ts';
import { useSize } from '../ui/surfaces/use-size.ts';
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
import type { Quality } from './quality.ts';
import { viewOf } from './quality.ts';
import { Root } from './Root.tsx';
import { screenStore } from './screen.ts';
import { measured, recallLevel, useCalm, useQuality } from './use-quality.ts';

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
  const [screen, picture] = useSize();
  const { ref: view } = picture;
  useLayoutEffect(() => {
    if (screen.width < 1 || screen.height < 1) return;
    cameraNow.screen = screen;
    screenStore.setState(screen);
  }, [screen]);
  const navigator = useRef<unknown>(null);
  const quality = useQuality();
  const calm = useCalm();
  const engine = useStore(director.store, (state) => state.engine);
  const recalled = useStore(measured, (state) => state.recalled);
  const painted = useSyncExternalStore(heard.onChange, knowsOurs, knowsOurs);

  useEffect(() => {
    setPictureRefs({ view, navigator });
    return () => setPictureRefs(null);
  }, [view]);
  useEffect(() => {
    const listen = (state: string | null | undefined): void => director.cover(covered || state === 'background');
    listen(AppState.currentState);
    const subscription = AppState.addEventListener('change', listen);
    return () => subscription.remove();
  }, [covered]);
  useEffect(() => keepGoing(() => AppState.currentState === 'background'), []);
  useEffect(() => void recallLevel(services), []);
  useEffect(() => loop.limit(quality.fps), [quality.fps]);
  useEffect(() => rig.setCalm(calm), [calm]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View {...picture} collapsable={false} style={StyleSheet.absoluteFill}>
        {engine === 'stage' && painted && recalled ? <View3D navigator={navigator} quality={quality} /> : null}
        {engine === 'room' ? <RealRoom navigator={navigator} /> : null}
      </View>
      {engine === 'stage' ? <Fingers /> : null}
      <Curtain />
    </View>
  );
}

function View3D({ navigator, quality }: { navigator: RefObject<unknown>; quality: Quality }) {
  const { bloomEnabled, shadowsEnabled, multisamplingEnabled } = viewOf(quality);
  const [smooth] = useState(multisamplingEnabled);
  return (
    <Viro3DSceneNavigator
      ref={navigator as RefObject<Viro3DSceneNavigator | null>}
      style={styles.fill}
      initialScene={FIRST_SCENE}
      hdrEnabled
      pbrEnabled
      bloomEnabled={bloomEnabled}
      shadowsEnabled={shadowsEnabled}
      multisamplingEnabled={smooth}
      {...HARNESS}
    />
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
