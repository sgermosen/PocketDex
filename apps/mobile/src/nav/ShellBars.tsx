import { lightCap, xpToNext } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useStore } from 'zustand';
import { services } from '../services/index.ts';
import { useGame, useSession } from '../state/index.ts';
import { setHudThere } from '../ui/shell/flights.ts';
import { Hud } from '../ui/shell/Hud.tsx';
import type { TabId } from '../ui/shell/TabBar.tsx';
import { TabBar } from '../ui/shell/TabBar.tsx';
import { glide } from '../ui/theme/motion.ts';
import { useTheme } from '../ui/theme/theme.tsx';
import { showsHud } from './Layer.tsx';
import { nav, navStore } from './nav.ts';
import { floor } from './stack.ts';

/** Slides a bar out over its edge. It stays mounted, so that rewards always know where to land. */
function useSlide(shown: boolean, away: number) {
  const { calm } = useTheme();
  const out = useSharedValue(1);
  const [here, setHere] = useState(false);
  useEffect(() => {
    out.value = glide(shown ? 0 : 1, calm, 'settle');
    const timer = setTimeout(() => setHere(shown), shown ? 420 : 0);
    return () => clearTimeout(timer);
  }, [shown, calm, out]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? 0 : out.value * away }], opacity: 1 - Math.min(1, Math.max(0, out.value)) }));
  return { style, here };
}

/** Keeper, Light and buttons, connected to the player. */
export function HudBar() {
  const screen = useStore(navStore, (state) => floor(state.stack)?.id);
  const def = screen ? nav.define(screen) : undefined;
  const shown = showsHud(def);
  const { style, here } = useSlide(shown, -150);
  useEffect(() => setHudThere(here), [here]);

  const { nickname, avatar } = useGame((g) => g.player.profile);
  const level = useGame((g) => g.player.level);
  const xp = useGame((g) => g.player.xp);
  const light = useGame((g) => g.player.light.current);
  const cap = useGame((g) => lightCap(g.player, services.clock.now()));
  const { buttons, thread } = useGame((g) => g.player.wallet);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents={shown ? 'box-none' : 'none'} aria-hidden={!shown}>
      <Hud
        name={nickname}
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

/** Something waits there: a pot that has hatched, a present, a question for the grown-up. */
function useNews(): Partial<Record<TabId, boolean>> {
  const garden = useGame((g) => g.player.pots.some(({ seed }) => seed !== null && seed.walked >= seed.meters));
  const family = useSession((s) => s.approvals.length > 0);
  return { garden, family };
}

export function Tabs() {
  const tab = useStore(navStore, (state) => {
    const screen = floor(state.stack)?.id;
    return screen && nav.define(screen)?.tab;
  });
  const { style } = useSlide(tab !== undefined, 170);
  const [last, setLast] = useState<TabId>('globe');
  // while it slides away the toy that was chosen stays where it is
  if (tab && tab !== last) setLast(tab);
  const news = useNews();
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents={tab ? 'box-none' : 'none'} aria-hidden={!tab}>
      <TabBar current={tab ?? last} onSelect={(next) => nav.reset(next)} news={news} />
    </Animated.View>
  );
}
