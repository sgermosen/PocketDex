/**
 * The list of towns inside the app, so that a grown-up can place the globe without telling anybody where that is.
 *   npm run towns       writes apps/mobile/assets/towns.data
 *
 * Run it when a language is added to packages/i18n or when a name below is wrong, and commit the file. Nothing else
 * runs it: neither the build nor CI downloads anything. The data is GeoNames (CC BY 4.0), out of an npm package that
 * nothing here depends on.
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
import { isStarted } from './started.mjs';

const PACKAGE = 'all-the-cities@3.1.0';
const SHA512 = 'Jx+mZR7lUVSX+qk785T3MRkAJYMvUpOmeNQSCbUl1WcCNpBUKJsQJ6uZzOl3/bWXVIUx1UhDFs8ASDHSI3rvzg==';
const TARGET = fileURLToPath(new URL('../apps/mobile/assets/towns.data', import.meta.url));
const SOURCE = '# GeoNames, CC BY 4.0, https://www.geonames.org';

/** Spanish is the one of Latin America, as everywhere in the game: *Arabia Saudita*, not *Arabia Saudí*. */
const TAGS = { es: 'es-419' };

/**
 * What people call their town, by country: `name at GeoNames > the one we show = other ones`. The one of GeoNames is
 * always found as well. Where people write with our letters we show their own name. Meant is the largest town that is
 * called like that.
 * @type {Record<string, string>}
 */
const NAMES = {
  AR: 'Buenos Aires = Capital Federal, CABA, Bs. As.; Santiago del Estero = Santiago',
  AT: 'Vienna > Wien = Viena; Salzburg = Salzburgo',
  BE: `Brussels > Bruxelles = Brussel, Bruselas; Antwerpen = Antwerp, Anvers, Amberes; Gent = Ghent, Gand, Gante;
    Brugge = Bruges, Brujas; Liège = Luik, Lieja`,
  BO: 'San Julian > San Julián; Santa Cruz de la Sierra = Santa Cruz',
  BY: 'Октябрьский > Oktyabrskiy',
  CA: 'Québec = Quebec City',
  CH: `Genève = Geneva, Ginebra, Genf; Basel = Basle, Basilea, Bâle; Bern = Berna, Berne; Luzern = Lucerne, Lucerna;
    Lausanne = Lausana`,
  CL: `Las Animas > Las Ánimas; Santiago = Santiago de Chile;
    Villa Presidente Frei, Ñuñoa, Santiago, Chile > Ñuñoa`,
  CN: 'Beijing = Pekín, Peking',
  CO: 'Cartagena = Cartagena de Indias; Girardot City > Girardot; Guadalajara de Buga = Buga',
  CR: `Dulce Nombre de Jesus > Dulce Nombre de Jesús; Limón = Puerto Limón; Quesada > Ciudad Quesada = San Carlos;
    San Isidro = San Isidro de El General, Pérez Zeledón`,
  CU: 'Havana > La Habana; San Cristobal > San Cristóbal; Santiago de Cuba = Santiago',
  CZ: 'Prague > Praha = Praga; Pilsen > Plzeň',
  DE: `Munich > München; Nürnberg = Nuremberg; Köln = Cologne, Colonia; Hamburg = Hamburgo; Hannover = Hanover;
    Frankfurt am Main = Frankfurt, Fráncfort`,
  DK: 'Copenhagen > København = Copenhague; Århus > Aarhus',
  DO: `Santiago de los Caballeros = Santiago; Concepción de La Vega = La Vega; San Juan de la Maguana = San Juan;
    Villa Bisonó = Navarrete; San Fernando de Monte Cristi = Monte Cristi, Montecristi`,
  DZ: 'Sidi Senoussi سيدي سنوسي > Sidi Senoussi',
  EC: `Eloy Alfaro > Durán; Nueva Loja = Lago Agrio; Puerto Francisco de Orellana = El Coca; Rosa Zarate > Rosa Zárate;
    Santo Domingo de los Colorados = Santo Domingo`,
  EG: 'Cairo = El Cairo',
  ES: `A Coruña = La Coruña; A Estrada = La Estrada; Alaquàs = Alacuás; Alcoy = Alcoi; Aldaia = Aldaya;
    Alicante = Alacant; Almassora = Almazora; Alzira = Alcira; Barakaldo = Baracaldo; Bergara = Vergara; Bilbao = Bilbo;
    Burriana = Borriana; Cadiz > Cádiz; Calp = Calpe; Carcaixent = Carcagente;
    Castelló de la Plana = Castellón, Castellón de la Plana; City Center > Centro; Ciutadella = Ciudadela; Elche = Elx;
    Errenteria = Rentería; Ferrol = El Ferrol; Figueres = Figueras; Gasteiz / Vitoria > Vitoria-Gasteiz;
    Gernika-Lumo = Guernica; Getxo = Guecho; Gijón = Xixón; Girona = Gerona; Guia > Guía; Hondarribia = Fuenterrabía;
    Ibiza = Eivissa; Javea > Jávea = Xàbia; Las Palmas de Gran Canaria = Las Palmas; Leioa = Lejona; Lleida = Lérida;
    Llíria = Liria; Maó = Mahón; Mutxamel = Muchamiel; Ontinyent = Onteniente; Ourense = Orense;
    Palma = Palma de Mallorca, Majorca; Pamplona = Iruña; Pasaia = Pasajes; Ponteareas = Puenteareas; Puçol = Puzol;
    Sagunto = Sagunt; Sama = Langreo, Sama de Langreo; San Vicent del Raspeig = San Vicente del Raspeig;
    Santa Eulària des Riu = Santa Eulalia del Río; Santiago de Compostela = Santiago; Santurtzi = Santurce;
    Sanxenxo = Sangenjo; Sevilla = Seville; Terrassa = Tarrasa; Tui = Tuy; Velez Rubio > Vélez-Rubio; Vic = Vich;
    Vila-real = Villarreal; Vilafranca del Penedès = Villafranca del Penedés;
    Vilagarcía de Arousa = Villagarcía de Arosa; Vilalba = Villalba; Vilanova i la Geltrú = Villanueva y Geltrú;
    Villajoyosa = La Vila Joiosa; Vinaròs = Vinaroz; Xàtiva = Játiva; Xeraco,Jaraco > Xeraco = Jaraco;
    Xirivella = Chirivella; Zaragoza = Saragossa`,
  FI: 'Helsinki = Helsingfors',
  FM: 'Palikir - National Government Center > Palikir',
  FR: 'Bordeaux = Burdeos; Marseille = Marsella; Nice = Niza; Strasbourg = Estrasburgo; Toulouse = Tolosa',
  GB: 'Edinburgh = Edimburgo; Kingston upon Hull = Hull; London = Londres; Newcastle upon Tyne = Newcastle',
  GR: 'Athens = Athína, Atenas; Irákleion = Heraklion',
  GT: 'Guatemala City > Ciudad de Guatemala = Guatemala; Petapa > San Miguel Petapa; Quetzaltenango = Xela',
  HN: `Coxen Hole = Roatán; Las Vegas, Santa Barbara > Las Vegas; Puerto Cortez > Puerto Cortés;
    Santa Rita, Copan > Santa Rita`,
  IE: `An Muileann gCearr > Mullingar; An Ros > Rush; Bearna = Barna; Cill Airne > Killarney; Cluain Meala > Clonmel;
    Droichead Nua > Newbridge; Gaillimh > Galway; Leifear > Lifford; Loch Garman > Wexford; Luimneach > Limerick;
    Ráth Luirc > Charleville; Trá Mhór > Tramore`,
  IL: 'Jerusalem = Jerusalén',
  IN: `Allahābād = Prayagraj; Bengaluru = Bangalore; Chennai = Madras; Cochin = Kochi; Gurgaon = Gurugram;
    Kalimpong, Крукети > Kalimpong; Kolkata = Calcutta, Calcuta; Mumbai = Bombay; Mysore = Mysuru;
    Puducherry = Pondicherry; Thiruvananthapuram = Trivandrum`,
  IT: `Bologna = Bolonia; Florence > Firenze = Florencia; Genoa > Genova; Milan > Milano; Naples > Napoli = Nápoles;
    Padova = Padua; Rome > Roma; Siracusa = Syracuse; Turin > Torino; Venice > Venezia = Venecia`,
  JM: 'Mt Peto > Mount Peto',
  JP: 'Tokyo = Tokio',
  KR: 'Seoul = Seúl',
  KZ: 'Nur-Sultan > Astana',
  LU: 'Luxembourg = Luxemburgo',
  MA: 'Fès = Fez; Marrakesh = Marrakech; Tangier = Tánger',
  MK: `Арачиново > Aračinovo; Булачани > Bulačani; Идризово > Idrizovo; Јурумлери > Jurumleri; Клечовце > Klečovce;
    Петровец > Petrovec; Ранковце > Rankovce; Слупчане > Slupčane; Сопиште > Sopište;
    Старо Нагоричане > Staro Nagoričane; Чучер - Сандево > Čučer-Sandevo`,
  MN: 'Зуунмод > Zuunmod',
  MX: `Anahuac > Anáhuac; Boca del Rio > Boca del Río; Ciudad López Mateos = Atizapán de Zaragoza;
    Ciudad Nezahualcoyotl > Ciudad Nezahualcóyotl; Ciudad Sahagun > Ciudad Sahagún; Estacion Bamoa > Estación Bamoa;
    Heróica Zitácuaro > Zitácuaro; Juárez > Ciudad Juárez; León de los Aldama = León; Mazatlan > Mazatlán;
    Mexico City > Ciudad de México = México, CDMX, México DF; Mixquiahuala de Juarez > Mixquiahuala de Juárez;
    Oaxaca = Oaxaca de Juárez; Paraiso > Paraíso; Parral = Hidalgo del Parral;
    Progreso de Alvaro Obregon > Progreso de Álvaro Obregón; San Francisco Ixhuatan > San Francisco Ixhuatán;
    San Jose de Lourdes > San José de Lourdes; San Jose de los Olvera > San José de los Olvera;
    San José del Cabo = Los Cabos; San Martin Texmelucan de Labastida > San Martín Texmelucan de Labastida;
    San Matias Tlalancaleca > San Matías Tlalancaleca; San Miguel Zapotitlan > San Miguel Zapotitlán;
    San Pedro Tlaltizapan > San Pedro Tlaltizapán; Santa Maria Coatepec > Santa María Coatepec; Teziutlan > Teziutlán;
    Tlaquepaque = San Pedro Tlaquepaque; Tuxtla > Tuxtla Gutiérrez; Túxpam de Rodríguez Cano = Tuxpan; Uman > Umán;
    Ursulo Galván > Úrsulo Galván; Valente Diaz > Valente Díaz; Victoria de Durango = Durango;
    Villa Avila Camacho > Villa Ávila Camacho; Xalapa de Enríquez = Xalapa, Jalapa; Xico = Valle de Chalco;
    Xochitlan Todos Santos > Xochitlán Todos Santos`,
  NI: 'Puerto Cabezas = Bilwi',
  NL: 'The Hague > Den Haag = La Haya',
  NZ: 'Wanganui = Whanganui',
  PA: 'Dolega District > Dolega; Panamá > Ciudad de Panamá = Panama City; Santiago de Veraguas = Santiago',
  PE: `Asentamiento Humano Nicolas de Pierola > Asentamiento Humano Nicolás de Piérola; Cusco = Cuzco;
    El Parco District > El Parco; Los Organos > Los Órganos; Marcara District > Marcará; Nazca = Nasca;
    San Agustin > San Agustín; Santo Tomas > Santo Tomás; Vitarte = Ate`,
  PL: 'Kraków = Cracow, Cracovia; Warsaw > Warszawa = Varsovia',
  PR: `Bayamon > Bayamón; Benitez > Benítez; Boqueron > Boquerón; Las Marias > Las Marías;
    Pueblito del Rio > Pueblito del Río; Santa Barbara > Santa Bárbara`,
  PT: 'Lisbon > Lisboa; Porto = Oporto',
  RO: 'Bucharest > București = Bucarest',
  RS: 'Belgrade > Beograd = Belgrado',
  RU: 'Moscow = Moskva, Moscú; Saint Petersburg = San Petersburgo',
  SD: 'Najaru قرية نجرو > Najaru',
  SE: 'Göteborg = Gothenburg, Gotemburgo; Stockholm = Estocolmo',
  SK: 'Hrochoť,Slovakia > Hrochoť',
  SV: 'Delgado = Ciudad Delgado',
  TR: 'Istanbul = Estambul',
  UA: 'Kyiv = Kiev; Бережани > Berezhany',
  US: `New Orleans = Nueva Orleans; New York City = New York, Nueva York; Philadelphia = Filadelfia;
    Washington, D.C. = Washington, Washington DC`,
  UY: 'Colonia del Sacramento = Colonia',
  VE: 'Ciudad Guayana = Puerto Ordaz',
  VN: 'Ho Chi Minh City = Saigon',
  YE: 'Al-Medy Village, قرية المدي > Al-Medy',
  ZA: 'Cape Town = Ciudad del Cabo; Nelspruit = Mbombela; Port Elizabeth = Gqeberha',
};

/**
 * No towns, although they are in the list, some with thousands of people: a prison, a hostel, a bank, offices,
 * churches, ruins, homes. They are the numbers of GeoNames, because some of them carry the name of a person.
 */
const NOT_A_TOWN = new Set([
  3702057, 7667608, 7668874, 8468896, 8504556, 8739860, 8858133, 10277901, 10295373, 10630176, 11497201, 11609643,
  11609984, 11610338, 11776817, 12032204, 12060448, 12088903,
]);

/** So many places are in from every country, however small they are: *Dingle*, *San Marino*. */
const AT_LEAST = 300;

/** Capital, seat of a region, seat of a district: towns, also when nobody wrote down how many people live there. */
const SEATS = new Set(['PPLC', 'PPLA', 'PPLA2']);
/** Seat of a small district: *Tarapoto*, *Ealing* and half of Lima are only that. */
const SMALL_SEAT = 'PPLA3';
/** Where people speak a language of the game. With the small seats of all countries the list would be too long. */
const OURS = new Set('AR AU BO CA CL CO CR CU DO EC ES GB GT HN IE MX NI NZ PA PE PR PY SV US UY VE'.split(' '));

/** Quarters, single estates, places that nobody lives in any more: nobody finds the way by them. */
const NO_LANDMARK = new Set(['PPLA5', 'PPLX', 'PPLL', 'PPLQ', 'PPLH', 'PPLW']);

/**
 * @typedef {{ id: number, name: string, country: string, kind: string, people: number, lat: number, lng: number }} Place
 * @typedef {Place & { others: string[] }} Town
 */

/**
 * Every place of the package: a row of records, each with its length in front.
 * @param {Uint8Array} bytes
 * @returns {Place[]}
 */
export function places(bytes) {
  let at = 0;
  const number = () => {
    let value = 0;
    for (let unit = 1; ; unit *= 128) {
      if (at >= bytes.length) throw new Error('The file ends in the middle of a place.');
      const byte = bytes[at++];
      value += (byte % 128) * unit; // Not shifted: some are larger than 32 bits.
      if (byte < 128) return value;
    }
  };
  const signed = (value) => (value % 2 ? -(value + 1) / 2 : value / 2);
  const decoder = new TextDecoder();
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
      const isText = key % 8 === 2;
      field[Math.floor(key / 8)] = isText ? decoder.decode(bytes.subarray(at, at + value)) : value;
      if (isText) at += value;
    }
    // Only the difference to the place before is written down, so the ones that nobody wants count as well.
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

/** *St. Louis* is also *Saint Louis*, *Saint-Denis* is also *St. Denis*, *Sankt Pölten* is also *St. Pölten*. */
const saint = (name) =>
  /\bSte?\.? /.test(name)
    ? name.replace(/\bSt(e?)\.? /, 'Saint$1 ')
    : name.replace(/\b(?:Saint(e?)|Sankt|Sint)[ -]/, 'St$1. ');

/** *King's Lynn* is also *Kings Lynn*: hardly anybody looks for that sign on a phone. */
const unmarked = (name) => name.replace(/['’‘`”]/g, '');

/** *Donostia / San Sebastián* is also *Donostia* and *San Sebastián*. */
const variants = (name) =>
  [name, ...name.split(' / ')].flatMap((part) => [part, saint(part)]).flatMap((part) => [part, unmarked(part)]);

/** Gives every town the name that is shown and, in `others`, everything else that people may type. */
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

function kilometres(a, b) {
  const { x, y } = project(a, b);
  return Math.hypot(x, y) / 1000;
}

/** Remembers towns, and which of them share a spelling within a country: *St. Louis* and *Saint Louis*. */
function register() {
  const named = new Map();
  const keys = ({ country, name, others }) => [name, ...others].map((spelling) => `${country} ${fold(spelling)}`);
  return {
    add(town) {
      for (const key of keys(town)) named.set(key, [...(named.get(key) ?? []), town]);
    },
    namesakes: (town) =>
      [...new Set(keys(town).flatMap((key) => named.get(key) ?? []))].filter((other) => other !== town),
  };
}

/**
 * The places that somebody can choose, the largest first, with everything that they are called.
 * @param {Place[]} all
 * @returns {Town[]}
 */
export function chosen(all, names = NAMES) {
  const count = new Map();
  const towns = all
    .filter(({ id }) => !NOT_A_TOWN.has(id))
    .sort((a, b) => b.people - a.people)
    .filter(({ country, kind, people }) => {
      const rank = (count.get(country) ?? 0) + 1;
      count.set(country, rank);
      if (people) return people >= 5000 || rank <= AT_LEAST;
      return SEATS.has(kind) || (kind === SMALL_SEAT && OURS.has(country));
    });
  const kept = register();
  return called(towns, names).filter((town) => {
    // The same name twice within 5 km is one town that was entered twice.
    if (kept.namesakes(town).some((larger) => kilometres(town, larger) < 5)) return false;
    kept.add(town);
    return true;
  });
}

const isLandmark = ({ kind, people }) => people >= 5000 && !NO_LANDMARK.has(kind);

/** The one that everybody means: five times as large as any other town of its name. A quarter is never meant. */
const isMeant = (town, namesakes) =>
  isLandmark(town) && namesakes.filter(isLandmark).every(({ people }) => town.people > 5 * people);

const closest = (towns) => towns.reduce((best, town) => (town.far < best.far ? town : best), { far: Infinity }).name;

/**
 * Tells apart what a country has more than once: *Zaragoza, near Teziutlán*. That is the closest town with more than
 * 50,000 people. More than 100 km away it says nothing, and neither does the same one behind two of a name: then it is
 * the closest of any size.
 */
function hints(towns) {
  const all = register();
  for (const town of towns) all.add(town);
  const landmarks = Map.groupBy(towns.filter(isLandmark), ({ country }) => country);
  const known = new Map();
  for (const town of towns) {
    const namesakes = all.namesakes(town);
    if (!namesakes.length || isMeant(town, namesakes)) continue;
    const around = (landmarks.get(town.country) ?? [])
      .filter((other) => other !== town && !namesakes.includes(other))
      .map((other) => ({ ...other, far: kilometres(town, other) }));
    const large = closest(around.filter(({ people, far }) => people > 50_000 && far < 100));
    known.set(town, { namesakes, large, any: closest(around) });
  }
  return (town) => {
    const { namesakes = [], large, any = '' } = known.get(town) ?? {};
    return large && namesakes.every((other) => known.get(other)?.large !== large) ? large : any;
  };
}

/**
 * The whole file, line by line. `services/towns/search.ts` in the app reads it.
 * @param {Town[]} towns
 */
export function lines(towns) {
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
    ...towns.map((town) =>
      [town.name, town.country, degrees(town.lat), degrees(town.lng), near(town), town.others.join(';')]
        .join('|')
        .replace(/\|+$/, ''),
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

if (isStarted(import.meta.url)) {
  const towns = chosen(places(download()));
  const text = `${lines(towns).join('\n')}\n`;
  writeFileSync(TARGET, text);
  console.log(`${TARGET}: ${towns.length} towns, ${(Buffer.byteLength(text) / 1e6).toFixed(2)} MB`);
}
