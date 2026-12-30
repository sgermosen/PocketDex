/** First look at the elements of OpenStreetMap: what is a road, what is water, where must nobody wait? */
import type { RoadClass, Vec2 } from '@game/core';
import type { Box, Line } from '../geometry.ts';
import { simplifyRing } from '../geometry.ts';
import { letOthersWork } from '../turns.ts';
import type { Projector } from './areas.ts';
import { areaOf, areasOf, trimmed } from './areas.ts';
import { EDGE_TOLERANCE_M } from './edges.ts';
import { closedRings, keyOf } from './rings.ts';
import type { Road } from './roads.ts';
import {
  buildingHeight,
  dangerReach,
  hasSign,
  isBuilding,
  isClosedGround,
  isDangerousInside,
  isLockedGate,
  isMarsh,
  isPool,
  isPrivateWay,
  isPublicGreen,
  isRoundabout,
  isSchool,
  isSidewalk,
  isUnclear,
  isWater,
  roadClass,
  spotKind,
  streamWidth,
  wayReach,
} from './rules.ts';
import type { Area, Edge, Hazard, OsmElement, Tags } from './types.ts';

/** Metres by which lines and outlines may move to save corners. */
export const TOLERANCE = 2.5;
/** A pond or a small playground has few corners anyway, and would lose its shape. */
const SMALL = { m2: 400, tolerance: 1 } as const;
const SMALLEST_HOLE_M2 = 120;
/** Bigger circles are places of their own, with crossings and traffic lights. */
const BIGGEST_ROUNDABOUT_M2 = 20_000;
/** Most fountains are only a point on the map. Nobody says how big they are. */
const FOUNTAIN_RADIUS_M = 4.5;

export interface Found {
  roads: Road[];
  /** Streets with the words of their signs, before anything is joined or left out. */
  named: Array<{ c: RoadClass; isUnclear: boolean; name: string; line: Line }>;
  coast: Line[];
  streams: Array<{ line: Vec2[]; width: number }>;
  greens: Area[];
  water: Area[];
  /** Where people swim, also in the gardens of others. */
  pools: Area[];
  /** Ways end at its border, and it is no part of a park. */
  closed: Area[];
  /** Is no part of a park, but the ways through it are fine. */
  marsh: Area[];
  gates: Set<string>;
  yards: Set<string>;
  /** Schools and kindergartens that are only a point on the map. */
  schools: Vec2[];
  /** Cliffs, walls, weirs, bridges, steps: nobody waits close to them. */
  edges: Edge[];
  /** The same for the ground inside of a dam or a slope. */
  hazards: Hazard[];
  houses: Array<{ area: Area; h: number }>;
  /** With the same area object as in the lists above. */
  places: Array<{ tags: Tags; at: Vec2 | Area }>;
}

/** The part of an area that a tile needs. */
export const trim = (area: Area, frame: Box): Area[] => {
  const part = trimmed(area, frame, areaOf(area) < SMALL.m2 ? SMALL.tolerance : TOLERANCE, SMALLEST_HOLE_M2);
  return part ? [part] : [];
};

export async function sortOut(elements: readonly OsmElement[], project: Projector, frame: Box): Promise<Found> {
  const found: Found = {
    roads: [],
    named: [],
    coast: [],
    streams: [],
    greens: [],
    water: [],
    pools: [],
    closed: [],
    marsh: [],
    gates: new Set(),
    yards: new Set(),
    schools: [],
    edges: [],
    hazards: [],
    houses: [],
    places: [],
  };
  const roundabouts: Line[] = [];
  for (const [i, element] of elements.entries()) {
    if (i % 4000 === 3999) await letOthersWork();
    const { tags } = element;
    if (!tags) continue;
    const reach = dangerReach(tags);
    if (element.type === 'node') {
      const [at] = project([element]);
      if (!at) continue;
      if (reach) found.edges.push({ line: [at], reach });
      if (isLockedGate(tags)) found.gates.add(keyOf(at));
      else if (isSchool(tags)) found.schools.push(at);
      else if (isWater(tags)) {
        const basin = basinAround(at);
        found.water.push(basin);
        noteUse(found, tags, basin);
      } else found.places.push({ tags, at });
      continue;
    }
    if (element.type === 'way') {
      const line = project(element.geometry);
      if (line.length < 2) continue;
      const c = roadClass(tags);
      const onIt = c && (c !== 'major' || isUnclear(tags)) ? wayReach(tags) : 0;
      if (reach || onIt) found.edges.push({ line, reach: Math.max(reach, onIt) });
      const sidewalk = isSidewalk(tags);
      const isStreet = sidewalk || (c !== 'path' && !tags.railway);
      if (c) found.roads.push({ c, sidewalk, isStreet, isUnclear: isUnclear(tags), line });
      else if (isPrivateWay(tags)) for (const p of line) found.yards.add(keyOf(p));
      if (c && tags.name && hasSign(tags)) found.named.push({ c, isUnclear: isUnclear(tags), name: tags.name, line });
      if (isRoundabout(tags)) roundabouts.push(line);
      if (tags.natural === 'coastline') found.coast.push(line);
      const width = streamWidth(tags);
      if (width) found.streams.push({ line, width });
    }
    for (const whole of areasOf(element, project, frame)) {
      if (reach && element.type === 'relation')
        for (const ring of [whole.outer, ...whole.holes]) found.edges.push({ line: [...ring, ring[0]!], reach });
      if (isDangerousInside(tags)) {
        const area = trimmed(whole, frame, EDGE_TOLERANCE_M, SMALLEST_HOLE_M2);
        if (area) found.hazards.push({ area, reach });
      }
      if (isBuilding(tags)) {
        found.houses.push({ area: whole, h: buildingHeight(tags, areaOf(whole)) });
        noteUse(found, tags, whole);
      } else {
        for (const area of trim(whole, frame)) {
          if (isWater(tags)) found.water.push(area);
          else if (isPool(tags)) found.pools.push(area);
          else if (isPublicGreen(tags)) found.greens.push(area);
          if (isMarsh(tags)) found.marsh.push(area);
          noteUse(found, tags, area);
        }
      }
    }
  }
  for (const ring of closedRings(roundabouts)) {
    const island: Area = { outer: simplifyRing(ring, TOLERANCE), holes: [] };
    if (areaOf(island) < BIGGEST_ROUNDABOUT_M2) found.closed.push(island);
  }
  return found;
}

function basinAround({ x, y }: Vec2): Area {
  const corner = (_: unknown, i: number): Vec2 => {
    const turn = ((i + 0.5) / 8) * 2 * Math.PI;
    return { x: x + Math.cos(turn) * FOUNTAIN_RADIUS_M, y: y + Math.sin(turn) * FOUNTAIN_RADIUS_M };
  };
  return { outer: Array.from({ length: 8 }, corner), holes: [] };
}

function noteUse(found: Found, tags: Tags, area: Area): void {
  if (isClosedGround(tags)) found.closed.push(area);
  if (spotKind(tags, true)) found.places.push({ tags, at: area });
}
