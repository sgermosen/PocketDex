import { rawContent } from '@game/content';
import { SEAL_PATHS } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RibbonPoint } from '../../../fx/index.ts';
import {
  addPoint,
  Confetti,
  HeartsFlow,
  LightBurst,
  MistPuffs,
  MistVeil,
  PageShine,
  RibbonPath,
  RibbonStroke,
  ribbonLook,
  Sparkles,
  SunsetWash,
  TrailDust,
} from '../../../fx/index.ts';
import type { IconName } from '../../../ui/index.ts';
import { Button, Card, CosmeticPicture, colours, IconButton, Portrait, SPACE, Toy, vinyl } from '../../../ui/index.ts';
import { Sample } from './Block.tsx';
import { friends } from './samples.ts';

const EFFECTS = {
  mist: 'mist',
  ribbon: 'ribbon-heart',
  path: 'ribbon-star',
  sparkles: 'spark',
  burst: 'sun',
  confetti: 'medal',
  hearts: 'heart',
  puffs: 'cloud',
  dust: 'paint',
  sunset: 'sunset',
  shine: 'tab-album',
} as const satisfies Record<string, IconName>;
type EffectId = keyof typeof EFFECTS;
const isEffect = (id: string | undefined): id is EffectId => id !== undefined && Object.hasOwn(EFFECTS, id);

/** Every effect over a bright picture, where it is hardest to see. Touch the button to play it again. */
export function Effects({ first }: { first?: string | undefined }) {
  const [id, setId] = useState<EffectId>(isEffect(first) ? first : 'mist');
  const [run, setRun] = useState(1);
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.scene}>
      <View style={styles.middle}>
        <Portrait species={friends[2]!} size={230} />
      </View>
      <Demo key={`${id}-${run}`} id={id} run={run} />
      <View style={[styles.bar, { bottom: insets.bottom + SPACE.small }]} pointerEvents="box-none">
        {(Object.keys(EFFECTS) as EffectId[]).map((one) => (
          <IconButton
            key={one}
            icon={EFFECTS[one]}
            label={one}
            size={44}
            held={one === id}
            onPress={() => {
              setId(one);
              setRun((n) => n + 1);
            }}
            testID={`fx-${one}`}
          />
        ))}
      </View>
    </View>
  );
}

function Demo({ id, run }: { id: EffectId; run: number }) {
  const { width, height } = useWindowDimensions();
  const [dusk, setDusk] = useState(0.6);
  switch (id) {
    case 'mist':
      return <MistVeil amount={0.85} wipe />;
    case 'ribbon':
      return <Draw />;
    case 'path':
      return <Star width={width} height={height} />;
    case 'sparkles':
      return <Sparkles share={1} />;
    case 'burst':
      return <LightBurst />;
    case 'confetti':
      return <Confetti />;
    case 'hearts':
      return <HeartsFlow at={{ x: width / 2, y: height / 2 - 40 }} />;
    case 'puffs':
      return <MistPuffs />;
    case 'dust':
      return <Dust />;
    case 'sunset':
      return (
        <>
          <SunsetWash amount={dusk} />
          <View style={styles.top}>
            <Button
              label={`${Math.round(dusk * 100)} %`}
              icon="sunset"
              kind="secondary"
              onPress={() => setDusk((n) => (n >= 1 ? 0 : n + 0.2))}
            />
          </View>
        </>
      );
    case 'shine':
      return (
        <View style={styles.top}>
          <Card style={styles.page}>
            <Sample title="A new page" text="It shines once and then it is simply there." />
            <PageShine run={run} delay={250} round={22} />
          </Card>
        </View>
      );
  }
}

const ribbons = rawContent.cosmetics.filter((one) => one.slot === 'ribbon');
/** With the ribbon of the friend, or with one of the wardrobe. */
function Draw() {
  const insets = useSafeAreaInsets();
  const points = useSharedValue<RibbonPoint[]>([]);
  const [id, setId] = useState<string>();
  const look = useMemo(() => ribbonLook(ribbons.find((one) => one.id === id)?.style), [id]);
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (event) => {
      'worklet';
      points.value = [{ x: event.x, y: event.y }];
    },
    onUpdate: (event) => {
      'worklet';
      points.value = addPoint(points.value, { x: event.x, y: event.y });
    },
  });
  return (
    <>
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill}>
          <RibbonStroke points={points} look={look} />
        </View>
      </GestureDetector>
      <View style={[styles.bar, { top: insets.top + SPACE.small }]} pointerEvents="box-none">
        {ribbons.map((one) => (
          <Toy
            key={one.id}
            label={one.name}
            colour={vinyl(colours.paperLight)}
            round={24}
            held={one.id === id}
            style={styles.toy}
            faceStyle={styles.face}
            onPress={() => setId(one.id === id ? undefined : one.id)}
          >
            <CosmeticPicture cosmetic={one} size={36} />
          </Toy>
        ))}
      </View>
    </>
  );
}

function Star({ width, height }: { width: number; height: number }) {
  const path = useMemo(
    () => SEAL_PATHS.star.map((p) => ({ x: width / 2 + (p.x - 0.5) * 280, y: height / 2 + (p.y - 0.5) * 280 })),
    [width, height],
  );
  return <RibbonPath path={path} colour="#e5483f" />;
}

function Dust() {
  const at = useSharedValue<{ x: number; y: number } | null>(null);
  const pan = usePanGesture({
    minDistance: 0,
    onUpdate: (event) => {
      'worklet';
      at.value = { x: event.x, y: event.y };
    },
    onFinalize: () => {
      'worklet';
      at.value = null;
    },
  });
  return (
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill}>
        <TrailDust at={at} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1 },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  bar: {
    position: 'absolute',
    left: SPACE.small,
    right: SPACE.small,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.small,
    justifyContent: 'center',
  },
  toy: { width: 48, height: 53 },
  face: { alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 70, left: SPACE.large, right: SPACE.large },
  page: { gap: SPACE.small },
});
