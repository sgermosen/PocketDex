import type { AvatarLook } from '@game/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feel } from '../feel.ts';
import { KeeperMedallion } from '../game/KeeperMedallion.tsx';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Countless } from '../text/Countless.tsx';
import { useShellText, useText } from '../text/useText.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';
import type { FlightTarget, Place } from './flights.ts';
import { registerTarget, useFlights } from './flights.ts';

/** Height of the HUD below the safe edge. The navigation tells screens to leave this space free. */
export const HUD_HEIGHT = 80;

export interface HudProps {
  name: string;
  avatar: AvatarLook;
  level: number;
  /** Way to the next level, 0-1. */
  levelShare: number;
  light: number;
  lightCap: number;
  buttons: number;
  thread: number;
  /** Thread is only needed in the garden and the shop. Elsewhere it shows up for a moment when some was earned. */
  showThread?: boolean;
  onKeeper?: () => void;
  onLight?: () => void;
  onButtons?: () => void;
}

/** 12 345 becomes 12.3k: the pill never grows over the medallion. */
export const shortNumber = (value: number, format: (value: number) => string = String): string =>
  value < 10_000 ? format(value) : value < 1_000_000 ? `${format(Math.floor(value / 100) / 10)}k` : `${format(Math.floor(value / 100_000) / 10)}M`;

/** Keeps the old number while its reward is still in the air. */
function useAfterFlight(target: FlightTarget, value: number): number {
  const waiting = useFlights((state) => (state.onTheWay[target] ?? 0) > 0);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    // spending is shown at once, only gains wait for their flight
    if (!waiting || value < shown) setShown(value);
  }, [waiting, value, shown]);
  return waiting && value > shown ? shown : value;
}

/** Registers a place where rewards land and lets it hop when one arrives. */
function useLanding(target: FlightTarget) {
  const { calm } = useTheme();
  const hop = useSharedValue(1);
  const count = useFlights((state) => state.arrived[target] ?? 0);
  const seen = useRef(count);
  useEffect(() => {
    if (count !== seen.current && !calm) hop.value = withSequence(withTiming(1.16, { duration: 60 }), glide(1, calm, 'pop'));
    seen.current = count;
  }, [count, calm, hop]);
  const place = useCallback((view: Place | null) => registerTarget(target, view), [target]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: hop.value }] }));
  return { place, style };
}

interface PillProps {
  target: FlightTarget;
  icon: IconName;
  value: number;
  label: string;
  format: (value: number) => string;
  onPress?: (() => void) | undefined;
  /** 0-1: fills the pill like a lantern. */
  share?: number;
}
function Pill({ target, icon, value, label, format, onPress, share }: PillProps) {
  const { calm } = useTheme();
  const { place, style } = useLanding(target);
  const level = useSharedValue(share ?? 0);
  useEffect(() => {
    level.value = glide(share ?? 0, calm, 'settle');
  }, [share, calm, level]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.min(1, Math.max(0, level.value)) }] }));
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={() => {
        feel.tap();
        onPress?.();
      }}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
    >
      <Animated.View style={[styles.pill, style]}>
        <View style={styles.window}>{share === undefined ? null : <Animated.View style={[styles.fill, fill]} />}</View>
        <View ref={place} collapsable={false} style={styles.sign}>
          <Icon name={icon} size={36} />
        </View>
        <Countless value={value} format={format} color={colours.ink} style={styles.number} aria-hidden />
      </Animated.View>
    </Pressable>
  );
}

/** Who I am on the left, my Light and my buttons on the right. Nothing else. */
export function Hud({ name, avatar, level, levelShare, light, lightCap, buttons, thread, showThread = false, onKeeper, onLight, onButtons }: HudProps) {
  const { leftHanded, calm } = useTheme();
  const t = useText();
  const shell = useShellText();
  const insets = useSafeAreaInsets();
  const { place, style: hop } = useLanding('keeper');
  const lightNow = useAfterFlight('light', light);
  const buttonsNow = useAfterFlight('buttons', buttons);
  const threadNow = useAfterFlight('thread', thread);
  const short = useCallback((value: number) => shortNumber(value, t.number), [t]);

  // thread appears by itself while it is being earned, and stays long enough to read the number
  const coming = useFlights((state) => (state.onTheWay.thread ?? 0) > 0);
  const [peek, setPeek] = useState(false);
  const before = useRef(thread);
  useEffect(() => {
    if (coming) return;
    const earned = thread > before.current;
    before.current = thread;
    if (!earned) return;
    setPeek(true);
    const timer = setTimeout(() => setPeek(false), 2600);
    return () => clearTimeout(timer);
  }, [thread, coming]);

  return (
    <View style={[styles.hud, { top: insets.top + 6 }, leftHanded && styles.mirrored]} pointerEvents="box-none" testID="hud">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shell('hud.keeper', { name, level })}
        onPress={() => {
          feel.tap();
          onKeeper?.();
        }}
      >
        <Animated.View ref={place} collapsable={false} style={hop}>
          <KeeperMedallion avatar={avatar} level={level} share={levelShare} size={68} label="" />
        </Animated.View>
      </Pressable>
      <View style={styles.pills} pointerEvents="box-none">
        <View style={[styles.line, leftHanded && styles.mirrored]} pointerEvents="box-none">
          <Pill target="light" icon="light" value={lightNow} format={t.number} share={lightCap > 0 ? lightNow / lightCap : 0} label={shell('hud.light', { have: light, need: lightCap })} onPress={onLight} />
          <Pill target="buttons" icon="buttons" value={buttonsNow} format={short} label={t('common.count.buttons', { count: buttons })} onPress={onButtons} />
        </View>
        {showThread || peek || coming ? (
          <Animated.View entering={FadeIn.duration(calm ? 0 : 160)} exiting={FadeOut.duration(260)} style={{ alignSelf: leftHanded ? 'flex-start' : 'flex-end' }}>
            <Pill target="thread" icon="thread" value={threadNow} format={short} label={t('common.count.thread', { count: thread })} onPress={onButtons} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: { position: 'absolute', left: 0, right: 0, paddingHorizontal: SPACE.medium, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  mirrored: { flexDirection: 'row-reverse' },
  pills: { gap: SPACE.small, paddingTop: 6 },
  line: { flexDirection: 'row', gap: SPACE.small },
  pill: { flexDirection: 'row', alignItems: 'center', height: 44, minWidth: 92, borderRadius: 22, paddingLeft: 2, paddingRight: SPACE.medium, backgroundColor: colours.paperLight, borderWidth: 2.5, borderColor: colours.paperEdge, boxShadow: SHADOW.float },
  window: { ...StyleSheet.absoluteFill, borderRadius: 20, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, backgroundColor: '#ffdf8f', transformOrigin: 'left' },
  sign: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  number: { flexGrow: 1, textAlign: 'center' },
});
