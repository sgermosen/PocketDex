/**
 * What the tags of OpenStreetMap mean for a child on foot. When the map does not say that a place is public and
 * calm, the answer is no: a missing creature is no loss, a creature on a dangerous road is.
 * https://wiki.openstreetmap.org/wiki/Key:access  https://wiki.openstreetmap.org/wiki/Key:highway
 */
import type { RoadClass, SpotKind } from '@game/core';
import type { Tags } from './types.ts';

const lists = new Map<string, ReadonlySet<string>>();
/** Is the value one of the words in the list? */
function oneOf(value: string | undefined, words: string): boolean {
  if (value === undefined) return false;
  let list = lists.get(words);
  if (!list) lists.set(words, (list = new Set(words.split(' '))));
  return list.has(value);
}

const OPEN = 'yes designated permissive public official';
const CLOSED =
  'no private customers military permit residents delivery agricultural forestry employees students members restricted emergency';

/** Has everybody been invited, or at least nobody been locked out? */
const isOpen = (tags: Tags): boolean =>
  oneOf(tags['foot'], OPEN) || (!oneOf(tags['access'], CLOSED) && !oneOf(tags['foot'], `${CLOSED} discouraged`));
const isInvited = (tags: Tags): boolean => oneOf(tags['access'], OPEN) || oneOf(tags['foot'], OPEN);

const BIG_ROADS =
  'motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link busway bus_guideway raceway';
const SIDEWALK = 'both left right yes separate';

/** Speed limit in km/h, as far as the map knows it. */
export function speedLimit(tags: Tags): number | undefined {
  const texts = [tags['maxspeed'], tags['zone:maxspeed'], tags['maxspeed:type'], tags['source:maxspeed']];
  for (const text of texts) {
    if (!text) continue;
    if (text === 'walk') return 7;
    const number = /(?:^|:|zone:?)(\d+)\s*(mph)?$/.exec(text);
    if (number) return Number(number[1]) * (number[2] ? 1.609 : 1);
    if (text.endsWith('urban')) return 50;
    if (/rural|trunk|motorway|none/.test(text)) return 100;
  }
  return undefined;
}

/**
 * path and street: a child may walk there. major: drawn, and creatures keep away from it. undefined: not on the map,
 * because it is private, underground, indoors or dangerous.
 */
export function roadClass(tags: Tags): RoadClass | undefined {
  const { highway } = tags;
  if (!highway || oneOf(tags['tunnel'], 'yes culvert') || oneOf(tags['indoor'], 'yes corridor room')) return undefined;
  if (oneOf(highway, BIG_ROADS)) return 'major';
  const isStreet = oneOf(highway, 'tertiary tertiary_link unclassified residential living_street service road');
  if (isStreet) return streetClass(highway, tags);
  return isPath(highway, tags) ? 'path' : undefined;
}

function streetClass(highway: string, tags: Tags): RoadClass | undefined {
  if (highway === 'service' && oneOf(tags['service'], 'driveway parking_aisle drive-through emergency_access bus')) {
    return undefined;
  }
  if (!isOpen(tags)) return oneOf(tags['foot'], 'no discouraged') && !oneOf(tags['access'], CLOSED) ? 'major' : undefined;
  if (tags['motorroad'] === 'yes') return 'major';
  const speed = speedLimit(tags);
  if (speed !== undefined && speed > 50) return 'major';
  if (oneOf(highway, 'residential living_street service')) return 'street';
  // through roads: only with a sidewalk or a low speed, because outside of towns they have neither
  const hasSidewalk = oneOf(tags['sidewalk'], SIDEWALK) || oneOf(tags['sidewalk:both'], SIDEWALK);
  if (highway === 'unclassified' && (speed !== undefined || tags['lit'] === 'yes') && tags['sidewalk'] !== 'no') return 'street';
  return hasSidewalk || (speed !== undefined && speed <= 30) ? 'street' : 'major';
}

function isPath(highway: string, tags: Tags): boolean {
  if (!isOpen(tags) || oneOf(tags['ford'], 'yes stepping_stones') || tags['informal'] === 'yes') return false;
  if (tags['conveying'] && tags['conveying'] !== 'no') return false;
  // a zebra crossing is a way, but nothing should wait for a child in the middle of the road
  if ([tags['footway'], tags['path'], tags['cycleway']].includes('crossing')) return false;
  if (tags['sac_scale'] && tags['sac_scale'] !== 'hiking') return false;
  if (oneOf(tags['trail_visibility'], 'bad horrible no')) return false;
  if (oneOf(highway, 'footway pedestrian path steps track')) return true;
  return oneOf(highway, 'cycleway bridleway') && oneOf(tags['foot'], OPEN);
}

/** The least important lines go first when a pack gets too big. */
export const isSidewalk = (tags: Tags): boolean => tags['footway'] === 'sidewalk' || tags['path'] === 'sidewalk';

export const isRailway = (tags: Tags): boolean =>
  oneOf(tags['railway'], 'rail light_rail narrow_gauge subway') && !oneOf(tags['tunnel'], 'yes');

/** Ground where nobody should look for creatures: closed, dangerous, or a place for quiet. */
export function isClosedGround(tags: Tags): boolean {
  if (tags['military'] || tags['aeroway'] === 'aerodrome') return true;
  if (oneOf(tags['landuse'], 'military industrial railway construction quarry landfill cemetery farmyard depot')) return true;
  if (oneOf(tags['amenity'], 'school kindergarten childcare prison grave_yard hospital clinic police fire_station')) return true;
  if (oneOf(tags['power'], 'plant substation') || oneOf(tags['man_made'], 'works wastewater_plant')) return true;
  return oneOf(tags['leisure'], 'golf_course shooting_ground');
}

/** Green that everybody may enter. Gardens need a name or an invitation, because most of them are private. */
export function isPublicGreen(tags: Tags): boolean {
  if (!isOpen(tags) || tags['fee'] === 'yes' || tags['garden:type'] === 'residential') return false;
  if (oneOf(tags['leisure'], 'park common recreation_ground playground')) return true;
  if (oneOf(tags['landuse'], 'recreation_ground village_green')) return true;
  return tags['leisure'] === 'garden' && (isInvited(tags) || Boolean(tags['name']));
}

export const isWater = (tags: Tags): boolean =>
  (tags['natural'] === 'water' || oneOf(tags['landuse'], 'reservoir basin') || oneOf(tags['waterway'], 'riverbank dock')) &&
  !oneOf(tags['intermittent'], 'yes') &&
  !oneOf(tags['location'], 'underground');

/** Width in metres of a river that is only drawn as a line. */
export function streamWidth(tags: Tags): number | undefined {
  const usual = { river: 14, canal: 10, stream: 3 }[tags['waterway'] ?? ''];
  if (!usual || oneOf(tags['tunnel'], 'yes culvert') || oneOf(tags['intermittent'], 'yes')) return undefined;
  const known = Number.parseFloat(tags['width'] ?? '');
  return known >= 1 && known <= 300 ? Math.max(3, known) : usual;
}

export const isBuilding = (tags: Tags): boolean =>
  Boolean(tags['building']) && !oneOf(tags['building'], 'no roof ruins') && !oneOf(tags['location'], 'underground');

const USUAL_HEIGHT: Readonly<Record<string, number>> = {
  garage: 3,
  garages: 3,
  carport: 3,
  shed: 3,
  hut: 3,
  kiosk: 3,
  greenhouse: 4,
  bungalow: 5,
  house: 7,
  detached: 7,
  semidetached_house: 7,
  terrace: 8,
  apartments: 14,
  school: 10,
  church: 17,
  cathedral: 30,
  chapel: 9,
  warehouse: 9,
  industrial: 9,
};

/** Height in whole metres from the map, from the number of floors, or as usual for this kind and size of house. */
export function buildingHeight(tags: Tags, areaM2: number): number {
  const limit = (h: number): number => Math.round(Math.max(2, Math.min(250, h)));
  const feet = /^(\d+)'/.exec(tags['height'] ?? '');
  const height = feet ? Number(feet[1]) * 0.3048 : Number.parseFloat((tags['height'] ?? '').replace(',', '.'));
  if (height > 0) return limit(height);
  const floors = Number.parseFloat(tags['building:levels'] ?? '');
  if (floors > 0) return limit(floors * 3.1 + 1.5 + (Number.parseFloat(tags['roof:levels'] ?? '') || 0) * 2.4);
  return USUAL_HEIGHT[tags['building'] ?? ''] ?? (areaM2 < 40 ? 3 : areaM2 < 250 ? 7 : 10);
}

/** Public places worth a visit. `inPark`: sports fields are only public for sure when they lie in a park. */
export function spotKind(tags: Tags, inPark: boolean): SpotKind | undefined {
  if (!isOpen(tags) || tags['fee'] === 'yes' && tags['tourism'] !== 'museum') return undefined;
  if (tags['leisure'] === 'playground') return oneOf(tags['indoor'], 'yes') ? undefined : 'playground';
  if (tags['amenity'] === 'library') return 'library';
  if (tags['tourism'] === 'museum') return 'museum';
  if (tags['amenity'] === 'fountain') return 'fountain';
  if (tags['place'] === 'square') return 'plaza';
  if (tags['highway'] === 'pedestrian' && tags['area'] === 'yes' && tags['name']) return 'plaza';
  if (tags['leisure'] === 'garden') return isPublicGreen(tags) ? 'garden' : undefined;
  if (tags['leisure'] === 'fitness_station') return 'sport';
  if (oneOf(tags['leisure'], 'pitch track')) return inPark || isInvited(tags) ? 'sport' : undefined;
  return isPublicGreen(tags) ? 'park' : undefined;
}
