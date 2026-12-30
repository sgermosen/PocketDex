/** Public shapes of the package. Positions are metres from the centre of the globe: +x east, +y north. */
import type { LatLng, PersonalSpawn, QuietCircle, Ring, RoadClass, SpotKind, Vec2, WildSpawn } from '@game/core';
import type { GlbDocument } from '@game/glb';

/** Where the grown-up placed the globe. Stays on the family's phones: never send, log or store it anywhere else. */
export interface PlacedGlobe {
  center: LatLng;
  radiusM: number;
  /** base64url of 16 random bytes. Turns map cells into opaque slot numbers. */
  salt: string;
}

/** One walkable cell of the map with its opaque slot number. */
export interface Place {
  /** 0-4095. Of a place only the slot, its ring and "well or not" may leave the phone (ADR 003). */
  slot: number;
  pos: Vec2;
  ring: Ring;
  well: boolean;
  /** The public spot it belongs to, if there is one. */
  spot?: SpotKind;
}

/** Plain data: can be stored as JSON on the phone. */
export interface GlobeMap {
  globe: PlacedGlobe;
  radiusM: number;
  /** Show it on the map ("© OpenStreetMap contributors"). Empty for the invented meadow. */
  attribution: string;
  roads: Array<{ c: RoadClass; p: number[] }>;
  /** Outlines without a repeated last point. Counter-clockwise = area, clockwise = hole. They never overlap. */
  parks: number[][];
  water: number[][];
  buildings: Array<{ h: number; p: number[] }>;
  /** Here nobody waits: a nest, a building site, a bank that has broken away. People walk there as before. */
  quiet: QuietCircle[];
  places: Place[];
}

/** Somebody who can be met right now. */
export interface Neighbour {
  /** Stable while it is there: use it as React key. */
  key: string;
  pos: Vec2;
  ring: Ring;
  /** Goes into the 'purify.start' command as it is. */
  from: { kind: 'wild'; slot: number; window: number; ring: Ring } | { kind: 'personal'; id: string };
  spawn: WildSpawn | PersonalSpawn;
  endsAt: number;
  /** "snowfall" globes: still under the snow because the player is not close yet. Show a small heap of snow. */
  hidden: boolean;
  /** "windy" globes: the wind has carried it a few steps away from its place for this half hour. */
  windy: boolean;
}

export interface WellPlace {
  key: string;
  pos: Vec2;
  /** Goes into the 'well.open' command as it is. */
  at: { kind: 'map'; slot: number } | { kind: 'walkby' };
  spot?: SpotKind;
  /** Filling up again until this time. */
  restsUntil?: number;
}

/** What one sensor sample changed. */
export interface WalkStep {
  /** Where to draw the player. Calm while standing still. */
  pos: Vec2;
  /** Compass direction of the walk: 0 = north, clockwise. */
  headingDeg: number;
  /** Accepted metres since the last step, often 0. Send them with `ms` in the 'walk' command. */
  meters: number;
  /** Time in which these metres were walked. 0 when `meters` is 0. */
  ms: number;
  ring: Ring;
  /** The player has left the globe. The metres still count; show the way back. */
  outside: boolean;
  /** Creatures hide: "you are hurrying!". Nothing counts until it is calm again. */
  tooFast: boolean;
}

export interface PropPlacement {
  /** PropSpec.id, the name of the model. */
  id: string;
  pos: Vec2;
  /** Height of the ground, the roof or the water at this place. */
  y: number;
  /** Turn around the y axis in degrees. */
  yaw: number;
  /** Height of the model in metres. */
  size: number;
}

/** 0 = everything, 1 = simple houses and edges, 2 = far away: only the shapes. */
export type Detail = 0 | 1 | 2;

export interface MapChunk {
  /** "column:row", stable for a globe. */
  id: string;
  centre: Vec2;
  detail: Detail;
  triangles: number;
  doc: GlbDocument;
  /** Only when the triangles were not enough for all details: the player stood here and got the best ones close by. */
  drawnFrom?: Vec2;
  /** Only with the option `splitGlow`: the lit windows, everything that shines by itself. */
  glow?: GlbDocument;
}

/** Every document already stands at its place in the world: show it at [0, 0, 0]. */
export interface MapModels {
  /** The island: ground below the chunks, raised edge and the hills outside. */
  ground: GlbDocument;
  chunks: MapChunk[];
  props: PropPlacement[];
}
