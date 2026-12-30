/**
 * The neighbourhood as a picture of cut felt, for phones that cannot show the 3D globe. Everything on it can be touched like there, so no screen
 * has to know about it. Screen readers hear nothing of it: the panels say the same in words.
 */
import type { Vec2 } from '@game/core';
import type { GlobeMap } from '@game/globe';
import { Canvas, Circle, DashPathEffect, Group, Image, Path, Skia } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { FadeIn, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { useStore } from 'zustand';
import type { StageScene } from '../../contracts/stage.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { alpha, mix, useTheme } from '../../ui/index.ts';
import type { Margins, Screen } from '../camera/shots.ts';
import { director } from '../director.ts';
import { useMap } from '../globe/use-map.ts';
import { themeOf } from '../scenes/colours.ts';
import { Ball, footOf } from './Ball.tsx';
import type { FlatView } from './flat.ts';
import { besideKeeper, flatTap, flatView, frameOf, SIZE, toScreen } from './flat.ts';
import { ground, lookOf, outsideOf } from './ground.ts';
import { buddyAt, Keeper } from './Keeper.tsx';
import type { Kind, OnHop, Place } from './place.ts';
import { keeperOf, usePlace } from './place.ts';
import { Thing } from './Thing.tsx';
import type { Standing } from './things.ts';
import { asText, standingAround } from './things.ts';
import { listen, tap } from './touch.ts';

export interface FlatGlobeProps {
  screen: Screen;
  scene: Extract<StageScene, { kind: 'globe' }>;
  margins: Margins;
}

const NIGHT = 'rgba(23,26,58,0.42)';

export function FlatGlobe({ screen, scene, margins }: FlatGlobeProps) {
  const map = useMap();
  const realm = useGame((state) => state.player?.realm);
  // new content may bring new colours
  useGame((state) => state.content);
  const theme = themeOf(realm);
  const asleep = useGame((state) => !state.player?.outing);
  const kind = scene.view;
  const buddy = useGame((state) => kind === 'follow' && !!state.player?.buddy);
  const { radiusM } = map;
  const view = useMemo(() => {
    const flat = flatView(kind, screen, margins, radiusM);
    return kind === 'overview' ? { ...flat, y: flat.y - footOf(flat, radiusM, screen, margins).lift } : flat;
  }, [kind, screen, margins, radiusM]);
  const place = usePlace(view, kind);
  const things = useThings({ kind, map, view, screen });

  const { width, height } = screen;
  useEffect(() => {
    const ask = (): void => {
      const frame = frameOf(kind, { width, height }, view, useWorld.getState().pos, map.radiusM);
      void ground.want({ map, theme, whole: kind === 'overview', frame });
    };
    ask();
    return useWorld.subscribe((now, before) => {
      if (now.pos !== before.pos) ask();
    });
  }, [kind, width, height, view, map, theme]);

  const hops = useRef(new Map<string, () => void>());
  const latest = useRef({ things, view, kind });
  latest.current = { things, view, kind };
  useEffect(
    () =>
      listen((point) => {
        const { things: there, view: from, kind: how } = latest.current;
        const { pos } = useWorld.getState();
        const { buddy } = useGame.getState().player;
        const middle = how === 'follow' ? pos : { x: 0, y: 0 };
        const touchable = there.flatMap(({ key, tap: means, points, pos: at, close }) => {
          const least = points + keeperOf(how) / 2 - 4;
          const drawn = close ? shownAt(at, pos, from.scale, least, how === 'follow' && !!buddy) : at;
          return means ? [{ key, tap: means, points, pos: drawn }] : [];
        });
        const own = [
          { key: 'keeper', tap: { on: 'keeper' } as const, pos, points: keeperOf(how) / 2 },
          ...(buddy && how === 'follow'
            ? [
                {
                  key: buddy,
                  tap: { on: 'creature', key: buddy } as const,
                  pos: buddyAt(pos, from.scale),
                  points: SIZE.small / 2,
                },
              ]
            : []),
        ];
        const all = [...touchable, ...own];
        const hit = flatTap(point, all, from, middle);
        // the drawing answers first, and then the screen
        const key = all.find((one) => one.tap === hit)?.key;
        if (key) hops.current.get(key)?.();
        director.tap(hit);
      }),
    [],
  );
  const touch = useTapGesture({
    runOnJS: true,
    disableReanimated: true,
    maxDuration: 400,
    maxDistance: 14,
    onActivate: tap,
  });
  const hop = useCallback<OnHop>((key, jump) => {
    if (jump) hops.current.set(key, jump);
    else hops.current.delete(key);
  }, []);

  return (
    <GestureDetector gesture={touch}>
      <Animated.View
        key={kind}
        entering={FadeIn.duration(300)}
        style={[StyleSheet.absoluteFill, styles.cut]}
        aria-hidden
        testID="flat-globe"
      >
        <Ground kind={kind} map={map} realm={realm} place={place} />
        {asleep ? (
          <Night
            screen={screen}
            light={kind === 'overview' ? things[0]?.pos : undefined}
            view={view}
            r={radiusM * view.scale}
          />
        ) : null}
        {/* the night is in the glass, and the wood stands in a warm room */}
        {kind === 'overview' ? <Ball view={view} radiusM={radiusM} /> : <Haze />}
        <Moving place={place}>
          {things.map((thing) => (
            <Thing
              key={thing.key}
              thing={thing}
              place={place}
              keeper={keeperOf(kind)}
              buddy={buddy}
              night={asleep}
              onHop={hop}
            />
          ))}
        </Moving>
        <Keeper place={place} kind={kind} onHop={hop} />
      </Animated.View>
    </GestureDetector>
  );
}

/** Where something that stands close is drawn, in metres. */
function shownAt(pos: Vec2, keeper: Vec2, scale: number, least: number, withBuddy: boolean): Vec2 {
  const beside = besideKeeper((pos.x - keeper.x) * scale, (keeper.y - pos.y) * scale, least, withBuddy);
  return { x: keeper.x + beside.x / scale, y: keeper.y - beside.y / scale };
}

function useThings({
  kind,
  map,
  view,
  screen,
}: {
  kind: Kind;
  map: GlobeMap;
  view: FlatView;
  screen: Screen;
}): Standing[] {
  const [seen] = useState(() => new Set<string>());
  const look = useCallback((): Standing[] => {
    const { pos, near, wells } = useWorld.getState();
    return standingAround({ kind, map, keeper: pos, near, wells, view, screen, seen });
  }, [kind, map, view, screen, seen]);
  const [things, setThings] = useState(look);
  useEffect(() => {
    const again = (): void => {
      try {
        const next = look();
        setThings((old) => (asText(next) === asText(old) ? old : next));
      } catch (error) {
        // whoever walks tells this step to everybody who listens: a mistake in a picture must not stop them, it belongs to the boundary around it
        setThings(() => {
          throw error;
        });
      }
    };
    again();
    return useWorld.subscribe((now, before) => {
      if (now.pos !== before.pos || now.near !== before.near || now.wells !== before.wells) again();
    });
  }, [look]);
  return things;
}

/** Carries all things and moves as a whole. */
function Moving({ place, children }: { place: Place; children: React.ReactNode }) {
  const { x, y, left, top, scale, follows } = place;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: left.value - x.value * scale.value * follows },
      { translateY: top.value + y.value * scale.value * follows },
    ],
  }));
  return <Animated.View style={[styles.moving, style]}>{children}</Animated.View>;
}

function Ground({ kind, map, realm, place }: { kind: Kind; map: GlobeMap; realm: string | undefined; place: Place }) {
  const theme = themeOf(realm);
  const laid = useStore(ground.store, (state) => state.laid);
  const whole = kind === 'overview';
  const mine = laid && laid.map === map && laid.theme === theme && laid.whole === whole ? laid : null;
  const { x, y, left, top, scale, follows } = place;
  const window = useDerivedValue(() => [
    { translateX: left.value },
    { translateY: top.value },
    { scale: scale.value },
    { translateX: -x.value * follows },
    { translateY: y.value * follows },
  ]);
  const look = lookOf(theme);
  return (
    <Canvas
      // one object and no list: in a browser the canvas hands every key of it to the element, and "0" is no style
      style={StyleSheet.flatten([StyleSheet.absoluteFill, whole ? null : { backgroundColor: outsideOf(theme) }])}
      pointerEvents="none"
    >
      <Group transform={window}>
        <Circle cx={0} cy={0} r={map.radiusM} color={look.middle} />
        {mine ? (
          <Image
            image={mine.image}
            x={mine.frame.x - mine.frame.width / 2}
            y={-mine.frame.y - mine.frame.height / 2}
            width={mine.frame.width}
            height={mine.frame.height}
            fit="fill"
          />
        ) : null}
        {whole ? null : <Way scale={scale} colour={mix(theme.accent, '#ffffff', 0.12)} />}
      </Group>
    </Canvas>
  );
}

/** The dots to the place that was touched. */
function Way({ scale, colour }: { scale: SharedValue<number>; colour: string }) {
  const route = useSharedValue<number[]>(useWorld.getState().route);
  useEffect(
    () =>
      useWorld.subscribe((now, before) => {
        if (now.route !== before.route) route.value = now.route;
      }),
    [route],
  );
  // from the end to the beginning: the dots lie still, and the keeper takes one after the other
  const path = useDerivedValue(() => {
    const way = Skia.PathBuilder.Make();
    const p = route.value;
    for (let i = p.length - 2; i >= 0; i -= 2) {
      if (i === p.length - 2) way.moveTo(p[i]!, -p[i + 1]!);
      else way.lineTo(p[i]!, -p[i + 1]!);
    }
    return way.build();
  });
  const gaps = useDerivedValue(() => [0.01, 13 / scale.value]);
  const edge = useDerivedValue(() => 9 / scale.value);
  const dot = useDerivedValue(() => 5.5 / scale.value);
  const endX = useDerivedValue(() => (route.value.length ? route.value[route.value.length - 2]! : 0));
  const endY = useDerivedValue(() => (route.value.length ? -route.value[route.value.length - 1]! : 0));
  const ring = useDerivedValue(() => (route.value.length ? 10 / scale.value : 0));
  const core = useDerivedValue(() => (route.value.length ? 6.5 / scale.value : 0));
  return (
    <>
      <Path path={path} style="stroke" strokeCap="round" strokeWidth={edge} color="#ffffff">
        <DashPathEffect intervals={gaps} />
      </Path>
      <Path path={path} style="stroke" strokeCap="round" strokeWidth={dot} color={colour}>
        <DashPathEffect intervals={gaps} />
      </Path>
      <Circle cx={endX} cy={endY} r={ring} color="#ffffff" />
      <Circle cx={endX} cy={endY} r={core} color={colour} />
    </>
  );
}

/** Night, but for the light around the lantern of home. As a gradient of the phone: a drawing as large as the screen would hold up its first picture. */
function Night({ screen, light, view, r }: { screen: Screen; light: Vec2 | undefined; view: FlatView; r: number }) {
  if (!light) return <View style={[StyleSheet.absoluteFill, styles.night]} />;
  const { x, y } = toScreen(view, { x: 0, y: 0 }, light);
  const half = Math.max(x, y, screen.width - x, screen.height - y);
  // a round gradient ends in the corners of its square
  const at = (share: number): string => `${((share * r * 100) / (half * Math.SQRT2)).toFixed(1)}%`;
  const stops = [
    'rgba(255,202,107,0.3) 0%',
    `rgba(168,100,78,0.2) ${at(0.28)}`,
    `rgba(37,40,92,0.42) ${at(0.69)}`,
    `rgba(23,26,58,0.56) ${at(1.15)}`,
  ];
  return (
    <View
      style={{
        position: 'absolute',
        left: x - half,
        top: y - half,
        width: 2 * half,
        height: 2 * half,
        backgroundImage: `radial-gradient(circle, ${stops.join(', ')})`,
      }}
    />
  );
}

/** The land ends in the sky at the upper edge, where the clock of the phone stands. */
function Haze() {
  const { realm } = useTheme();
  const [top] = realm.sky;
  return (
    <View
      style={[
        styles.haze,
        {
          backgroundImage: `linear-gradient(180deg, ${alpha(top, 0.94)} 0%, ${alpha(top, 0.8)} 30%, ${alpha(top, 0)} 100%)`,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  cut: { overflow: 'hidden' },
  moving: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  night: { backgroundColor: NIGHT },
  haze: { position: 'absolute', left: 0, right: 0, top: 0, height: 132 },
});
