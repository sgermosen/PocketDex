/** The question for an Overpass server: everything that osm/rules.ts can use, for one whole tile. */
import type { Tile } from '../tile.ts';
import { boundsOf } from '../tile.ts';
import {
  BIG_ROADS,
  CLOSED_GROUND,
  DANGERS,
  GATES,
  MARSH,
  PATHS,
  PATHS_FOR_OTHERS,
  POOLS,
  SCHOOLS,
  STREAMS,
  STREETS,
  TRACKS,
} from './rules.ts';

/** So that lines and areas do not end at the border of the tile. */
export const MARGIN_M = 100;
export const QUERY_TIMEOUT_S = 60;

/** The same words as in the rules, so that nothing they need is forgotten here. */
const any = (words: string): string => words.replaceAll(' ', '|');
/** Also as one of several words: "downhill; sled". */
const oneOf = (key: string, words: string): string => `["${key}"~"(^|; *)(${any(words)})(;|$)"]`;

const WAYS = [
  `["highway"~"^(${any([BIG_ROADS, STREETS, PATHS, PATHS_FOR_OTHERS].join(' '))})$"]`,
  `["railway"~"^(${any(TRACKS)})$"]`,
  `["waterway"~"^(${Object.keys(STREAMS).join('|')})$"]`,
  '["natural"="coastline"]',
];
/** Closed ways and multipolygons. */
const AREAS = [
  '["building"]',
  `["natural"~"^(water|${any(MARSH)})$"]`,
  '["waterway"~"^(riverbank|dock)$"]',
  '["landuse"~"^(reservoir|basin|recreation_ground|village_green)$"]',
  `["leisure"~"^(park|common|recreation_ground|garden|${any(POOLS)})$"]`,
  ...Object.entries(CLOSED_GROUND).map(([key, words]) => (words === true ? `["${key}"]` : oneOf(key, words))),
];
/** Also single points, and the dangers lines as well. */
const PLACES = [
  '["leisure"~"^(playground|fitness_station|pitch|track)$"]',
  '["amenity"~"^(library|fountain)$"]',
  '["tourism"="museum"]',
  '["place"="square"]',
  ...Object.entries(DANGERS).map(([key, { far, near }]) => oneOf(key, [far, near].filter(Boolean).join(' '))),
];

const POINTS = [
  `["amenity"~"^(${any(SCHOOLS)})$"]`,
  // a gate without a word about access is open to everybody
  ...['access', 'foot', 'locked'].map((key) => `["barrier"~"^(${any(GATES)})$"]["${key}"]`),
];

export function overpassQuery(tile: Tile): string {
  const box = boundsOf(tile, MARGIN_M)
    .map((degrees) => degrees.toFixed(5))
    .join(',');
  const lines = [
    ...WAYS.map((filter) => `way${filter};`),
    ...AREAS.flatMap((filter) => [`way${filter};`, `relation["type"="multipolygon"]${filter};`]),
    ...PLACES.map((filter) => `nwr${filter};`),
    ...POINTS.map((filter) => `node${filter};`),
  ];
  return `[out:json][timeout:${QUERY_TIMEOUT_S}][bbox:${box}];\n(\n${lines.join('\n')}\n);\nout geom qt;\n`;
}
