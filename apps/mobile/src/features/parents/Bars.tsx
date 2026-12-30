import type { ReportDay } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { services } from '../../services/index.ts';
import { colours, glide, Live, mix, SPACE, useSize, useText, useTheme, Words } from '../../ui/index.ts';
import type { Measure } from './report.ts';
import { bars, dayName, dayText, measureText } from './report.ts';

const HIGH = 128;
/** The smallest walk is still more than a line. */
const LEAST = 10;
const LINE = 3;
/** Room below the bars for the little arrow of the chosen day. */
const ARROW = 10;

export interface BarsProps {
  /** Oldest first. The last one is today, or an older day while there is no connection. */
  days: readonly ReportDay[];
  now: string;
  measure: Measure;
}

/** One bar for each day, and one line in words about the day below the finger. No scale, no goal, no average: a picture of days, not a race. */
export function Bars({ days, now, measure }: BarsProps) {
  const t = useText();
  const { accent, calm } = useTheme();
  const [{ width }, glass] = useSize();
  const last = days.length - 1;
  // by its name, not by its place: with 30 days instead of 7 the same day stays chosen
  const [day, setDay] = useState(days[last]!.dayKey);
  const found = days.findIndex((one) => one.dayKey === day);
  const chosen = found < 0 ? last : found;

  const grown = useSharedValue(1);
  const shape = `${measure} ${days.length} ${days.map((one) => one[measure]).join()}`;
  const before = useRef(shape);
  useEffect(() => {
    if (before.current === shape) return;
    before.current = shape;
    if (calm) return;
    grown.value = 0.35;
    grown.value = glide(1, calm, 'settle');
  }, [shape, calm, grown]);
  const grows = useAnimatedStyle(() => ({ transform: [{ scaleY: grown.value }] }));

  const said = days.map((one) => dayText(t, one));
  const name = dayName(t, days[chosen]!.dayKey, now);
  const longest = said.reduce((a, b) => (b.length > a.length ? b : a));

  const part = width / days.length;
  const thick = Math.min(28, part * 0.68);
  const everyDay = days.length <= 7;

  const touch = ({ nativeEvent }: GestureResponderEvent): void => {
    if (part <= 0) return;
    const at = Math.min(last, Math.max(0, Math.floor(nativeEvent.locationX / part)));
    if (at === chosen) return;
    services.haptics.play('tick');
    setDay(days[at]!.dayKey);
  };

  const spoken = t('parents.report.day', { day: name, numbers: said[chosen]! });
  return (
    <View style={styles.all}>
      {/* as high as the longest day needs, so that the bars stay where they are while a finger slides over them */}
      <Live
        testID="day-line"
        accessible
        accessibilityRole="text"
        accessibilityLabel={spoken}
        says={spoken}
        how="assertive"
      >
        <Words kind="label" align="center" color="soft" lines={1}>
          {name}
        </Words>
        <View>
          <Words kind="strong" align="center" style={styles.room} aria-hidden>
            {longest}
          </Words>
          <View style={styles.said}>
            <Words kind="strong" align="center">
              {said[chosen]}
            </Words>
          </View>
        </View>
      </Live>
      {/* one place to touch for all days: thirty of them are too thin for a thumb, but a finger can slide over them */}
      <View
        {...glass}
        testID="bars"
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
        style={styles.touch}
      >
        <View style={styles.window} pointerEvents="none" aria-hidden>
          {width > 0 ? (
            <>
              <Svg width={width} height={HIGH + ARROW} style={StyleSheet.absoluteFill}>
                <Path
                  d={`M${(chosen + 0.5) * part - 7} ${HIGH + ARROW} l7 -8 l7 8 z`}
                  fill={colours.ink}
                  strokeLinejoin="round"
                />
              </Svg>
              <Animated.View style={[styles.bars, grows]}>
                <Svg width={width} height={HIGH}>
                  {bars(days, measure).map((share, i) => {
                    const high = share > 0 ? Math.max(LEAST, share * (HIGH - 2)) : LINE;
                    return (
                      <Rect
                        key={days[i]!.dayKey}
                        x={(i + 0.5) * part - thick / 2}
                        y={HIGH - high}
                        width={thick}
                        height={high}
                        rx={Math.min(thick / 2, high / 2, 8)}
                        fill={
                          share === 0
                            ? colours.paperEdge
                            : days[i]!.dayKey === now
                              ? accent.face
                              : mix(accent.face, colours.paperLight, 0.45)
                        }
                      />
                    );
                  })}
                </Svg>
              </Animated.View>
            </>
          ) : null}
        </View>
        {/* for the ear: every day is one stop, with its name and its number */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.ears}>
            {days.map((one) => (
              <View
                key={one.dayKey}
                style={styles.ear}
                accessible
                accessibilityRole="text"
                accessibilityLabel={t('parents.report.day', {
                  day: dayName(t, one.dayKey, now),
                  numbers: measureText(t, measure, one[measure]),
                })}
              />
            ))}
          </View>
        </View>
        <View style={styles.names} pointerEvents="none" aria-hidden>
          {everyDay ? (
            days.map((one) => (
              <Words
                key={one.dayKey}
                kind="label"
                lines={1}
                align="center"
                color="soft"
                // each shrinks by itself until it fits: without this limit seven names have seven sizes. The line above the bars says the day in full
                maxFontSizeMultiplier={1.15}
                style={styles.name}
              >
                {t.weekday(one.dayKey, 'short')}
              </Words>
            ))
          ) : (
            <>
              <Words kind="label" color="soft">
                {t.date(days[0]!.dayKey, 'short')}
              </Words>
              <Words kind="label" color="soft">
                {t.date(days[last]!.dayKey, 'short')}
              </Words>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: SPACE.medium },
  room: { opacity: 0 },
  said: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center' },
  touch: { alignSelf: 'stretch' },
  window: { height: HIGH + ARROW },
  bars: { height: HIGH, transformOrigin: 'bottom' },
  ears: { flex: 1, flexDirection: 'row' },
  ear: { flex: 1 },
  names: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: SPACE.tiny },
  // with large letters on a small phone two names would read like one word
  name: { flex: 1, marginHorizontal: 3 },
});
