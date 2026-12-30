/**
 * What the tags of OpenStreetMap mean for a child on foot. When the map does not say that a place is public and
 * calm, the answer is no: a missing creature is no loss, a creature on a dangerous road is.
 * https://wiki.openstreetmap.org/wiki/Key:access  https://wiki.openstreetmap.org/wiki/Key:highway
 */
import type { RoadClass, SpotKind } from '@game/core';
import type { Tags } from './types.ts';

const lists = new Map<string, ReadonlySet<string>>();
/** Is one of the values ("a;b" means both) one of the words in the list? */
function oneOf(value: string | undefined, words: string): boolean {
  if (!value) return false;
  const list = lists.get(words) ?? new Set(words.split(' '));
  lists.set(words, list);
  return list.has(value) || (value.includes(';') && value.split(';').some((v) => list.has(v.trim())));
}

const OPEN = 'yes designated permissive public official';
const CLOSED =
  'no private customers military permit residents delivery agricultural forestry employees students members restricted emergency';

/** Has everybody been invited, or at least nobody been locked out? */
const isOpen = (tags: Tags): boolean =>
  oneOf(tags.foot, OPEN) || (!oneOf(tags.access, CLOSED) && !oneOf(tags.foot, `${CLOSED} discouraged`));
const isInvited = (tags: Tags): boolean => oneOf(tags.access, OPEN) || oneOf(tags.foot, OPEN);

const isUnderground = (tags: Tags): boolean =>
  oneOf(tags.tunnel, 'yes culvert flooded') || tags.location === 'underground' || Boolean(tags.level?.startsWith('-'));

// The question for the server (query.ts) is made from the same lists as the rules.
export const BIG_ROADS =
  'motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link busway bus_guideway raceway';
export const STREETS = 'tertiary tertiary_link unclassified residential living_street service road';
export const PATHS = 'footway pedestrian path steps track';
/** Made for somebody else: a child may only use them when the map says so. */
export const PATHS_FOR_OTHERS = 'cycleway bridleway';
export const TRACKS = 'rail light_rail narrow_gauge subway tram funicular preserved';
const SIDEWALK = 'both left right yes separate';
const NONE = 'no none';

/** There are three ways to write it on the map. A sidewalk on one side is enough to walk on. */
const hasNoSidewalk = (tags: Tags): boolean =>
  oneOf(tags.sidewalk, NONE) ||
  oneOf(tags['sidewalk:both'], NONE) ||
  (oneOf(tags['sidewalk:left'], NONE) && oneOf(tags['sidewalk:right'], NONE));

/** Speed limit in km/h, as far as the map knows it. */
export function speedLimit(tags: Tags): number | undefined {
  const texts = [tags.maxspeed, tags['zone:maxspeed'], tags['maxspeed:type'], tags['source:maxspeed']];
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
  if (isUnderground(tags) || oneOf(tags.indoor, 'yes corridor room')) return undefined;
  // railways and trams as well: nobody waits near them, and nobody calls a child from the other side
  if (oneOf(highway, BIG_ROADS) || oneOf(tags.railway, TRACKS)) return 'major';
  if (highway && oneOf(highway, STREETS)) return streetClass(highway, tags);
  return highway && isPath(highway, tags) ? 'path' : undefined;
}

function streetClass(highway: string, tags: Tags): RoadClass | undefined {
  if (highway === 'service') {
    if (oneOf(tags.service, 'driveway parking_aisle drive-through emergency_access bus')) return undefined;
    // most of these lead over somebody's yard, so there must be a sign that everybody may come
    if (tags.service !== 'alley' && !tags.name && !isInvited(tags)) return undefined;
  }
  if (!isOpen(tags)) return oneOf(tags.foot, 'no discouraged') && !oneOf(tags.access, CLOSED) ? 'major' : undefined;
  if (tags.motorroad === 'yes' || isRoundabout(tags)) return 'major';
  const speed = speedLimit(tags);
  if (speed !== undefined && speed > 50) return 'major';
  if (oneOf(highway, 'residential living_street service')) return 'street';
  // through roads: only with a sidewalk or a low speed, because outside of towns they have neither
  const hasSidewalk = oneOf(tags.sidewalk, SIDEWALK) || oneOf(tags['sidewalk:both'], SIDEWALK);
  if (highway === 'unclassified' && (speed !== undefined || tags.lit === 'yes') && !hasNoSidewalk(tags))
    return 'street';
  return hasSidewalk || (speed !== undefined && speed <= 30) ? 'street' : 'major';
}

function isPath(highway: string, tags: Tags): boolean {
  if (!isOpen(tags) || oneOf(tags.ford, 'yes stepping_stones') || tags.informal === 'yes') return false;
  if (tags.conveying && tags.conveying !== 'no') return false;
  // a zebra crossing is a way, but nothing should wait for a child in the middle of the road
  if ([tags.footway, tags.path, tags.cycleway].some((kind) => oneOf(kind, 'crossing traffic_island'))) return false;
  if (tags.crossing && tags.crossing !== 'no') return false;
  // narrow, and water on both sides
  if (tags.man_made === 'pier' || tags.floating === 'yes') return false;
  if (tags.hazard || (tags.sac_scale && tags.sac_scale !== 'hiking')) return false;
  if (oneOf(tags.trail_visibility, 'bad horrible no')) return false;
  return oneOf(highway, PATHS) || (oneOf(highway, PATHS_FOR_OTHERS) && oneOf(tags.foot, OPEN));
}

/**
 * The map only says that the street is not an important one. Between houses such a street is quiet; outside of towns it
 * is fast and has no sidewalk.
 */
export const isUnclear = (tags: Tags): boolean =>
  tags.highway === 'unclassified' &&
  !hasNoSidewalk(tags) &&
  speedLimit(tags) === undefined &&
  roadClass(tags) === 'major' &&
  roadClass({ ...tags, lit: 'yes' }) === 'street';

/** Has the name of this way a sign at the corner? Not a railway, and not a path in the woods. The old streets of a town are often only for walkers. */
export const hasSign = (tags: Tags): boolean =>
  oneOf(tags.highway, `${BIG_ROADS} ${STREETS} pedestrian`) && !tags.railway;

/** A road or path that is there, but not for everybody. */
export const isPrivateWay = (tags: Tags): boolean => Boolean(tags.highway) && !isOpen(tags);

export const GATES = 'gate lift_gate swing_gate sliding_gate wicket_gate kissing_gate turnstile door entrance';
export const isLockedGate = (tags: Tags): boolean =>
  oneOf(tags.barrier, GATES) && (tags.locked === 'yes' || !isOpen(tags));

/** The least important lines go first when a pack gets too big. */
export const isSidewalk = (tags: Tags): boolean => tags.footway === 'sidewalk' || tags.path === 'sidewalk';

/** Nothing waits on the island in the middle. A round path in a park is no danger. */
export const isRoundabout = (tags: Tags): boolean =>
  oneOf(tags.junction, 'roundabout circular') && (oneOf(tags.highway, BIG_ROADS) || oneOf(tags.highway, STREETS));

/** Ground where nobody should look for creatures: closed, dangerous, or a place for quiet. true = any value. */
export const CLOSED_GROUND: Readonly<Record<string, string | true>> = {
  aeroway: 'aerodrome airstrip heliport helipad runway taxiway apron',
  amenity:
    'school kindergarten childcare prison police fire_station embassy grave_yard hospital clinic nursing_home social_facility parking bus_station fuel animal_shelter animal_boarding',
  attraction: 'animal',
  hazard: 'minefield shooting_range',
  landuse:
    'military industrial railway port harbour garages depot construction brownfield quarry landfill cemetery farmyard animal_keeping',
  leisure:
    'sports_centre stadium water_park marina golf_course disc_golf_course shooting_ground firing_range horse_riding dog_park',
  man_made: 'works wastewater_plant',
  military: true,
  natural: 'scree glacier',
  office: 'diplomatic',
  'piste:type': 'downhill sled snow_park ski_jump',
  power: 'plant substation',
  sport: 'shooting archery golf disc_golf motor motocross karting horse_racing equestrian model_aerodrome free_flying',
  tourism: 'zoo theme_park camp_site caravan_site',
  zoo: true,
};
const closedGround = Object.entries(CLOSED_GROUND);

/** On a road these words tell what happens on it. The ground in the middle of a round way through the woods is as good as any other. */
const ABOUT_THE_WAY: readonly string[] = ['hazard', 'natural', 'piste:type', 'sport'];
const isWay = (tags: Tags): boolean => Boolean(tags.highway) && tags.highway !== 'raceway' && tags.area !== 'yes';

export function isClosedGround(tags: Tags): boolean {
  // the park above an underground car park is as good as any other
  if (tags.amenity === 'parking' && (tags.parking ?? 'surface') !== 'surface') return false;
  return closedGround.some(
    ([key, words]) =>
      (words === true ? Boolean(tags[key]) : oneOf(tags[key], words)) && !(isWay(tags) && ABOUT_THE_WAY.includes(key)),
  );
}

/**
 * Often the map knows only the place of a school or a kindergarten, not its ground. Their playground is then on the map
 * like any other one.
 */
export const SCHOOLS = 'school kindergarten childcare';
export const isSchool = (tags: Tags): boolean => oneOf(tags.amenity, SCHOOLS);

/** Only the paths through it are good to walk on. */
export const MARSH = 'wetland mud sinkhole';
export const isMarsh = (tags: Tags): boolean => oneOf(tags.natural, MARSH);

/**
 * Whoever looks at a phone sees the next step last. Nobody waits so close to a place where one step to the side is one too many, or where
 * something comes down or drives out. Neither side of an edge is safe: from below things fall. Every word and its reason: tasks/T-296.
 */
const AWAY_M = { far: 10, near: 6, onIt: 3 } as const;
export const DANGERS: Readonly<Record<string, Readonly<{ far?: string; near?: string }>>> = {
  aerialway: { near: 'zip_line drag_lift t-bar j-bar platter rope_tow magic_carpet' },
  amenity: { near: 'parking_entrance hunting_stand' },
  barrier: { far: 'retaining_wall', near: 'city_wall ditch cattle_grid' },
  hazard: { far: 'cliff falling_rocks landslide rock_slide avalanche' },
  highway: { far: 'construction' },
  leisure: { near: 'slipway' },
  man_made: { far: 'mineshaft adit beehive', near: 'embankment cutting quay pier breakwater groyne water_well' },
  natural: { far: 'cliff arete sinkhole cave_entrance geyser hot_spring fumarole', near: 'earth_bank gully' },
  'piste:type': { far: 'downhill sled snow_park ski_jump' },
  railway: { far: 'construction', near: 'miniature' },
  tourism: { far: 'viewpoint' },
  waterway: { far: 'dam weir waterfall lock_gate sluice_gate' },
};
const dangers = Object.entries(DANGERS);
/** Their height says how bad it is, when the map knows it. */
const isDrop = ({ natural, barrier, man_made }: Tags): boolean =>
  oneOf(natural, 'cliff earth_bank') || barrier === 'retaining_wall' || oneOf(man_made, 'embankment cutting');
/** They lie below the ground, but where people come out they do not. */
const isMouth = ({ amenity, man_made, natural }: Tags): boolean =>
  amenity === 'parking_entrance' || oneOf(man_made, 'mineshaft adit') || natural === 'cave_entrance';
/** Below this it is a step or a bench, from here on it is as bad as a cliff. */
const DROP_HEIGHT_M = { least: 1, high: 2 } as const;

/** So many metres nobody waits near it. 0: it is no danger that the map knows. */
export function dangerReach(tags: Tags): number {
  if (isUnderground(tags) && !isMouth(tags)) return 0;
  // closed ground, but the path along its edge is not
  const isFar = tags.landuse === 'quarry' || dangers.some(([key, { far }]) => far && oneOf(tags[key], far));
  if (!isFar && !dangers.some(([key, { near }]) => near && oneOf(tags[key], near))) return 0;
  // some write down how far it goes down: -8
  const height = isDrop(tags) ? Math.abs(metresIn(tags.height)) : Number.NaN;
  if (height < DROP_HEIGHT_M.least) return 0;
  return (Number.isNaN(height) ? isFar : height >= DROP_HEIGHT_M.high) ? AWAY_M.far : AWAY_M.near;
}

/**
 * Is the danger everywhere in the area, and not only at its border? Many draw a dam with both of its slopes, and the path lies in the
 * middle. The line of a cliff may be closed as well, all around a hill: then only a word says that the area is the rock itself.
 */
export function isDangerousInside(tags: Tags): boolean {
  if (isWay(tags) || !dangerReach(tags)) return false;
  if (oneOf(tags.waterway, DANGERS.waterway!.far!) || oneOf(tags.hazard, DANGERS.hazard!.far!)) return true;
  if (oneOf(tags.man_made, 'breakwater groyne')) return true;
  return isDrop(tags) && (tags.area === 'yes' || tags.type === 'multipolygon');
}

const isYes = (value: string | undefined): boolean => Boolean(value) && value !== 'no';

/** The same for a way on which people walk: over a bridge or a bank they go on, and on steps they look at their feet. */
export function wayReach(tags: Tags): number {
  if (isYes(tags.bridge) || isYes(tags.embankment)) return AWAY_M.near;
  return tags.highway === 'steps' ? AWAY_M.onIt : 0;
}

/** Green that everybody may enter. Gardens need a name or an invitation, because most of them are private. */
export function isPublicGreen(tags: Tags): boolean {
  if (!isOpen(tags) || tags.fee === 'yes' || oneOf(tags['garden:type'], 'residential community')) return false;
  if (oneOf(tags.leisure, 'park common recreation_ground playground')) return true;
  if (oneOf(tags.landuse, 'recreation_ground village_green')) return true;
  return tags.leisure === 'garden' && (isInvited(tags) || Boolean(tags.name));
}

/** Also a pond, a basin or a brook that is dry for most of the year: after a storm nobody looks at the map. */
export const isWater = (tags: Tags): boolean =>
  (tags.natural === 'water' ||
    tags.amenity === 'fountain' ||
    oneOf(tags.landuse, 'reservoir basin') ||
    oneOf(tags.waterway, 'riverbank dock')) &&
  !isUnderground(tags);

/** Water as well, but most of them belong to somebody: see openPools. */
export const POOLS = 'swimming_pool swimming_area';
export const isPool = (tags: Tags): boolean => oneOf(tags.leisure, POOLS) && !isUnderground(tags);

/** Narrower water gets lost when a phone puts its map together, and then nobody keeps a distance to it. */
const NARROWEST_STREAM_M = 5;
/** Usual width in metres of water that is only drawn as a line. */
export const STREAMS = {
  river: 14,
  canal: 10,
  stream: NARROWEST_STREAM_M,
  ditch: NARROWEST_STREAM_M,
  drain: NARROWEST_STREAM_M,
} as const;

export function streamWidth(tags: Tags): number | undefined {
  const usual = STREAMS[tags.waterway as keyof typeof STREAMS];
  if (!usual || isUnderground(tags)) return undefined;
  const known = Number.parseFloat(tags.width ?? '');
  return known >= 1 && known <= 300 ? Math.max(NARROWEST_STREAM_M, known) : usual;
}

export const isBuilding = (tags: Tags): boolean =>
  Boolean(tags.building) && !oneOf(tags.building, 'no roof ruins') && !isUnderground(tags);

/** "3", "3,5 m", "40 cm", "12'" or "12 ft". NaN when it says nothing. */
function metresIn(text = ''): number {
  const unit = /\d\s*('|ft|cm)/.exec(text)?.[1];
  return Number.parseFloat(text.replace(',', '.')) * (unit === 'cm' ? 0.01 : unit ? 0.3048 : 1);
}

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
  const height = metresIn(tags.height);
  if (height > 0) return limit(height);
  const floors = Number.parseFloat(tags['building:levels'] ?? '');
  if (floors > 0) return limit(floors * 3.1 + 1.5 + (Number.parseFloat(tags['roof:levels'] ?? '') || 0) * 2.4);
  return USUAL_HEIGHT[tags.building ?? ''] ?? (areaM2 < 40 ? 3 : areaM2 < 250 ? 7 : 10);
}

/** Public places worth a visit. `inPark`: sports fields are only public for sure when they lie in a park. */
export function spotKind(tags: Tags, inPark: boolean): SpotKind | undefined {
  if (!isOpen(tags) || (tags.fee === 'yes' && tags.tourism !== 'museum')) return undefined;
  if (tags.leisure === 'playground') return oneOf(tags.indoor, 'yes') ? undefined : 'playground';
  if (tags.amenity === 'library') return 'library';
  if (tags.tourism === 'museum') return 'museum';
  if (tags.amenity === 'fountain') return 'fountain';
  if (tags.place === 'square') return 'plaza';
  if (tags.highway === 'pedestrian' && tags.area === 'yes' && tags.name) return 'plaza';
  if (tags.leisure === 'garden') return isPublicGreen(tags) ? 'garden' : undefined;
  if (tags.leisure === 'fitness_station') return 'sport';
  // everybody stands in the middle of a place, and here somebody rides through it
  if (oneOf(tags.sport, 'skateboard bmx scooter roller_skating cycling')) return undefined;
  if (oneOf(tags.leisure, 'pitch track')) return inPark || isInvited(tags) ? 'sport' : undefined;
  return isPublicGreen(tags) ? 'park' : undefined;
}
