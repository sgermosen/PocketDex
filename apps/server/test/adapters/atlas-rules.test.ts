import { describe, expect, it } from 'vitest';
import { overpassQuery } from '../../src/atlas/osm/query.ts';
import {
  BIG_ROADS,
  CLOSED_GROUND,
  DANGERS,
  isClosedGround,
  isLockedGate,
  PATHS,
  PATHS_FOR_OTHERS,
  roadClass,
  STREETS,
  speedLimit,
  spotKind,
  TRACKS,
} from '../../src/atlas/osm/rules.ts';
import type { Tags } from '../../src/atlas/osm/types.ts';
import { tileAt } from '../../src/atlas/tile.ts';

const tile = tileAt(2040, 2050);

describe('what a child may walk on', () => {
  const cases: Array<[Tags, ReturnType<typeof roadClass>]> = [
    [{ highway: 'residential' }, 'street'],
    [{ highway: 'living_street', access: 'destination' }, 'street'],
    [{ highway: 'service', service: 'alley' }, 'street'],
    [{ highway: 'service', name: 'Mill Yard' }, 'street'],
    [{ highway: 'service', access: 'yes' }, 'street'],
    [{ highway: 'pedestrian' }, 'path'],
    [{ highway: 'footway' }, 'path'],
    [{ highway: 'steps' }, 'path'],
    [{ highway: 'path', sac_scale: 'hiking' }, 'path'],
    [{ highway: 'cycleway', foot: 'designated' }, 'path'],
    [{ highway: 'track' }, 'path'],
    [{ highway: 'footway', junction: 'roundabout' }, 'path'],
    [{ highway: 'footway', tunnel: 'building_passage' }, 'path'],
    [{ highway: 'footway', access: 'private', foot: 'permissive' }, 'path'],
    [{ highway: 'tertiary', sidewalk: 'both' }, 'street'],
    [{ highway: 'tertiary', maxspeed: '30' }, 'street'],
    [{ highway: 'unclassified', maxspeed: '50' }, 'street'],
    [{ highway: 'unclassified', maxspeed: '50', 'sidewalk:left': 'no', 'sidewalk:right': 'yes' }, 'street'],
    // drawn, but creatures keep away
    [{ highway: 'motorway' }, 'major'],
    [{ highway: 'primary', sidewalk: 'both' }, 'major'],
    [{ highway: 'secondary_link' }, 'major'],
    [{ highway: 'tertiary' }, 'major'],
    [{ highway: 'tertiary', maxspeed: 'DE:urban' }, 'major'],
    [{ highway: 'unclassified' }, 'major'],
    [{ highway: 'unclassified', maxspeed: '50 mph', sidewalk: 'left' }, 'major'],
    // every way in which the map can say that there is no sidewalk
    [{ highway: 'unclassified', maxspeed: '50', sidewalk: 'no' }, 'major'],
    [{ highway: 'unclassified', maxspeed: '50', sidewalk: 'none' }, 'major'],
    [{ highway: 'unclassified', maxspeed: '50', 'sidewalk:both': 'no' }, 'major'],
    [{ highway: 'unclassified', lit: 'yes', 'sidewalk:left': 'no', 'sidewalk:right': 'no' }, 'major'],
    [{ highway: 'residential', foot: 'no' }, 'major'],
    [{ highway: 'residential', motorroad: 'yes' }, 'major'],
    [{ highway: 'residential', maxspeed: '70' }, 'major'],
    [{ highway: 'residential', junction: 'roundabout' }, 'major'],
    [{ highway: 'pedestrian', railway: 'tram' }, 'major'],
    [{ railway: 'rail' }, 'major'],
    [{ railway: 'light_rail', bridge: 'yes' }, 'major'],
    // not on the map at all
    [{ highway: 'residential', access: 'private' }, undefined],
    [{ highway: 'service' }, undefined],
    [{ highway: 'service', service: 'driveway' }, undefined],
    [{ highway: 'service', service: 'parking_aisle' }, undefined],
    [{ highway: 'service', access: 'customers' }, undefined],
    [{ highway: 'footway', access: 'no' }, undefined],
    [{ highway: 'footway', access: 'yes', foot: 'private' }, undefined],
    [{ highway: 'footway', footway: 'crossing' }, undefined],
    [{ highway: 'footway', footway: 'traffic_island' }, undefined],
    [{ highway: 'footway', crossing: 'zebra' }, undefined],
    [{ highway: 'footway', man_made: 'pier' }, undefined],
    [{ highway: 'path', hazard: 'rock_slide' }, undefined],
    [{ highway: 'footway', tunnel: 'yes' }, undefined],
    [{ highway: 'footway', location: 'underground' }, undefined],
    [{ highway: 'steps', level: '-1;0' }, undefined],
    [{ highway: 'footway', indoor: 'yes' }, undefined],
    [{ highway: 'steps', conveying: 'yes' }, undefined],
    [{ highway: 'path', informal: 'yes' }, undefined],
    [{ highway: 'path', sac_scale: 'mountain_hiking' }, undefined],
    [{ highway: 'path', ford: 'stepping_stones' }, undefined],
    [{ highway: 'cycleway' }, undefined],
    [{ highway: 'bridleway' }, undefined],
    [{ highway: 'track', access: 'forestry' }, undefined],
    [{ highway: 'track', access: 'agricultural;forestry' }, undefined],
    [{ railway: 'subway', tunnel: 'yes' }, undefined],
    [{ railway: 'abandoned' }, undefined],
    [{ highway: 'motorway', tunnel: 'yes' }, undefined],
    [{ highway: 'construction' }, undefined],
    [{ highway: 'proposed' }, undefined],
    [{ building: 'yes' }, undefined],
  ];
  it.each(cases)('%j is %s', (tags, expected) => {
    expect(roadClass(tags)).toBe(expected);
  });

  it('understands speed limits', () => {
    const limits: Array<[Tags, number | undefined]> = [
      [{ maxspeed: '30' }, 30],
      [{ maxspeed: '20 mph' }, 20 * 1.609],
      [{ maxspeed: 'walk' }, 7],
      [{ maxspeed: 'DE:zone:30' }, 30],
      [{ 'maxspeed:type': 'FR:zone30' }, 30],
      [{ 'source:maxspeed': 'ES:urban' }, 50],
      [{ maxspeed: 'RO:rural' }, 100],
      [{ maxspeed: 'signals' }, undefined],
      [{}, undefined],
    ];
    for (const [tags, limit] of limits) expect(speedLimit(tags)).toBe(limit);
  });

  it('knows public places from private ones', () => {
    const places: Array<[Tags, boolean, ReturnType<typeof spotKind>]> = [
      [{ leisure: 'playground' }, false, 'playground'],
      [{ leisure: 'playground', access: 'private' }, false, undefined],
      [{ leisure: 'playground', access: 'customers' }, false, undefined],
      [{ leisure: 'garden' }, false, undefined],
      [{ leisure: 'garden', name: 'Rose Garden' }, false, 'garden'],
      [{ leisure: 'garden', name: 'Rose Garden', fee: 'yes' }, false, undefined],
      [{ leisure: 'garden', name: 'Our Beds', 'garden:type': 'community' }, false, undefined],
      [{ leisure: 'pitch' }, false, undefined],
      [{ leisure: 'pitch' }, true, 'sport'],
      [{ leisure: 'pitch', access: 'yes' }, false, 'sport'],
      // everybody would stand in the middle of it
      [{ leisure: 'pitch', sport: 'skateboard;bmx' }, true, undefined],
      [{ amenity: 'library' }, false, 'library'],
      [{ tourism: 'museum', fee: 'yes' }, false, 'museum'],
      [{ place: 'square' }, false, 'plaza'],
      [{ leisure: 'park' }, false, 'park'],
      [{ leisure: 'park', access: 'permit' }, false, undefined],
      [{ landuse: 'grass' }, false, undefined],
    ];
    for (const [tags, inPark, kind] of places) expect(spotKind(tags, inPark), JSON.stringify(tags)).toBe(kind);
  });

  it('knows ground where nobody should look for creatures', () => {
    const closed: Tags[] = [
      { amenity: 'kindergarten' },
      { amenity: 'school', name: 'Hill School' },
      { amenity: 'parking' },
      { amenity: 'parking', parking: 'surface' },
      { amenity: 'embassy' },
      { landuse: 'railway' },
      { landuse: 'industrial;commercial' },
      { leisure: 'sports_centre' },
      { tourism: 'zoo', fee: 'yes' },
      { attraction: 'animal' },
      { military: 'range' },
      { aeroway: 'helipad' },
      { leisure: 'pitch', sport: 'soccer;archery' },
      { leisure: 'disc_golf_course' },
      { 'piste:type': 'sled', area: 'yes' },
      { natural: 'scree' },
      { hazard: 'minefield' },
      { landuse: 'animal_keeping' },
    ];
    for (const tags of closed) expect(isClosedGround(tags), JSON.stringify(tags)).toBe(true);
    const open: Tags[] = [
      { leisure: 'park' },
      { amenity: 'library' },
      { landuse: 'residential' },
      { leisure: 'pitch', sport: 'soccer' },
      { sport: 'miniature_golf' },
      { 'piste:type': 'nordic' },
      // a park may lie on top of it
      { amenity: 'parking', parking: 'underground' },
      { tourism: 'museum' },
      {},
    ];
    for (const tags of open) expect(isClosedGround(tags), JSON.stringify(tags)).toBe(false);
  });

  it('knows locked gates from open ones', () => {
    expect(isLockedGate({ barrier: 'gate', access: 'private' })).toBe(true);
    expect(isLockedGate({ barrier: 'lift_gate', access: 'residents' })).toBe(true);
    expect(isLockedGate({ barrier: 'gate', locked: 'yes' })).toBe(true);
    expect(isLockedGate({ barrier: 'gate' })).toBe(false);
    expect(isLockedGate({ barrier: 'gate', access: 'private', foot: 'yes' })).toBe(false);
    expect(isLockedGate({ barrier: 'bollard', access: 'no' })).toBe(false);
  });
});

describe('the question for the server', () => {
  it('asks for a whole tile with a margin and never for a place inside', () => {
    const query = overpassQuery(tile);
    expect(query).toMatch(/^\[out:json]\[timeout:60]\[bbox:(-?\d+\.\d{5},?){4}];/);
    const [south, west, north, east] = /bbox:([^\]]+)/.exec(query)![1]!.split(',').map(Number) as [
      number,
      number,
      number,
      number,
    ];
    expect(south).toBeLessThan(tile.origin.lat);
    expect(tile.origin.lat - south).toBeCloseTo(100 / 111_320, 4);
    expect(west).toBeLessThan(tile.origin.lng);
    expect(east - west).toBeGreaterThan(360 / 4096);
    expect(north - south).toBeGreaterThan(tile.height / 111_320);
    expect(query.trim().endsWith('out geom qt;')).toBe(true);
    // the edge of the world has no other side
    expect(overpassQuery(tileAt(0, 2000))).toContain(',-180.00000,');
    expect(overpassQuery(tileAt(4095, 2000))).toMatch(/,180\.00000]/);
  });

  it('asks for everything that the rules want to know', () => {
    const query = overpassQuery(tile);
    /** Would the server send a way with this tag? */
    const isAskedFor = (key: string, value: string): boolean =>
      [...query.matchAll(/(?:way|nwr)\["([^"]+)"(?:(~|=)"([^"]*)")?];/g)].some(([, k, how, text]) => {
        if (k !== key) return false;
        if (!how) return true;
        return how === '=' ? text === value : new RegExp(text!).test(value);
      });
    const wanted: Array<[string, string]> = [
      ...[BIG_ROADS, STREETS, PATHS, PATHS_FOR_OTHERS].flatMap((list) =>
        list.split(' ').map((word): [string, string] => ['highway', word]),
      ),
      ...TRACKS.split(' ').map((word): [string, string] => ['railway', word]),
      ...Object.entries(CLOSED_GROUND).flatMap(([key, words]) =>
        words === true
          ? [[key, 'anything'] as [string, string]]
          : words.split(' ').flatMap(
              (word): Array<[string, string]> => [
                [key, word],
                [key, `other;${word}`],
                [key, `other; ${word}`],
              ],
            ),
      ),
      ...Object.entries(DANGERS).flatMap(([key, { far, near }]) =>
        [far, near].flatMap((words) =>
          (words?.split(' ') ?? []).flatMap(
            (word): Array<[string, string]> => [
              [key, word],
              [key, `other;${word}`],
              [key, `other; ${word}`],
            ],
          ),
        ),
      ),
      ['waterway', 'ditch'],
      ['natural', 'wetland'],
      ['natural', 'coastline'],
      ['leisure', 'playground'],
      ['leisure', 'swimming_pool'],
      ['leisure', 'swimming_area'],
      ['amenity', 'fountain'],
      ['building', 'yes'],
    ];
    for (const [key, value] of wanted) expect(isAskedFor(key, value), `${key}=${value}`).toBe(true);
    expect(isAskedFor('highway', 'proposed')).toBe(false);
    expect(isAskedFor('piste:type', 'nordic')).toBe(false);
    expect(isAskedFor('landuse', 'residential')).toBe(false);
    expect(query).toContain('node["amenity"~"^(school|kindergarten|childcare)$"];');
    for (const key of ['access', 'foot', 'locked'])
      expect(query).toMatch(new RegExp(`node\\["barrier"~"[^"]+"]\\["${key}"];`));
  });
});
