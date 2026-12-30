import type { RealmDef } from '@game/core';
import { Image } from 'expo-image';
import type { ComponentRef } from 'react';
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path as Line } from 'react-native-svg';
import { MistVeil } from '../../fx/index.ts';
import { nav, useArrived, useInFront } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { markerOf } from '../../state/stories.ts';
import { IconButton, mix, READING_WIDTH, usePicture, useText, useTheme } from '../../ui/index.ts';
import { Landscape } from './Landscape.tsx';
import { onlyOn } from './one-touch.ts';
import { friendsBeside, STEP, stopsOf, untoldIn, wayThrough } from './path.ts';
import { Beside, StopPatch, Title } from './Stop.tsx';

export interface PathProps {
  realm: RealmDef;
  /** The window between the shelf and the front hill through which one looks at the way. */
  height: number;
  /** Points at the top of it in which the sign with the name hangs. */
  sign: number;
}

/** From the sign to the book with which every globe begins, and from there to the first stop. */
const BOOK = 46;
const FIRST = 100;
/** From the last stop that can be seen to the edge of the Mist, and how far one looks into it. */
const TO_MIST = 64;
const MIST = 170;
/** Below the last stop of a finished way. */
const END = 146;
/** Where the stop that is on stands when the page opens, as a share of the free window. Never closer to the sign than ROOF. */
const THIRD = 0.3;
const ROOF = 58;

/** The way through one globe: its hills, its stops, the friends who live there, and the Mist in which it goes on. */
export function Path({ realm, height, sign }: PathProps) {
  const t = useText();
  const { calm } = useTheme();
  const { width: window } = useWindowDimensions();
  const width = Math.min(window, READING_WIDTH);
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const stops = useMemo(() => stopsOf(player, realm), [player, realm]);
  const friends = useMemo(() => friendsBeside(player, content, realm, stops), [player, content, realm, stops]);
  const untold = useMemo(() => untoldIn(player, content, stops), [player, content, stops]);
  const way = useMemo(() => wayThrough(stops, width), [stops, width]);
  const cleared = player.realms[realm.id]?.cleared ?? false;

  const seen = stops.filter(({ state }) => state !== 'mist');
  const misty = seen.length < stops.length;
  const last = seen.at(-1)?.y ?? 0;
  /** The middle of the first stop, counted from the top of the picture. */
  const start = sign + BOOK + FIRST;
  const mistAt = start + last + TO_MIST;
  const tall = Math.max(height, misty ? mistAt + MIST : start + last + END);

  // the first time the way simply lies there. When a stage is cleared on its postcard, everybody sees how it goes on
  // the beginning belongs to the book, as long as the first stop can be seen as well
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const here = seen.findIndex(({ state }) => state === 'here');
  const at = here < 0 ? seen.length - 1 : here;
  const middle = start + (seen[at]?.y ?? 0);
  /** The title of the last stop hangs below it. */
  const under = at === stops.length - 1 ? middle + 138 - height : 0;
  const goal = Math.max(
    under,
    0,
    at <= 0 ? middle + ROOF + 8 - height : middle - sign - Math.max(ROOF, (height - sign) * THIRD),
  );
  const laid = useRef<{ at: number; goal: number } | null>(null);
  useEffect(() => {
    const old = laid.current;
    if (!old || (old.at === at && old.goal === goal)) return;
    laid.current = { at, goal };
    list.current?.scrollTo({ y: goal, animated: !calm && old.at !== at });
  }, [at, goal, calm]);
  const arrived = useArrived();
  const inFront = useInFront();

  const book = (beats: 'intro' | 'outro') => (
    <View
      style={[
        styles.book,
        beats === 'intro'
          ? { top: sign + BOOK - 34, left: width / 2 - 30 }
          : { top: start + last - 34, left: width / 2 + 72 },
      ]}
    >
      <IconButton
        icon="story"
        label={t(beats === 'intro' ? 'story.before' : 'story.after')}
        {...(markerOf({ beats, realm: realm.id }, player, content) ? { badge: true as const } : {})}
        onPress={onlyOn('saga', () => nav.push('story', { beats, realm: realm.id }))}
        testID={`book-${beats}`}
      />
    </View>
  );

  return (
    <ScrollView
      ref={list}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ height: tall }}
      onContentSizeChange={() => {
        if (laid.current !== null) return;
        laid.current = { at, goal };
        list.current?.scrollTo({ y: goal, animated: false });
      }}
      testID="way"
    >
      <Landscape theme={realm.theme} width={window} height={tall} sky={sign + BOOK} />
      <View style={[styles.column, { width, height: tall }]}>
        <Way
          width={width}
          height={tall}
          top={start}
          first={stops[0]?.x ?? 0.5}
          {...way}
          path={realm.theme.path}
          edge={realm.theme.groundAlt}
        />
        <Scenery realm={realm} width={width} top={start} seen={seen.length} />
        {book('intro')}
        {/* one stop after the other, so that a screen reader walks along the way */}
        {seen.map((stop, i) => {
          const friend = friends[i];
          const beyond = seen[i + 1];
          return (
            <Fragment key={stop.stage.id}>
              <Title stop={stop} last={i === stops.length - 1} width={width} top={start} />
              <StopPatch
                stop={stop}
                guardian={i === stops.length - 1 ? content.speciesById.get(realm.guardian) : undefined}
                untold={untold.has(stop.stage.id)}
                hops={arrived}
                width={width}
                top={start}
              />
              {friend && beyond ? (
                <Beside species={friend} stop={stop} next={beyond} width={width} top={start} />
              ) : null}
            </Fragment>
          );
        })}
        {cleared ? book('outro') : null}
      </View>
      {misty ? (
        <View
          style={[styles.mist, { top: mistAt, height: tall - mistAt }]}
          accessible
          accessibilityRole="text"
          accessibilityLabel={t('saga.mist')}
          testID="mist"
        >
          <Bank width={window} />
          <View style={styles.thick}>
            {inFront ? <MistVeil amount={1} /> : null}
            <View style={styles.edge} />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

interface WayProps {
  width: number;
  height: number;
  top: number;
  /** Where the first stop stands, 0-1. */
  first: number;
  walked: string;
  ahead: string;
  path: string;
  edge: string;
}
/** A lane of felt. What has been walked is sewn on with a seam, the rest only lies there. */
function Way({ width, height, top, first, walked, ahead, path, edge }: WayProps) {
  const x = first * width;
  const from = -FIRST;
  const lead = `M${width / 2} ${from}C${width / 2} ${from + 50} ${x} -60 ${x} 0`;
  const rim = mix(edge, '#4a2a12', 0.28);
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 ${-top} ${width} ${height}`}
      style={StyleSheet.absoluteFill}
      aria-hidden
    >
      {[lead, walked, ahead].filter(Boolean).map((d) => (
        <Line key={d} d={d} stroke={rim} strokeOpacity={0.5} strokeWidth={36} strokeLinecap="round" fill="none" />
      ))}
      <Line d={ahead} stroke={mix(path, edge, 0.3)} strokeWidth={28} strokeLinecap="round" fill="none" />
      {[lead, walked].filter(Boolean).map((d) => (
        <Line key={d} d={d} stroke={path} strokeWidth={29} strokeLinecap="round" fill="none" />
      ))}
      {walked ? (
        <Line
          d={walked}
          stroke={mix(path, '#a5672f', 0.62)}
          strokeWidth={3.4}
          strokeDasharray={[11, 9]}
          strokeLinecap="round"
          fill="none"
        />
      ) : null}
    </Svg>
  );
}

/** Things of this globe that stand on its hills, on the side that the way leaves free. */
function Scenery({ realm, width, top, seen }: { realm: RealmDef; width: number; top: number; seen: number }) {
  const stops = useGame((g) => g.player);
  const all = useMemo(() => stopsOf(stops, realm).slice(0, seen), [stops, realm, seen]);
  const props = realm.props.filter(({ on }) => on !== 'water');
  if (!props.length) return null;
  return all.map((stop, i) => {
    // beside an open stop there is its title, below the last one the end
    const crowded = stop.state !== 'done' || i === realm.stages.length - 1;
    const right = stop.x < 0.5;
    const size = crowded ? 74 : 100;
    const x = crowded ? (right ? -size * 0.42 : width - size * 0.58) : right ? width - size * 0.92 : -size * 0.08;
    return (
      <Prop
        key={stop.stage.id}
        id={props[(i * 3 + realm.order) % props.length]!.id}
        size={size}
        x={x}
        y={top + stop.y + (crowded ? STEP * 0.46 : 0) - size * 0.62}
      />
    );
  });
}
function Prop({ id, size, x, y }: { id: string; size: number; x: number; y: number }) {
  const source = usePicture(id);
  if (!source) return null;
  return (
    <View style={[styles.prop, { left: x, top: y, width: size, height: size }]} pointerEvents="none" aria-hidden>
      <View style={styles.shade} />
      <Image source={source} style={{ width: size, height: size }} contentFit="contain" contentPosition="bottom" />
    </View>
  );
}

/** The upper edge of the Mist: a bank of soft clouds, one row behind the other. */
function Bank({ width }: { width: number }) {
  const row = (puff: number, y: number): string => {
    let d = `M${-puff / 2} 60V${y}`;
    for (let x = -puff / 2, i = 0; x < width + puff; x += puff, i++)
      d += `C${x + puff * 0.06} ${y - (i % 2 ? 24 : 34)} ${x + puff * 0.94} ${y - (i % 3 ? 32 : 22)} ${x + puff} ${y}`;
    return `${d}V60Z`;
  };
  return (
    <Svg width={width} height={60} style={styles.bank} pointerEvents="none" aria-hidden>
      <Line d={row(104, 30)} fill="#ffffff" fillOpacity={0.5} />
      <Line d={row(78, 42)} fill="#dce8f5" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'center' },
  book: { position: 'absolute', width: 60, alignItems: 'center' },
  prop: { position: 'absolute' },
  shade: {
    position: 'absolute',
    left: '14%',
    right: '14%',
    bottom: -4,
    height: 14,
    borderRadius: 40,
    backgroundColor: 'rgba(60,32,14,0.2)',
  },
  mist: { position: 'absolute', left: 0, right: 0 },
  bank: { position: 'absolute', left: 0, top: -14 },
  thick: { position: 'absolute', left: 0, right: 0, top: 44, bottom: 0, backgroundColor: '#dce8f5' },
  // the bank of clouds runs out into the Mist without a line
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 56,
    backgroundImage: 'linear-gradient(180deg, #dce8f5, rgba(220,232,245,0))',
  },
});
