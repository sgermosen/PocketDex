import type { Vec2 } from '@game/core';

export interface Area {
  outer: Vec2[];
  holes: Vec2[][];
}

/** A line or a single place where one step to the side is one too many. */
export interface Edge {
  line: Vec2[];
  /** So many metres nobody waits near it. */
  reach: number;
}

/** A slope, a dam, a field of falling stones: nobody waits in the middle of it either. */
export interface Hazard {
  area: Area;
  reach: number;
}

/** The parts of an Overpass reply ("out geom") that are used here. */
export type Tags = Readonly<Record<string, string | undefined>>;

export interface OsmPoint {
  lat: number;
  lon: number;
}

export interface OsmNode extends OsmPoint {
  type: 'node';
  id: number;
  tags?: Tags;
}
export interface OsmWay {
  type: 'way';
  id: number;
  geometry?: Array<OsmPoint | null>;
  tags?: Tags;
}
export interface OsmRelation {
  type: 'relation';
  id: number;
  members?: Array<{ type: string; ref: number; role: string; geometry?: Array<OsmPoint | null> }>;
  tags?: Tags;
}
export type OsmElement = OsmNode | OsmWay | OsmRelation;
