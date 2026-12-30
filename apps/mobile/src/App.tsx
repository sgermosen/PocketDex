/** Starts the stores and puts the layers of the app on top of each other. Root.tsx adds the question for grown-ups. */
import { ONBOARDED_FLAG } from '@game/core';
import { reloadAppAsync } from 'expo';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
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
import { NewerNotice } from './nav/NewerNotice.tsx';
import { connectScreens, nav, navStore } from './nav/nav.ts';
import { Opening, SPLASH } from './nav/Opening.tsx';
import {
  BetweenScreens,
  Screens,
  useEndOfTyping,
  useGrownUpDoor,
  useInvitations,
  useSignsOfLife,
  useSystemBack,
} from './nav/Screens.tsx';
import { HudBar, Notes, Tabs } from './nav/ShellBars.tsx';
import { codeOf, remember } from './nav/stumbles.ts';
import { services } from './services/index.ts';
import { useStageMissing } from './stage/hooks.ts';
import { upperEdge, useLightEdge } from './stage/look/upper-edge.ts';
import { useDevice, useGame } from './state/index.ts';
import { startStores } from './state/start.ts';
import { connectUi } from './ui/bridge.ts';
import { useFloor } from './ui/keyboard.ts';
import { useReader } from './ui/reader.ts';
import { fingerAt } from './ui/shell/flights.ts';
import { RewardFlights } from './ui/shell/RewardFlight.tsx';
import { Dialogs, useAsking } from './ui/surfaces/Dialog.tsx';
import { luminance } from './ui/theme/colour-math.ts';
import { realmColours } from './ui/theme/colours.ts';
// a phone has another file for this, so the import has no ending
import { useLetters } from './ui/theme/letters';
import { ThemeProvider, useTheme } from './ui/theme/theme.tsx';

connectUi(services);
connectScreens(screens);
debugTargets.nav = nav;
debugTargets.screens = screens;

/** As large as the app, and nothing else: the keyboard is measured against it. */
const Floor = () => <View {...useFloor()} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill} />;

export function App() {
  const letters = useLetters();
  const phase = useGame((g) => g.phase);
  const tripped = useStart();
  const ready = letters && phase !== 'loading';
  return (
    <GestureHandlerRootView style={styles.app} onTouchStart={touched}>
      <Floor />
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

/** Hears of every finger before anybody else: the phone stays bright, and a present knows where it comes from. */
function touched({ nativeEvent }: GestureResponderEvent): void {
  awake.touched();
  const finger = nativeEvent.changedTouches[0];
  if (finger) fingerAt({ x: finger.pageX, y: finger.pageY });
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
  const reader = useReader();
  return (
    <ThemeProvider
      realm={realm}
      language={language}
      calmMotion={calmMotion}
      leftHanded={leftHanded}
      bigButtons={bigButtons}
      // two voices at once are none: whoever has a reader on hears that one, and ours only after a touch
      readAloud={readAloud && !reader}
    >
      {children}
    </ThemeProvider>
  );
}

/** The first screen. The welcome ends with a flag, so whoever closed the app in the middle of it sees it again. */
function useFirstScreen(): void {
  const met = useGame((g) => g.phase === 'playing' && (g.player.flags[ONBOARDED_FLAG] ?? 0) > 0);
  useEffect(() => {
    const next = firstScreen({ met, stack: navStore.getState().stack, hasWelcome: nav.has('welcome') });
    if (next) nav.reset(next);
  }, [met]);
}

function Game() {
  useFirstScreen();
  useSystemBack();
  useSignsOfLife();
  useEndOfTyping();
  useGrownUpDoor();
  useInvitations();
  useReactions();
  return (
    <>
      <SystemBar />
      <Behind>
        <Screens kind="full" />
        <HudBar />
        <Tabs />
        <Screens kind="sheet" />
        <BetweenScreens />
        <FxHost />
        <RewardFlights />
        <Notes />
      </Behind>
      <Dialogs />
      <NewerNotice />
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
  const painted = useStageMissing();
  const [sky] = realm.sky;
  useEffect(() => {
    if (painted) upperEdge.settle(luminance(sky));
  }, [painted, sky]);
  return <StatusBar style={useLightEdge() || paper ? 'dark' : 'light'} />;
}

// sheets and toys hang over the edge. A browser scrolls there even when it is hidden, as soon as something shall come into view
const CUT = (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden';
const styles = StyleSheet.create({ app: { flex: 1, overflow: CUT, backgroundColor: SPLASH.background } });
