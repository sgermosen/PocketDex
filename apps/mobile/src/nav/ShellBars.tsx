import { lightCap, xpToNext } from '@game/core';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useStore } from 'zustand';
import type { ScreenDef, ScreenId } from '../contracts/nav.ts';
import { UNDISTURBED } from '../fx/reactions.ts';
import { grownUpGate } from '../services/grown-up/gate.ts';
import { roomStore } from '../stage/ar/room.ts';
import { useGame, useSession } from '../state/index.ts';
import { setHudThere } from '../ui/shell/flights.ts';
import { HUD_HEIGHT, Hud } from '../ui/shell/Hud.tsx';
import type { TabId } from '../ui/shell/TabBar.tsx';
import { TabBar } from '../ui/shell/TabBar.tsx';
import { Toasts } from '../ui/shell/Toasts.tsx';
import { useAsking } from '../ui/surfaces/Dialog.tsx';
import { useText } from '../ui/text/useText.ts';
import { glide } from '../ui/theme/motion.ts';
import { useTheme } from '../ui/theme/theme.tsx';
import type { NavState } from './create.ts';
import { useFullPhone } from './full-phone.ts';
import { showsHud } from './Layer.tsx';
import { nav, navStore } from './nav.ts';
import { floor, front } from './stack.ts';

/** Until the HUD has slid in. A reward that takes off earlier would aim at a place above the screen. */
const SLIDE_MS = 420;

const floorOf = (state: NavState): ScreenDef | undefined => {
  const screen = floor(state.stack)?.id;
  return screen && nav.define(screen);
};

/** Slides a bar out over its edge. It stays mounted, so that rewards always know where to land. */
function useSlide(shown: boolean, away: number) {
  const { calm } = useTheme();
  const out = useSharedValue(1);
  useEffect(() => {
    out.value = glide(shown ? 0 : 1, calm, 'settle');
  }, [shown, calm, out]);
  return useAnimatedStyle(() => ({
    // in calm mode it fades, and only then it goes away: a browser would still find it over the button of the next screen
    transform: [{ translateY: calm && out.value < 0.99 ? 0 : out.value * away }],
    opacity: 1 - Math.min(1, Math.max(0, out.value)),
  }));
}

/** The globe stands on the table of the family: nothing but the room is on the screen then. */
const useOnTable = (): boolean =>
  useStore(roomStore, ({ state, mode }) => state !== 'closed' && mode?.mode === 'tabletop');

/** An open sheet has the attention. Screen readers must not find the bars behind it. */
const useBehindSheet = (): boolean => useStore(navStore, (state) => front(state.stack)?.sheet ?? false);

/** Told by the navigation and not by the next render: a reward may come in the same moment as a new screen. */
function useTellFlights(): void {
  useEffect(() => {
    let there = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = (state: NavState): void => {
      const now = showsHud(floorOf(state));
      if (now === there) return;
      there = now;
      clearTimeout(timer);
      if (now) timer = setTimeout(() => setHudThere(true), SLIDE_MS);
      else setHudThere(false);
    };
    setHudThere(false);
    look(navStore.getState());
    const stop = navStore.subscribe(look);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
}

/** Keeper, Light and buttons, connected to the player. */
export function HudBar() {
  const def = useStore(navStore, floorOf);
  const onTable = useOnTable();
  const shown = showsHud(def) && !onTable;
  const style = useSlide(shown, -150);
  const behind = useBehindSheet();
  useTellFlights();

  const t = useText();
  const { nickname, avatar } = useGame((g) => g.player.profile);
  const level = useGame((g) => g.player.level);
  const xp = useGame((g) => g.player.xp);
  const light = useGame((g) => g.player.light.current);
  const cap = useGame((g) => lightCap(g.player));
  const { buttons, thread } = useGame((g) => g.player.wallet);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents={shown ? 'box-none' : 'none'}
      aria-hidden={!shown || behind}
    >
      <Hud
        name={t.nickname(nickname)}
        avatar={avatar}
        level={level}
        levelShare={xp / xpToNext(level)}
        light={light}
        lightCap={cap}
        buttons={buttons}
        thread={thread}
        showThread={def?.hud === 'thread'}
        onKeeper={() => nav.push('settings')}
        onLight={() => nav.push('bag')}
        onButtons={() => nav.push('shop')}
      />
    </Animated.View>
  );
}

/** At the switches nobody plays, and at the top there is the door of the grown-ups. */
const isQuiet = (screen: ScreenId | undefined): boolean =>
  screen === 'settings' || (screen !== undefined && UNDISTURBED.has(screen));
const isAsking = (): boolean => grownUpGate.current() !== null;

/** The small notes, where nobody needs the place. */
export function Notes() {
  useFullPhone();
  const asking = useAsking();
  const askingGrownUp = useSyncExternalStore(grownUpGate.onChange, isAsking, isAsking);
  const quiet = useStore(navStore, (state) => isQuiet(front(state.stack)?.id));
  const def = useStore(navStore, floorOf);
  const onTable = useOnTable();
  return (
    <Toasts
      top={HUD_HEIGHT}
      sheet={useBehindSheet()}
      hud={showsHud(def) && !onTable}
      asking={asking || askingGrownUp}
      quiet={quiet}
    />
  );
}

/** Something waits there: a pot that has hatched, a present, a question for the grown-up. */
function useNews(): Partial<Record<TabId, boolean>> {
  const garden = useGame((g) => g.player.pots.some(({ seed }) => seed !== null && seed.walked >= seed.meters));
  const family = useSession((s) => s.approvals.length > 0);
  return { garden, family };
}

export function Tabs() {
  const tab = useStore(navStore, (state) => floorOf(state)?.tab);
  const onTable = useOnTable();
  const shown = tab !== undefined && !onTable;
  const style = useSlide(shown, 170);
  const behind = useBehindSheet();
  const [last, setLast] = useState<TabId>('globe');
  // while it slides away the toy that was chosen stays where it is
  if (tab && tab !== last) setLast(tab);
  const news = useNews();
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents={shown ? 'box-none' : 'none'}
      aria-hidden={!shown || behind}
    >
      <TabBar current={tab ?? last} onSelect={(next) => nav.reset(next)} news={news} />
    </Animated.View>
  );
}
