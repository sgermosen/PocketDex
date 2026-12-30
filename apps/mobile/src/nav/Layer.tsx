import type { ComponentRef } from 'react';
import { Activity, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Text } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import type { ScreenDef } from '../contracts/nav.ts';
import { grownUpGate } from '../services/grown-up/gate.ts';
import { readFrom } from '../ui/reader.ts';
import { HUD_HEIGHT } from '../ui/shell/Hud.tsx';
import { TAB_BAR_HEIGHT } from '../ui/shell/TabBar.tsx';
import { isAsking } from '../ui/surfaces/Dialog.tsx';
import type { Room } from '../ui/surfaces/room.ts';
import { BEGINS_MS, RoomProvider } from '../ui/surfaces/room.ts';
import { Sheet } from '../ui/surfaces/Sheet.tsx';
import { askAgainSoon } from '../ui/surfaces/use-size.ts';
import { ThemeProvider, useTheme } from '../ui/theme/theme.tsx';
import { Careful } from './Careful.tsx';
import { HOME } from './create.ts';
import { ScreenContext } from './hooks.ts';
import { moves, nav, navStore } from './nav.ts';
import type { Entry } from './stack.ts';
import { front as frontOf } from './stack.ts';

export interface LayerProps {
  entry: Entry;
  /** Part of what is seen: the last full screen and the sheets above it. */
  shown: boolean;
  /** Nothing lies above it. */
  front: boolean;
}

export const showsHud = (def: ScreenDef | undefined): boolean =>
  def !== undefined && (def.hud ?? def.tab !== undefined) !== false;

const goHome = (): void => nav.reset(HOME);

/** A question lies above every screen, and has the ear for itself. */
const isAsked = (): boolean => isAsking() || grownUpGate.current() !== null;

/**
 * One open screen. What cannot be seen is put to sleep by React's Activity: it keeps its state and its scroll position,
 * but timers, listeners, animations and its wishes to the stage are taken away until it is seen again.
 */
export const Layer = memo(function Layer({ entry, shown, front }: LayerProps) {
  const { key, id, params, sheet, grownUp, leaving, tray } = entry;
  const { calm } = useTheme();
  const insets = useSafeAreaInsets();
  const def = nav.define(id);
  const here = useSharedValue(0);
  const box = useRef<ComponentRef<typeof View>>(null);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const [asleep, setAsleep] = useState(false);
  if (shown && asleep) setAsleep(false);

  useEffect(() => {
    const arrived = (): void => {
      if (shown) moves.settle(key);
      else if (!leaving) setAsleep(true);
      // a sheet is taken away when it has slid out, see onGone
      else if (!sheet) moves.gone(key);
    };
    // the old screen goes quickly, the new one comes a blink later: two pages of text never lie on each other
    const way = withTiming(
      shown || (sheet && leaving) ? 1 : 0,
      { duration: shown ? 300 : 190, easing: Easing.out(Easing.quad) },
      (finished) => {
        'worklet';
        if (finished) scheduleOnRN(arrived);
      },
    );
    here.value = shown && !sheet ? withDelay(70, way) : way;
  }, [shown, leaving, sheet, key, here]);

  const isRead = useRef(false);
  const begins = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The screen reader begins at the title of the new screen instead of somewhere on the old one. */
  const begin = useCallback((): void => {
    clearTimeout(begins.current);
    isRead.current = false;
    begins.current = setTimeout(() => {
      if (!isAsked()) readFrom(heading.current ?? box.current);
      isRead.current = true;
    }, BEGINS_MS);
  }, []);
  useEffect(() => {
    if (!front) return;
    begin();
    return () => {
      clearTimeout(begins.current);
      isRead.current = false;
    };
  }, [front, begin]);

  const style = useAnimatedStyle(() => ({
    opacity: here.value,
    transform: [{ translateY: calm || sheet ? 0 : (1 - here.value) * 20 }],
  }));

  const tall = sheet && (tray?.tall ?? def?.tall ?? false);
  const hud = showsHud(def);
  const tab = def?.tab !== undefined;
  const onCover = useCallback((covers: boolean) => moves.cover(key, covers), [key]);
  const inFront = useCallback(() => frontOf(navStore.getState().stack)?.key === key, [key]);
  const isHeard = useCallback(() => inFront() && !isAsked(), [inFront]);
  const stands = useCallback(() => isRead.current, []);
  const onPage = useCallback(() => {
    if (isRead.current) begin();
  }, [begin]);
  const room = useMemo(
    (): Room => ({
      kind: sheet ? 'sheet' : 'full',
      tall,
      top: hud && !sheet ? HUD_HEIGHT : 0,
      bottom: tab && !sheet ? TAB_BAR_HEIGHT + insets.bottom : 0,
      inFront,
      isHeard,
      stands,
      onPage,
      heading,
      onCover,
    }),
    [sheet, tall, hud, tab, insets.bottom, inFront, isHeard, stands, onPage, onCover],
  );
  const around = useMemo(() => ({ key, front }), [key, front]);
  const onGone = useCallback(() => moves.gone(key), [key]);
  const onClose = useCallback(() => {
    if (inFront()) nav.back();
  }, [inFront]);

  const Screen = tray?.component ?? (def?.component as React.ComponentType<{ params: unknown }> | undefined);
  if (!Screen) return null;
  const page = (
    <Careful where={tray ? `${id}, tray` : id} onHome={id === HOME ? undefined : goHome}>
      <Screen params={params} />
    </Careful>
  );
  return (
    <Animated.View
      ref={box}
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents={shown ? 'box-none' : 'none'}
      aria-hidden={!front}
      onAccessibilityEscape={nav.back}
      onTouchEnd={askAgainSoon}
      onTouchCancel={askAgainSoon}
      testID={`${tray ? 'tray' : 'screen'}-${id}`}
    >
      <Activity mode={asleep ? 'hidden' : 'visible'}>
        <ScreenContext.Provider value={around}>
          <RoomProvider value={room}>
            <ThemeProvider grownUp={grownUp}>
              {sheet ? (
                <Sheet open={!leaving} onClose={onClose} onGone={onGone} tall={tall}>
                  {page}
                </Sheet>
              ) : (
                <View style={styles.fill} pointerEvents="box-none">
                  {page}
                </View>
              )}
            </ThemeProvider>
          </RoomProvider>
        </ScreenContext.Provider>
      </Activity>
    </Animated.View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
