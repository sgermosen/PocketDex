/** Puts the layers of the app on top of each other. Root.tsx starts the stores and adds the question for grown-ups. */
import { ONBOARDED_FLAG } from '@game/core';
import { reloadAppAsync } from 'expo';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { debugTargets } from './debug/registry.ts';
import { screens } from './features/index.ts';
import { FxHost } from './fx/FxHost.tsx';
import { useReactions } from './fx/useReactions.ts';
import { Backdrop } from './nav/Backdrop.tsx';
import { awake } from './nav/bright.ts';
import { Careful, Tripped } from './nav/Careful.tsx';
import { firstScreen } from './nav/first.ts';
import { useStageHidden } from './nav/hooks.ts';
import { connectScreens, nav, navStore } from './nav/nav.ts';
import { Opening, SPLASH } from './nav/Opening.tsx';
import {
  Screens,
  useEndOfTyping,
  useGrownUpDoor,
  useInvitations,
  useSignsOfLife,
  useSystemBack,
} from './nav/Screens.tsx';
import { HudBar, Tabs } from './nav/ShellBars.tsx';
import { codeOf, remember } from './nav/stumbles.ts';
import { services } from './services/index.ts';
import { useDevice, useGame } from './state/index.ts';
import { startStores } from './state/start.ts';
import { connectUi } from './ui/bridge.ts';
import { measureFloor } from './ui/keyboard.ts';
import { HUD_HEIGHT } from './ui/shell/Hud.tsx';
import { RewardFlights } from './ui/shell/RewardFlight.tsx';
import { Toasts } from './ui/shell/Toasts.tsx';
import { Dialogs, useAsking } from './ui/surfaces/Dialog.tsx';
import { luminance } from './ui/theme/colour-math.ts';
import { realmColours } from './ui/theme/colours.ts';
import { ThemeProvider, useTheme } from './ui/theme/theme.tsx';
import { FONTS } from './ui/theme/type.ts';

connectUi(services);
connectScreens(screens);
debugTargets.nav = nav;

export function App() {
  // without our letters the game is still better than without the game
  const [loaded, problem] = useFonts(FONTS);
  const phase = useGame((g) => g.phase);
  const tripped = useStart();
  const ready = (loaded || problem !== null) && phase !== 'loading';
  return (
    <GestureHandlerRootView style={styles.app} onTouchStart={awake.touched} onLayout={measureFloor}>
      <Look>
        <Careful where="app">
          <Backdrop />
          {ready ? <Game /> : null}
        </Careful>
        {tripped && !ready ? <Tripped code={tripped} unsure onAgain={() => void reloadAppAsync()} /> : null}
        <Opening ready={ready || tripped !== null} />
      </Look>
    </GestureHandlerRootView>
  );
}

/** The stores read the phone first. When that fails, nobody shall look at the opening picture for ever. */
function useStart(): string | null {
  const [tripped, setTripped] = useState<string | null>(null);
  useEffect(() => {
    startStores().catch((error: unknown) => {
      setTripped(codeOf(error));
      void remember(services.local, error, { where: 'start', version: services.device.version, at: Date.now() });
    });
  }, []);
  return tripped;
}

/** Colours of the globe and the wishes of the person who holds the phone. */
function Look({ children }: { children: React.ReactNode }) {
  const theme = useGame((g) => g.content.realmById.get(g.player.realm)?.theme);
  const realm = useMemo(() => realmColours(theme), [theme]);
  const language = useDevice((d) => d.locale);
  const { calmMotion, leftHanded, bigButtons, readAloud } = useDevice((d) => d.settings);
  return (
    <ThemeProvider
      realm={realm}
      language={language}
      calmMotion={calmMotion}
      leftHanded={leftHanded}
      bigButtons={bigButtons}
      readAloud={readAloud}
    >
      {children}
    </ThemeProvider>
  );
}

/** The first screen. The welcome ends with a flag, so whoever closed the app in the middle of it sees it again. */
function useFirstScreen(): boolean {
  const met = useGame((g) => g.phase === 'playing' && (g.player.flags[ONBOARDED_FLAG] ?? 0) > 0);
  useEffect(() => {
    const next = firstScreen({ met, stack: navStore.getState().stack, hasWelcome: nav.has('welcome') });
    if (next) nav.reset(next);
  }, [met]);
  return met;
}

function Game() {
  const met = useFirstScreen();
  useSystemBack();
  useSignsOfLife();
  useEndOfTyping();
  useGrownUpDoor();
  useInvitations(met);
  useReactions();
  return (
    <>
      <SystemBar />
      <Behind>
        <Screens kind="full" />
        <HudBar />
        <Tabs />
        <Screens kind="sheet" />
        <FxHost />
        <RewardFlights />
        <Toasts top={HUD_HEIGHT} />
      </Behind>
      <Dialogs />
    </>
  );
}

/** Everything that must be silent for screen readers while a question is open. */
function Behind({ children }: { children: React.ReactNode }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" aria-hidden={useAsking()}>
      {children}
    </View>
  );
}

/** Clock and battery of the phone: dark on paper and bright skies, light at night. */
function SystemBar() {
  const { realm } = useTheme();
  const paper = useStageHidden();
  return <StatusBar style={paper || luminance(realm.sky[0]) > 0.36 ? 'dark' : 'light'} />;
}

// sheets and toys hang over the edge. A browser scrolls there even when it is hidden, as soon as something shall come into view
const CUT = (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden';
const styles = StyleSheet.create({ app: { flex: 1, overflow: CUT, backgroundColor: SPLASH.background } });
