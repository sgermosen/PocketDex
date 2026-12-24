/** The question for an Overpass server: everything that osm/rules.ts can use, for one whole tile. */
import type { Tile } from '../tile.ts';
import { boundsOf } from '../tile.ts';

/** So that lines and areas do not end at the border of the tile. */
const MARGIN_M = 100;
export const QUERY_TIMEOUT_S = 60;

const WAYS = [
  '["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|pedestrian|footway|path|steps|track|cycleway|bridleway|busway|bus_guideway|raceway|(motorway|trunk|primary|secondary|tertiary)_link)$"]',
  '["railway"~"^(rail|light_rail|narrow_gauge|subway)$"]',
  '["waterway"~"^(river|canal|stream)$"]',
  '["natural"="coastline"]',
];
/** Closed ways and multipolygons. */
const AREAS = [
  '["building"]',
  '["natural"="water"]',
  '["waterway"~"^(riverbank|dock)$"]',
  '["landuse"~"^(reservoir|basin|recreation_ground|village_green|military|industrial|railway|construction|quarry|landfill|cemetery|farmyard|depot)$"]',
  '["leisure"~"^(park|common|recreation_ground|garden|golf_course|shooting_ground)$"]',
  '["military"]',
  '["aeroway"="aerodrome"]',
  '["power"~"^(plant|substation)$"]',
  '["man_made"~"^(works|wastewater_plant)$"]',
  '["amenity"~"^(school|kindergarten|childcare|prison|grave_yard|hospital|clinic|police|fire_station)$"]',
];
/** Also single points. */
const PLACES = [
  '["leisure"~"^(playground|fitness_station|pitch|track)$"]',
  '["amenity"~"^(library|fountain)$"]',
  '["tourism"="museum"]',
  '["place"="square"]',
];

export function overpassQuery(tile: Tile): string {
  const box = boundsOf(tile, MARGIN_M)
    .map((degrees) => degrees.toFixed(5))
    .join(',');
  const lines = [
    ...WAYS.map((filter) => `way${filter};`),
    ...AREAS.flatMap((filter) => [`way${filter};`, `relation["type"="multipolygon"]${filter};`]),
    ...PLACES.map((filter) => `nwr${filter};`),
  ];
  return `[out:json][timeout:${QUERY_TIMEOUT_S}][bbox:${box}];\n(\n${lines.join('\n')}\n);\nout geom qt;\n`;
}
