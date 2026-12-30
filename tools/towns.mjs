/**
 * The list of towns that is inside the app, so that a grown-up can place the globe without telling anybody where that is.
 *   npm run towns       writes apps/mobile/assets/towns.data
 *
 * Run it when a language is added to packages/i18n or when a name below is wrong, and commit the file. Nothing else runs it:
 * neither the build nor CI downloads anything. The data is GeoNames (CC BY 4.0), out of an npm package that nothing here depends on.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { project } from '@game/core';
import { LANGUAGES } from '@game/i18n';
import { fold } from '../apps/mobile/src/services/towns/search.ts';

const PACKAGE = 'all-the-cities@3.1.0';
const SHA512 = 'Jx+mZR7lUVSX+qk785T3MRkAJYMvUpOmeNQSCbUl1WcCNpBUKJsQJ6uZzOl3/bWXVIUx1UhDFs8ASDHSI3rvzg==';
const TARGET = fileURLToPath(new URL('../apps/mobile/assets/towns.data', import.meta.url));
const SOURCE = '# GeoNames, CC BY 4.0, https://www.geonames.org';

/** Spanish is the one of Latin America, as everywhere in the game: *Arabia Saudita*, not *Arabia Saudí*. */
const TAGS = { es: 'es-419' };

/**
 * What people call their town, by country: `name at GeoNames > the one we show = other ones`. The one of GeoNames is always found as well.
 * Where people write with our letters we show their own name. Meant is the largest town of that name.
 */
const NAMES = {
  AR: 'Santiago del Estero = Santiago',
  AT: 'Vienna > Wien = Viena; Salzburg = Salzburgo',
  BE: `Brussels > Bruxelles = Brussel, Bruselas; Antwerpen = Antwerp, Anvers, Amberes; Gent = Ghent, Gand, Gante;
    Brugge = Bruges, Brujas; Liège = Luik, Lieja`,
  BO: 'Santa Cruz de la Sierra = Santa Cruz',
  CH: `Genève = Geneva, Ginebra, Genf; Basel = Basle, Basilea, Bâle; Bern = Berna, Berne; Luzern = Lucerne, Lucerna;
    Lausanne = Lausana`,
  CL: 'Santiago = Santiago de Chile',
  CN: 'Beijing = Pekín, Peking',
  CR: 'Quesada > Ciudad Quesada',
  CO: 'Guadalajara de Buga = Buga',
  CU: 'Havana > La Habana; Santiago de Cuba = Santiago',
  CZ: 'Prague > Praha = Praga; Pilsen > Plzeň',
  DE: `Munich > München; Nürnberg = Nuremberg; Köln = Cologne, Colonia; Hamburg = Hamburgo; Hannover = Hanover;
    Frankfurt am Main = Frankfurt, Fráncfort`,
  DK: 'Copenhagen > København = Copenhague; Århus > Aarhus',
  DO: `Santiago de los Caballeros = Santiago; Concepción de La Vega = La Vega; Villa Bisonó = Navarrete;
    San Fernando de Monte Cristi = Monte Cristi, Montecristi`,
  EC: 'Eloy Alfaro > Durán; Nueva Loja = Lago Agrio; Puerto Francisco de Orellana = El Coca',
  EG: 'Cairo = El Cairo',
  ES: `A Coruña = La Coruña; A Estrada = La Estrada; Alaquàs = Alacuás; Alcoy = Alcoi; Aldaia = Aldaya; Alicante = Alacant;
    Almassora = Almazora; Alzira = Alcira; Barakaldo = Baracaldo; Bergara = Vergara; Bilbao = Bilbo; Burriana = Borriana;
    Cadiz > Cádiz; Calp = Calpe; Carcaixent = Carcagente; Castelló de la Plana = Castellón, Castellón de la Plana;
    Ciutadella = Ciudadela; Elche = Elx; Errenteria = Rentería; Ferrol = El Ferrol; Figueres = Figueras;
    Gasteiz / Vitoria > Vitoria-Gasteiz; Gernika-Lumo = Guernica; Getxo = Guecho; Gijón = Xixón; Girona = Gerona;
    Hondarribia = Fuenterrabía; Ibiza = Eivissa; Javea > Jávea = Xàbia; Leioa = Lejona; Lleida = Lérida; Llíria = Liria;
    Maó = Mahón; Mutxamel = Muchamiel; Ontinyent = Onteniente; Ourense = Orense; Palma = Palma de Mallorca, Majorca;
    Pamplona = Iruña; Pasaia = Pasajes; Ponteareas = Puenteareas; Puçol = Puzol; Sagunto = Sagunt;
    San Vicent del Raspeig = San Vicente del Raspeig; Santa Eulària des Riu = Santa Eulalia del Río; Santurtzi = Santurce;
    Santiago de Compostela = Santiago; Sanxenxo = Sangenjo; Sevilla = Seville; Terrassa = Tarrasa; Tui = Tuy; Vic = Vich; Vila-real = Villarreal;
    Vilafranca del Penedès = Villafranca del Penedés; Vilagarcía de Arousa = Villagarcía de Arosa; Vilalba = Villalba;
    Vilanova i la Geltrú = Villanueva y Geltrú; Villajoyosa = La Vila Joiosa; Vinaròs = Vinaroz; Xàtiva = Játiva;
    Xirivella = Chirivella; Zaragoza = Saragossa`,
  FI: 'Helsinki = Helsingfors',
  FR: 'Bordeaux = Burdeos; Marseille = Marsella; Nice = Niza; Strasbourg = Estrasburgo; Toulouse = Tolosa',
  GB: 'Edinburgh = Edimburgo; Kingston upon Hull = Hull; London = Londres; Newcastle upon Tyne = Newcastle',
  GR: 'Athens = Athína, Atenas; Irákleion = Heraklion',
  GT: 'Guatemala City > Ciudad de Guatemala = Guatemala; Petapa > San Miguel Petapa; Quetzaltenango = Xela',
  HN: 'Puerto Cortez > Puerto Cortés',
  IE: `An Muileann gCearr > Mullingar; An Ros > Rush; Cill Airne > Killarney; Cluain Meala > Clonmel;
    Droichead Nua > Newbridge; Gaillimh > Galway; Loch Garman > Wexford; Luimneach > Limerick; Trá Mhór > Tramore`,
  IL: 'Jerusalem = Jerusalén',
  IT: `Bologna = Bolonia; Florence > Firenze = Florencia; Genoa > Genova; Milan > Milano; Naples > Napoli = Nápoles;
    Padova = Padua; Rome > Roma; Siracusa = Syracuse; Turin > Torino; Venice > Venezia = Venecia`,
  JP: 'Tokyo = Tokio',
  KR: 'Seoul = Seúl',
  KZ: 'Nur-Sultan > Astana',
  LU: 'Luxembourg = Luxemburgo',
  MA: 'Tangier = Tánger; Marrakesh = Marrakech; Fès = Fez',
  MK: 'Арачиново > Aračinovo; Петровец > Petrovec; Сопиште > Sopište; Чучер - Сандево > Čučer-Sandevo',
  MN: 'Зуунмод > Zuunmod',
  MX: `Ciudad López Mateos = Atizapán de Zaragoza; Juárez > Ciudad Juárez; León de los Aldama = León;
    Mexico City > Ciudad de México = México, CDMX, México DF;
    Tuxtla > Tuxtla Gutiérrez; Xalapa de Enríquez = Xalapa, Jalapa; Xico = Valle de Chalco`,
  NL: 'The Hague > Den Haag = La Haya',
  PA: 'Panamá > Ciudad de Panamá = Panama City',
  PE: 'Cusco = Cuzco',
  PL: 'Kraków = Cracow, Cracovia; Warsaw > Warszawa = Varsovia',
  PT: 'Lisbon > Lisboa; Porto = Oporto',
  RO: 'Bucharest > București = Bucarest',
  RS: 'Belgrade > Beograd = Belgrado',
  RU: 'Moscow = Moskva, Moscú; Saint Petersburg = San Petersburgo',
  SE: 'Göteborg = Gothenburg, Gotemburgo; Stockholm = Estocolmo',
  TR: 'Istanbul = Estambul',
  UA: 'Kyiv = Kiev; Бережани > Berezhany',
  US: `New Orleans = Nueva Orleans; New York City = New York, Nueva York; Philadelphia = Filadelfia;
    Washington, D.C. = Washington, Washington DC`,
  VE: 'Ciudad Guayana = Puerto Ordaz',
  ZA: 'Cape Town = Ciudad del Cabo',
};

/** No towns, but in the list with thousands of people: a prison, a hostel, a bank, offices, ruins, homes. Numbers of GeoNames, because some carry the name of a person. */
const NOT_A_TOWN = new Set([
  7667608, 7668874, 8468896, 8504556, 8739860, 8858133, 10277901, 10295373, 10630176, 11497201, 11609643, 11609984,
  11776817, 12088903,
]);
/** Capital, seat of a region, seat of a district. Without a number of people they are towns all the same. */
const SEATS = new Set(['PPLC', 'PPLA', 'PPLA2']);
/** Quarters, single estates, places that nobody lives in any more: nobody finds the way by them. */
const NO_LANDMARK = new Set(['PPLA5', 'PPLX', 'PPLL', 'PPLQ', 'PPLH', 'PPLW']);
const isLandmark = ({ kind, people }) => people >= 5000 && !NO_LANDMARK.has(kind);

/** Every place of the package: a row of records, each with its length in front. */
export function places(bytes) {
  let at = 0;
  const number = () => {
    let value = 0;
    for (let unit = 1; ; unit *= 128) {
      if (at === bytes.length) throw new Error('The file ends in the middle of a place.');
      const byte = bytes[at++];
      value += (byte % 128) * unit; // Not shifted: some are larger than 32 bits.
      if (byte < 128) return value;
    }
  };
  const signed = (value) => (value % 2 ? -(value + 1) / 2 : value / 2);
  const text = new TextDecoder();
  const found = [];
  let lat = 0;
  let lng = 0;
  while (at < bytes.length) {
    const length = number();
    const end = at + length;
    const field = {};
    while (at < end) {
      const key = number();
      const value = number();
      field[Math.floor(key / 8)] = key % 8 === 2 ? text.decode(bytes.subarray(at, (at += value))) : value;
    }
    // Only the difference to the place before is written down, so nobody may be left out here.
    lng += signed(field[10]);
    lat += signed(field[11]);
    found.push({
      id: signed(field[1]),
      name: field[2],
      country: field[3],
      kind: field[7],
      people: field[9] ?? 0,
      lat: lat / 100_000,
      lng: lng / 100_000,
    });
  }
  return found;
}

function kilometres(a, b) {
  const { x, y } = project(a, b);
  return Math.hypot(x, y) / 1000;
}

/** The places that somebody can choose, the largest first. The same name twice within 5 km is one town that was entered twice. */
export function chosen(places) {
  const namesakes = new Map();
  return places
    .filter(
      ({ id, kind, people }) =>
        !NOT_A_TOWN.has(id) && (people >= 5000 || kind === 'PPLC' || (people === 0 && SEATS.has(kind))),
    )
    .sort((a, b) => b.people - a.people)
    .filter((town) => {
      const key = `${town.country} ${fold(town.name)}`;
      const larger = namesakes.get(key) ?? [];
      if (larger.some((other) => kilometres(town, other) < 5)) return false;
      namesakes.set(key, [...larger, town]);
      return true;
    });
}

/** *St. Louis* is also *Saint Louis*, *Saint-Denis* is also *St. Denis*, *Sankt Pölten* is also *St. Pölten*. */
const saint = (name) =>
  /\bSte?\.? /.test(name)
    ? name.replace(/\bSt(e?)\.? /, 'Saint$1 ')
    : name.replace(/\b(?:Saint(e?)|Sankt|Sint)[ -]/, 'St$1. ');

/** *King's Lynn* is also *Kings Lynn*: hardly anybody looks for that sign on a phone. */
const unmarked = (name) => name.replace(/['’‘`”]/g, '');

/** *Donostia / San Sebastián* is also *Donostia* and *San Sebastián*. */
const variants = (name) => [name, ...name.split(' / ')].flatMap((part) => [part, saint(part), unmarked(part)]);

/** The towns with the name that is shown and, in `others`, everything else that they are called. */
function called(towns, names) {
  const known = new Map();
  for (const [country, table] of Object.entries(names))
    for (const entry of table.split(/;\s+/)) {
      const [, own, shown = own, others = ''] = /^(.+?)(?: > (.+?))?(?: = (.+))?$/.exec(entry);
      known.set(`${country} ${own}`, [shown, own, ...others.split(', ')].filter(Boolean));
    }
  const result = towns.map((town) => {
    const key = `${town.country} ${town.name}`;
    const spellings = new Map();
    for (const name of (known.get(key) ?? [town.name]).flatMap(variants))
      if (!spellings.has(fold(name))) spellings.set(fold(name), name);
    // The largest comes first, so the smaller ones of the same name keep theirs.
    known.delete(key);
    const [name, ...others] = spellings.values();
    return { ...town, name, others };
  });
  if (known.size) throw new Error(`There is no town called ${[...known.keys()].join(', ')}.`);
  return result;
}

/** For every town the others of its country that share a spelling with it: *St. Louis* and *Saint Louis*. */
function namesakes(towns) {
  const keys = ({ country, name, others }) => [name, ...others].map((spelling) => `${country} ${fold(spelling)}`);
  const named = new Map();
  for (const town of towns) for (const key of keys(town)) named.set(key, [...(named.get(key) ?? []), town]);
  return towns.map((town) => {
    const same = new Set(keys(town).flatMap((key) => named.get(key)));
    same.delete(town);
    return [...same];
  });
}

/** The one that everybody means: not a quarter, and five times as large as any other town of its name. */
const isMeant = (town, rivals) =>
  isLandmark(town) && rivals.filter(isLandmark).every(({ people }) => town.people > 5 * Math.max(people, 5000));

const closest = (towns) =>
  towns.reduce((best, town) => (town.far < best.far ? town : best), { far: Infinity }).name ?? '';

/**
 * Tells apart what a country has more than once: *Zaragoza, near Teziutlán*. That is the closest town with more than 50,000 people.
 * Farther than 100 km away it says nothing, and the same one behind two of a name does not either: then it is the closest of any size.
 */
function hints(towns) {
  const landmarks = Map.groupBy(towns.filter(isLandmark), ({ country }) => country);
  const known = namesakes(towns).map((rivals, index) => {
    const town = towns[index];
    if (!rivals.length || isMeant(town, rivals)) return { rivals };
    const around = (landmarks.get(town.country) ?? [])
      .filter((other) => other !== town && !rivals.includes(other))
      .map(({ name, people, lat, lng }) => ({ name, people, far: kilometres(town, { lat, lng }) }));
    return {
      rivals,
      large: closest(around.filter(({ people, far }) => people > 50_000 && far < 100)),
      any: closest(around),
    };
  });
  const largeOf = new Map(known.map(({ large }, index) => [towns[index], large]));
  return known.map(({ rivals, large, any = '' }) =>
    large && !rivals.some((other) => largeOf.get(other) === large) ? large : any,
  );
}

/** The whole file, line by line. `services/towns/search.ts` in the app reads it. */
export function lines(places, names = NAMES) {
  const towns = called(places, names);
  const near = hints(towns);
  const languages = LANGUAGES.map(
    ({ id }) => new Intl.DisplayNames([TAGS[id] ?? id], { type: 'region', fallback: 'none' }),
  );
  const countries = [...new Set(towns.map(({ country }) => country))].sort();
  const degrees = (value) => Math.round(value * 100) / 100;
  return [
    SOURCE,
    ...countries.map((code) => [code, ...languages.map((language) => language.of(code))].join('|')),
    '',
    ...towns.map(({ name, country, lat, lng, others }, index) =>
      [name, country, degrees(lat), degrees(lng), near[index], others.join(';')].join('|').replace(/\|+$/, ''),
    ),
  ];
}

function download() {
  const folder = mkdtempSync(join(tmpdir(), 'towns-'));
  try {
    const shell = process.platform === 'win32';
    const name = execFileSync('npm', ['pack', PACKAGE, '--silent'], { cwd: folder, encoding: 'utf8', shell }).trim();
    const hash = createHash('sha512').update(readFileSync(join(folder, name)));
    if (hash.digest('base64') !== SHA512)
      throw new Error(`${PACKAGE} is not the file that was checked. Do not use it.`);
    execFileSync('tar', ['-xzf', name, 'package/cities.pbf'], { cwd: folder });
    return readFileSync(join(folder, 'package/cities.pbf'));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const towns = chosen(places(download()));
  const text = `${lines(towns).join('\n')}\n`;
  writeFileSync(TARGET, text);
  console.log(`${TARGET}: ${towns.length} towns, ${(Buffer.byteLength(text) / 1e6).toFixed(2)} MB`);
}
