/** All screens with their parameters. Features register a component per screen; nobody imports another feature. */
import type { ItemId, OfferId, RealmId, SpeciesId, StageId } from '@game/core';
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
  gifts: undefined;
  // grown-ups (behind the parent gate)
  parents: undefined;
  placeGlobe: undefined;
  safety: { playerId?: string } | undefined;
  report: undefined;
  approvals: undefined;
  familyStore: { offer?: OfferId } | undefined;
  account: { step?: 'register' | 'login' | 'manage' } | undefined;
  pairPhone: { kid?: string } | undefined;
  joinFamily: { code?: string } | undefined;
  // small things
  settings: undefined;
  /** Thanks, "© OpenStreetMap contributors", Google's sentence about its AR service, licences of other software. */
  credits: undefined;
  /** One text of docs/legal: privacy notice, terms, refunds, rules, first walk. Open to everybody. */
  legal: { text: LegalId };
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
  back(): void;
  readonly current: ScreenId;
}

export interface ScreenDef<S extends ScreenId = ScreenId> {
  component: React.ComponentType<{ params: Screens[S] }>;
  /** full = own scene; sheet = slides over the previous screen, which stays visible. */
  presentation: 'full' | 'sheet';
  /** Opens only for a grown-up. */
  grownUp?: boolean;
  /** Tab bar visible (globe, garden, album, saga, family). */
  tab?: 'globe' | 'garden' | 'album' | 'saga' | 'family';
  /** Keeper, Light and buttons at the top. Default: only on screens with a tab bar. 'thread' = thread instead of Light, where it is spent (garden, creature). */
  hud?: boolean | 'thread';
}
export type ScreenTable = { [S in ScreenId]?: ScreenDef<S> };
