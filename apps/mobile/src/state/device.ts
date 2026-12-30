/** What belongs to this phone and never leaves it: settings, the placed globe and the open door to the parent area. */
import type { AtlasPack, LatLng } from '@game/core';
import { project } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { flavourOf, newSalt, quietSpot } from '@game/globe';
import { languageOf, pickLocale } from '@game/i18n';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { Services } from '../contracts/services.ts';
import type { DeviceSettings, DeviceStore, GameStore } from '../contracts/state.ts';
import { SECURE } from '../services/shared/keys.ts';
import type { Timers } from '../services/shared/timing.ts';
import { realTimers } from '../services/shared/timing.ts';
import type { Regions } from './regions.ts';

const SETTINGS = 'settings';
/** Long enough to look around in the parent area, short enough that a child who gets the phone back is outside. */
const PARENT_MS = 5 * 60_000;
/** Closer than this it is the same middle: the code for the other phones rounds, and so does every way there and back. */
const SAME_PLACE_M = 1;
/** So long an empty stage waits for its streets. */
const PATIENCE_MS = 3_000;
/** "Not here" reaches this far around whoever was touched. */
const NOT_HERE_M = 40;

export const DEFAULT_SETTINGS: DeviceSettings = {
  locale: 'auto',
  music: 0.6,
  sounds: 0.85,
  haptics: true,
  calmMotion: false,
  bigButtons: false,
  readAloud: false,
  leftHanded: false,
  arEncounters: true,
  batterySaver: false,
  reminder: null,
};

export interface DeviceDeps {
  services: Pick<Services, 'local' | 'secure' | 'audio' | 'haptics' | 'device' | 'clock'>;
  game: StoreApi<GameStore>;
  regions: Regions;
  isKid(): boolean;
  /** Bytes that nobody can guess. */
  random(n: number): Uint8Array;
  /** Tells everything that speaks: services and content. */
  speak(locale: string): void;
  timers?: Timers;
}
export interface Device {
  store: StoreApi<DeviceStore>;
  open(): Promise<void>;
  /** Asks for a grown-up in any case, also while the parent area is open: before every purchase. */
  confirm(reason: string): Promise<boolean>;
  /** Region packs that are still missing, for example because the globe was placed without network. */
  loadRegions(): Promise<void>;
  /**
   * Once a day: has somebody repaired the map, or taken a dangerous place out? Never during a walk, because nobody disappears in front of
   * a child: call it again when the walk is over. What has arrived meanwhile is drawn then.
   */
  renewRegions(): Promise<void>;
  /** The map of the placed globe can be drawn now, or there is another globe. The region is ready when everybody has drawn it. */
  onMap(listener: MapListener): () => void;
}
/** Answers false, perhaps later, when this map was not wanted any more in the moment it was finished. */
type MapListener = (globe: PlacedGlobe | null, packs: AtlasPack[], isWanted?: () => boolean) => unknown;

const isGlobe = (v: unknown): v is PlacedGlobe => {
  const g = v as Partial<PlacedGlobe> | null;
  return (
    typeof g?.salt === 'string' &&
    typeof g.radiusM === 'number' &&
    typeof g.center?.lat === 'number' &&
    typeof g.center.lng === 'number'
  );
};

const isSamePlace = (a: LatLng, b: LatLng): boolean => {
  const { x, y } = project(a, b);
  return Math.hypot(x, y) < SAME_PLACE_M;
};

export function createDeviceStore({
  services,
  game,
  regions,
  isKid,
  random,
  speak,
  timers = realTimers,
}: DeviceDeps): Device {
  const maps = new Set<MapListener>();
  /** There is something to see of this globe: its streets, or the meadow. */
  let shown: PlacedGlobe | null = null;
  const now = (): number => services.clock.now();

  function localeOf({ locale }: DeviceSettings): string {
    return locale === 'auto' ? pickLocale(services.device.locales()) : locale;
  }
  function use(settings: DeviceSettings): void {
    services.audio.setVolumes({ music: settings.music, sounds: settings.sounds });
    services.haptics.enable(settings.haptics);
    speak(localeOf(settings));
  }

  async function show(globe: PlacedGlobe | null, packs: AtlasPack[], isWanted?: () => boolean): Promise<boolean> {
    shown = globe;
    const drawn = await Promise.all([...maps].map((draw) => draw(globe, packs, isWanted)));
    return !drawn.includes(false);
  }
  /** Nobody waits for the meadow: the streets take its place whenever they are here. */
  function showMeadow(globe: PlacedGlobe | null): void {
    show(globe, []).catch((error: unknown) => console.error('No meadow', error));
  }

  /** New squares are on the phone, but the map was not drawn again. */
  let late = false;
  let renewing: Promise<void> | null = null;
  async function renewRegions(): Promise<void> {
    const { globe, region } = store.getState();
    const isWalking = (): boolean => game.getState().player.outing !== null;
    if (!globe || region !== 'ready' || isWalking()) return;
    const fresh = await regions.renew(globe);
    if (store.getState().globe !== globe || !(fresh || late)) return;
    late = true;
    const packs = fresh ?? (await regions.load(globe));
    if (store.getState().globe !== globe || isWalking()) return;
    // nobody disappears in front of a child who has set off while the map was being drawn
    if (await show(globe, packs, () => !isWalking())) late = false;
  }

  async function loadRegions(seen?: readonly AtlasPack[]): Promise<void> {
    const { globe } = store.getState();
    if (!globe) return;
    const isStillHere = (): boolean => store.getState().globe === globe;
    store.setState({ region: 'loading' });
    const patience = timers.set(() => {
      if (isStillHere() && shown !== globe) showMeadow(globe);
    }, PATIENCE_MS);
    try {
      const packs = await regions.load(globe, seen);
      const quietPlaces = (await regions.quiet()).length;
      if (!isStillHere()) return;
      // an old phone may draw longer than the patience lasts
      timers.clear(patience);
      if (!(await show(globe, packs))) return;
      store.setState({ region: 'ready', quietPlaces });
      late = false;
    } catch (error) {
      if (isStillHere()) store.setState({ region: 'missing' });
      throw error;
    } finally {
      timers.clear(patience);
    }
  }

  /**
   * Questions stand in line, because a second one would push the first one away. A yes to any of them opens the parent
   * area for its whole time.
   */
  let line: Promise<unknown> = Promise.resolve();
  function confirm(reason: string, needless: () => boolean = () => false): Promise<boolean> {
    const answer = line.then(async () => {
      if (needless()) return true;
      const sure = await services.device.confirmGrownUp(reason, { question: isKid() });
      if (sure) store.setState({ parentUntil: now() + PARENT_MS });
      return sure;
    });
    line = answer.catch(() => undefined);
    return answer;
  }
  const isOpen = (): boolean => now() < store.getState().parentUntil;
  /** Whoever wants to come in while somebody else is being asked gets the same answer. */
  let asking: Promise<boolean> | null = null;

  const store = createStore<DeviceStore>()((set, get) => ({
    settings: DEFAULT_SETTINGS,
    locale: 'en',
    globe: null,
    region: 'none',
    quietPlaces: 0,
    parentUntil: 0,
    change(patch) {
      const settings = { ...get().settings, ...patch };
      const locale = localeOf(settings);
      set({ settings, locale });
      use(settings);
      void services.local.set(SETTINGS, settings);
      // mails and names on the server follow the language of the player
      const { phase, player, run } = game.getState();
      if (
        patch.locale !== undefined &&
        phase === 'playing' &&
        languageOf(player.profile.locale) !== languageOf(locale)
      ) {
        run({ type: 'profile.update', patch: { locale } });
      }
    },
    async placeGlobe({ center, radiusM, salt }, seen) {
      if (!isOpen()) throw new Error('Only a grown-up places the globe: call askGrownUp() first');
      const old = get().globe;
      const globe: PlacedGlobe =
        !salt && old && isSamePlace(old.center, center)
          ? { ...old, radiusM }
          : { center, radiusM, salt: salt ?? newSalt(random) };
      // first of all: the map must not move while the creatures stay where they were
      const moved = game.getState().run({ type: 'globe.place', flavour: flavourOf(globe.center) });
      if (!moved.ok && moved.error === 'dailyCap') throw moved;
      await services.secure.set(SECURE.globe, JSON.stringify(globe));
      set({ globe, region: 'loading' });
      // a calm meadow at once; the streets come as soon as they are here
      showMeadow(globe);
      await loadRegions(seen);
    },
    lookAround: (square) => regions.look(square),
    async removeGlobe() {
      // first of all: otherwise a place that this phone could not forget would be back at the next start
      await services.secure.remove(SECURE.globe);
      set({ globe: null, region: 'none', quietPlaces: 0 });
      showMeadow(null);
      await regions.forget();
    },
    async keepQuiet(pos) {
      const { globe } = get();
      if (!globe) return;
      await regions.keepQuiet([...(await regions.quiet()), quietSpot(globe, pos, NOT_HERE_M)]);
      await loadRegions();
    },
    async forgetQuiet() {
      await regions.keepQuiet([]);
      await loadRegions();
    },
    async askGrownUp(reason) {
      if (isOpen()) return true;
      asking ??= confirm(reason, isOpen).finally(() => {
        asking = null;
      });
      return asking;
    },
    closeParentArea: () => set({ parentUntil: 0 }),
  }));

  return {
    store,
    confirm,
    loadRegions: () => loadRegions(),
    renewRegions() {
      renewing ??= renewRegions().finally(() => {
        renewing = null;
      });
      return renewing;
    },
    onMap(listener) {
      maps.add(listener);
      return () => void maps.delete(listener);
    },
    async open() {
      const saved = await services.local.get<Partial<DeviceSettings>>(SETTINGS);
      const settings = { ...DEFAULT_SETTINGS, ...saved };
      store.setState({ settings, locale: localeOf(settings) });
      use(settings);
      const text = await services.secure.get(SECURE.globe);
      let globe: unknown = null;
      try {
        globe = text ? JSON.parse(text) : null;
      } catch {
        // unreadable: the grown-up places it again
      }
      if (!isGlobe(globe)) return;
      // only the number for the page of the grown-ups. When the vault refuses, loadRegions() does, too, and no map appears without its quiet places
      const quietPlaces = await regions.quiet().then(
        (spots) => spots.length,
        () => 0,
      );
      store.setState({ globe, region: 'loading', quietPlaces });
    },
  };
}
