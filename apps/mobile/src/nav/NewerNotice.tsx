import { createTranslator } from '@game/i18n';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, useWindowDimensions } from 'react-native';
import { config } from '../config.ts';
import { grownUpGate } from '../services/grown-up/gate.ts';
import { services } from '../services/index.ts';
import { realTimers } from '../services/shared/timing.ts';
import { roomStore } from '../stage/ar/room.ts';
import { watchForeground } from '../state/foreground.ts';
import { newerThan } from '../state/game/age.ts';
import { useDevice, useGame } from '../state/index.ts';
import { Wick } from '../ui/game/Wick.tsx';
import { isAsking, tell, useAsking } from '../ui/surfaces/Dialog.tsx';
import { useTheme } from '../ui/theme/theme.tsx';
import { navStore, openOutside } from './nav.ts';
import { createNotice, isQuiet } from './newer.ts';

/** version = its number, as the store shows it. */
export type Newer =
  | { tooOld: false; version: string }
  /**
   * Our server does not understand this app any more. The game goes on, and everything waits on this phone. null = nobody has told us yet that a
   * newer one is in the store: perhaps somebody of the family has another kind of phone, and got it there first.
   */
  | { tooOld: true; version: string | null };

/** What is to be said about the version of this app. null = nothing. A guest never hears that it is too old: guests do not need our server. */
export function useNewer(): Newer | null {
  const version = useGame((g) => newerThan(services.device, g.content.live));
  const tooOld = useGame((g) => g.sync === 'outdated');
  if (tooOld) return { tooOld: true, version };
  return version === null ? null : { tooOld: false, version };
}

/** Opens the page of the game in the store, after a grown-up has agreed. null = it has none yet, so no button leads there. */
export function toTheStore(): (() => void) | null {
  const page = config.storePages[services.device.platform];
  return page ? () => void openOutside(page) : null;
}

const READ = 'newer.read';
/** A grown-up has read about this version in their room: Wick does not say it again. */
export const hasRead = (version: string): void => {
  services.local.set(READ, version).catch(() => undefined);
};

const quietNow = (): boolean =>
  isQuiet({
    nav: navStore.getState(),
    player: useGame.getState().player,
    asking: isAsking() || grownUpGate.current() !== null,
    onTable: roomStore.getState().state !== 'closed',
    inPocket: AppState.currentState === 'background',
  });
function onChange(changed: () => void): () => void {
  const stops = [navStore, useGame, roomStore].map((store) => store.subscribe(changed));
  stops.push(grownUpGate.onChange(changed), watchForeground(changed));
  return () => {
    for (const stop of stops) stop();
  };
}

/** Below this height the words need the room, and with large letters all of it. */
const LOW = 640;
function Messenger() {
  const { height, fontScale } = useWindowDimensions();
  const { readAloud } = useTheme();
  // biome-ignore lint/correctness/useExhaustiveDependencies: said once, when it comes
  useEffect(() => {
    if (!readAloud) services.audio.play('wick-talks', { volume: 0.6 });
  }, []);
  if (height < LOW && fontScale > 1.15) return null;
  return <Wick size={height < LOW ? 88 : 148} />;
}

/** Outside of the component: said once in a start, however often the screens are made anew. */
const notice = createNotice({
  timers: realTimers,
  isQuiet: quietNow,
  read: () => services.local.get(READ),
  say() {
    const t = createTranslator(useDevice.getState().locale);
    const isChild = useGame.getState().player.profile.ageBand !== 'adult';
    const onPress = toTheStore();
    void tell({
      title: t('shell.newer.title'),
      text: [t('shell.newer.text'), ...(isChild ? [t('shell.newer.show')] : [])].join(' '),
      picture: <Messenger />,
      ...(onPress ? { link: { label: t('shell.newer.store'), onPress } } : {}),
      yes: { label: t('shell.newer.goOn'), icon: 'sign-play' },
    });
  },
});

/** Wick says that there is a newer Mirabrilla. Draws nothing itself. */
export function NewerNotice(): null {
  const newer = useNewer();
  const asking = useAsking();
  const quiet = useSyncExternalStore(onChange, quietNow, quietNow) && !asking;
  const version = quiet && newer?.tooOld ? newer.version : null;
  useEffect(() => {
    notice.follow(version);
    return () => notice.follow(null);
  }, [version]);
  return null;
}
