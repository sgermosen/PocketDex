/** All screens with their parameters. Features register a component per screen; nobody imports another feature. */
import type { ItemId, OfferId, RealmId, SpeciesId, StageId } from '@game/core';
import type { Locale } from '@game/i18n';
import type { LegalId } from './legal.ts';

export interface Screens {
  // first run
  welcome: undefined;
  // play
  globe: undefined;
  /** Steps, live map or sofa. */
  ways: undefined;
  handshake: undefined;
  encounter: undefined;
  campfire: undefined;
  quests: undefined;
  // collection
  album: { realm?: RealmId } | undefined;
  species: { id: SpeciesId };
  creature: { uid: string };
  glowUp: { uid: string };
  garden: undefined;
  bag: { item?: ItemId } | undefined;
  shop: { shelf?: 'supplies' | 'seeds' | 'wardrobe' } | undefined;
  wardrobe: undefined;
  photo: { uids?: string[] } | undefined;
  // saga
  saga: { realm?: RealmId } | undefined;
  stage: { id: StageId };
  match: { stage: StageId };
  coop: { stage?: StageId } | undefined;
  story: { beats: 'intro' | 'outro'; realm?: RealmId; stage?: StageId };
  festival: undefined;
  // together
  family: undefined;
  friends: undefined;
  trades: { id?: string } | undefined;
  /** to: this friend or member of the family is chosen already. */
  gifts: { to?: string } | undefined;
  // grown-ups (behind the parent gate)
  parents: undefined;
  placeGlobe: undefined;
  safety: { playerId?: string } | undefined;
  report: undefined;
  approvals: undefined;
  familyStore: { offer?: OfferId } | undefined;
  /**
   * code: the invitation with which a second grown-up joins a family that is already there. forgotten: this phone has asked for a letter because
   * they did not know their password, and they come back with a new one. So the login has their address already. leave: this child, or they
   * themselves, was about to be deleted when the password was missing, and that page opens again behind the login.
   */
  account: { step?: 'register' | 'login' | 'manage'; code?: string; forgotten?: { leave?: string } } | undefined;
  /** kid: a code for this child, at once. add: begins with a new child. */
  pairPhone: { kid?: string; add?: true } | undefined;
  joinFamily: { code?: string } | undefined;
  // small things
  settings: undefined;
  /** Thanks, "© OpenStreetMap contributors", Google's sentence about its AR service, licences of other software. */
  credits: undefined;
  /** One text of docs/legal: privacy notice, terms, refunds, rules, first walk. Open to everybody. language: when somebody reads another one than the game speaks. */
  legal: { text: LegalId; language?: Locale | undefined };
  /** Every component and effect in all states. Only in development and harness builds. */
  gallery: { page?: string } | undefined;
}
export type ScreenId = keyof Screens;

export interface Nav {
  /** Slides a new screen in. */
  push<S extends ScreenId>(
    ...to: undefined extends Screens[S] ? [screen: S, params?: Screens[S]] : [screen: S, params: Screens[S]]
  ): void;
  /** Replaces everything: used for the big places (globe, garden, album, saga, family). */
  reset<S extends ScreenId>(
    ...to: undefined extends Screens[S] ? [screen: S, params?: Screens[S]] : [screen: S, params: Screens[S]]
  ): void;
  /**
   * A sheet that belongs to the front screen and needs no name of its own: nav.tray(PotTray, { pot: 2 }). nav.back() closes it. params stay as they
   * are while it is open: whatever can change comes from the stores. What others want to open as well is a screen with a name.
   */
  tray(component: React.ComponentType, params?: undefined, options?: TrayOptions): void;
  tray<P>(component: React.ComponentType<{ params: P }>, params: P, options?: TrayOptions): void;
  back(): void;
  /** The screen in front. A tray has the name of its screen. */
  readonly current: ScreenId;
}
export interface TrayOptions {
  /** Always as tall as possible, for lists that load or scroll by themselves. */
  tall?: boolean;
}

export interface ScreenDef<S extends ScreenId = ScreenId> {
  component: React.ComponentType<{ params: Screens[S] }>;
  /** full = own scene; sheet = slides over the previous screen, which stays visible. */
  presentation: 'full' | 'sheet';
  /** Sheet only: always as tall as possible, for lists that load or scroll by themselves. Otherwise as tall as its content. */
  tall?: boolean;
  /** Opens only for a grown-up. */
  grownUp?: boolean;
  /** Tab bar visible (globe, garden, album, saga, family). */
  tab?: 'globe' | 'garden' | 'album' | 'saga' | 'family';
  /** Keeper, Light and buttons at the top. Default: only on screens with a tab bar. 'thread' = thread instead of Light, where it is spent (garden, creature). */
  hud?: boolean | 'thread';
  /** Thumbs are held on it, and one that comes at once counts. What answers to a short touch gets its <FirstMoments> from the screen itself. */
  holds?: boolean;
}
export type ScreenTable = { [S in ScreenId]?: ScreenDef<S> };
