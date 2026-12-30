import { describe, expect, it } from 'vitest';
import { chosen, lines, type Place, places } from '../towns.mjs';

const varint = (value: number): number[] =>
  value < 128 ? [value] : [(value % 128) + 128, ...varint(Math.floor(value / 128))];
const signed = (value: number) => varint(value < 0 ? -2 * value - 1 : 2 * value);
const text = (field: number, value: string) => {
  const bytes = [...new TextEncoder().encode(value)];
  return [...varint(field * 8 + 2), ...varint(bytes.length), ...bytes];
};

/** Writes the file of the package: every position is the difference to the one before. */
function packed(all: Partial<Place>[]): Uint8Array {
  let before = { lat: 0, lng: 0 };
  return new Uint8Array(
    all.flatMap(({ id = 1, name = '', country = '', kind = 'PPL', people = 0, lat = 0, lng = 0 }) => {
      const here = { lat: Math.round(lat * 100_000), lng: Math.round(lng * 100_000) };
      const record = [
        ...[8, ...signed(id)],
        ...text(2, name),
        ...text(3, country),
        ...text(7, kind),
        ...(people ? [72, ...varint(people)] : []),
        ...[80, ...signed(here.lng - before.lng)],
        ...[88, ...signed(here.lat - before.lat)],
      ];
      before = here;
      return [...varint(record.length), ...record];
    }),
  );
}

let last = 0;
/** A place, 22 km away from the one before unless the test says where it is. */
const place = (country: string, name: string, people: number, more: Partial<Place> = {}): Place => {
  last += 1;
  return { id: last, name, country, kind: 'PPL', people, lat: last / 5, lng: 0, ...more };
};
const NONE = {};
const names = (all: Place[]) => chosen(all, NONE).map(({ name }) => name);

describe('reading the package', () => {
  it('finds name, country, kind, people and position of every place', () => {
    const madrid = {
      id: 3117735,
      name: 'Madrid',
      country: 'ES',
      kind: 'PPLC',
      people: 3255944,
      lat: 40.4165,
      lng: -3.70256,
    };
    const sydney = {
      id: 2147714,
      name: 'Sydney',
      country: 'AU',
      kind: 'PPLA',
      people: 4627345,
      lat: -33.86785,
      lng: 151.20732,
    };
    const lanus = {
      id: 3431239,
      name: 'Lanús',
      country: 'AR',
      kind: 'PPLA2',
      people: 0,
      lat: -34.70252,
      lng: -58.3955,
    };
    expect(places(packed([madrid, sydney, lanus]))).toEqual([madrid, sydney, lanus]);
  });
  it('understands numbers that do not fit into 32 bits', () => {
    expect(places(packed([{ id: 3_000_000_000 }]))[0]?.id).toBe(3_000_000_000);
  });
  it('says so when the file ends too early, wherever that is', () => {
    const whole = packed([{ name: 'Madrid', country: 'ES', people: 3_255_944, lat: 40.4165, lng: -3.70256 }]);
    for (let length = 1; length < whole.length; length++)
      expect(() => places(whole.slice(0, length)), `after ${length} bytes`).toThrow('ends in the middle of a place');
  });
});

describe('choosing', () => {
  /** So many larger places that nobody gets in only because a country is small. */
  const full = Array.from({ length: 300 }, (_, i) => place('MX', `Pueblo ${i}`, 6000));

  it('takes 5,000 people and more, the largest first', () => {
    const all = [...full, place('MX', 'Chico', 4999), place('MX', 'Justo', 5000), place('MX', 'Grande', 9000)];
    expect(names(all)).toEqual(['Grande', ...full.map(({ name }) => name), 'Justo']);
  });
  it('takes 300 places of every country, however small they are', () => {
    expect(names([...full, place('SM', 'San Marino', 4500), place('MX', 'Chico', 4999)])).toEqual([
      ...full.map(({ name }) => name),
      'San Marino',
    ]);
  });
  it('takes capitals and seats whose number of people nobody knows', () => {
    const unknown = ['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPL'].map((kind) => place('CN', kind, 0, { kind }));
    expect(names([...full, ...unknown])).toEqual([...full.map(({ name }) => name), 'PPLC', 'PPLA', 'PPLA2']);
  });
  it('takes the seats of small districts where people speak a language of the game', () => {
    const seats = [place('PE', 'Tarapoto', 0), place('GB', 'Ealing', 0), place('CN', 'Weitang', 0)];
    expect(names(seats.map((seat) => ({ ...seat, kind: 'PPLA3' })))).toEqual(['Tarapoto', 'Ealing']);
  });
  it('leaves out what is no town at all', () => {
    expect(names([place('IR', 'A bank', 787_878, { id: 10630176 }), place('IR', 'Karaj', 1_448_075)])).toEqual([
      'Karaj',
    ]);
  });
  it('takes a town only once that was entered twice, and keeps the larger one', () => {
    const [large, small, far] = [
      place('MX', 'San Pedro Garza García', 122_659, { lat: 25.6572, lng: -100.4024 }),
      place('MX', 'San Pedro Garza Garcia', 121_977, { lat: 25.6604, lng: -100.4038 }),
      place('MX', 'San Pedro Garza Garcia', 7000, { lat: 25.76, lng: -100.4038 }),
    ];
    expect(chosen([small, large, far], NONE).map(({ id }) => id)).toEqual([large.id, far.id]);
  });
});

describe('names', () => {
  const called = (all: Place[], table: Record<string, string>) =>
    chosen(all, table).map(({ name, others }) => [name, ...others].join(', '));

  it('shows the name that people use and keeps the others, also the one of GeoNames', () => {
    const table = {
      DE: 'Munich > München; Köln = Cologne, Colonia',
      GT: 'Guatemala City > Ciudad de Guatemala = Guatemala',
    };
    const all = [place('DE', 'Munich', 9003), place('DE', 'Köln', 9002), place('GT', 'Guatemala City', 9001)];
    expect(called(all, table)).toEqual([
      'München, Munich',
      'Köln, Cologne, Colonia',
      'Ciudad de Guatemala, Guatemala City, Guatemala',
    ]);
  });
  it('means the largest town of that name in that country', () => {
    const all = [place('CR', 'San Isidro', 7000), place('CR', 'San Isidro', 34_877), place('AR', 'San Isidro', 45_190)];
    expect(called(all, { CR: 'San Isidro = Pérez Zeledón' })).toEqual([
      'San Isidro',
      'San Isidro, Pérez Zeledón',
      'San Isidro',
    ]);
  });
  it('refuses a name that is not in the data', () => {
    expect(() => chosen([place('MX', 'Mexico City', 12_294_193)], { MX: 'Mexico Town = CDMX' })).toThrow(
      'There is no town called MX Mexico Town.',
    );
  });
  it('knows without a table that some towns are written in several ways', () => {
    const all = [
      place('ES', 'Donostia / San Sebastián', 9006),
      place('US', 'St. Louis', 9005),
      place('CA', 'Sault Ste. Marie', 9004),
      place('FR', 'Saint-Denis', 9003),
      place('AT', 'Sankt Pölten', 9002),
      place('GB', "King's Lynn", 9001),
      place('CA', "St. John's", 9000),
    ];
    expect(called(all, NONE)).toEqual([
      'Donostia / San Sebastián, Donostia, San Sebastián',
      'St. Louis, Saint Louis',
      'Sault Ste. Marie, Sault Sainte Marie',
      'Saint-Denis, St. Denis',
      'Sankt Pölten, St. Pölten',
      "King's Lynn, Kings Lynn",
      "St. John's, St. Johns, Saint John's, Saint Johns",
    ]);
  });
  it('does not write down twice what the search takes for the same', () => {
    expect(called([place('ES', 'Cadiz', 9000)], { ES: 'Cadiz > Cádiz = CÁDIZ' })).toEqual(['Cádiz']);
  });
});

describe('the hint for a name that a country has twice', () => {
  /** What the file says behind "near", for every place of that name. One degree of latitude is 111 km. */
  const hints = (name: string, all: Place[]) =>
    lines(chosen(all, NONE))
      .filter((line) => line.startsWith(`${name}|`))
      .map((line) => line.split('|')[4] ?? '');
  const zaragoza = [
    place('MX', 'Zaragoza', 14_000, { lat: 20 }),
    place('MX', 'Zaragoza', 12_000, { lat: 28 }),
    place('ES', 'Zaragoza', 674_317, { lat: 41 }),
  ];

  it('is the closest town with more than 50,000 people, and never a quarter', () => {
    const around = [
      place('MX', 'Puebla', 1_434_062, { lat: 20.8 }),
      place('MX', 'Teziutlán', 58_699, { lat: 20.4 }),
      place('MX', 'Quarter', 90_000, { lat: 20.1, kind: 'PPLX' }),
      place('MX', 'Village', 6000, { lat: 20.2 }),
      place('MX', 'Piedras Negras', 150_178, { lat: 28.3 }),
      place('US', 'Eagle Pass', 60_000, { lat: 28.1 }),
    ];
    expect(hints('Zaragoza', [...zaragoza, ...around])).toEqual(['', 'Teziutlán', 'Piedras Negras']);
  });
  it('is the closest smaller town when the large one is more than 100 km away', () => {
    const around = [
      place('MX', 'Puebla', 1_434_062, { lat: 21 }),
      place('MX', 'Village', 6000, { lat: 20.2 }),
      place('MX', 'Hamlet', 4000, { lat: 20.1 }),
      place('MX', 'Nowhere', 7000, { lat: 31 }),
    ];
    expect(hints('Zaragoza', [...zaragoza, ...around])).toEqual(['', 'Village', 'Nowhere']);
  });
  it('is not the same for both of them', () => {
    const near = [place('MX', 'San Pedro', 14_000, { lat: 25 }), place('MX', 'San Pedro', 12_000, { lat: 25.4 })];
    const around = [
      place('MX', 'Torreón', 608_836, { lat: 25.2 }),
      place('MX', 'Concordia', 9000, { lat: 24.9 }),
      place('MX', 'Viesca', 8000, { lat: 25.5 }),
    ];
    expect(hints('San Pedro', [...near, ...around])).toEqual(['Concordia', 'Viesca']);
  });
  it('is not needed for the one that everybody means, but for the others', () => {
    const puebla = [place('MX', 'Puebla', 1_434_062, { lat: 19 }), place('MX', 'Puebla', 15_168, { lat: 32 })];
    const around = [place('MX', 'Mexicali', 689_775, { lat: 32.1 }), place('MX', 'Cholula', 87_897, { lat: 19.1 })];
    expect(hints('Puebla', [...puebla, ...around])).toEqual(['', 'Mexicali']);
  });
  it('says for a quarter where it is, and leaves the town of the same name in peace', () => {
    const salamanca = [
      place('ES', 'Salamanca', 155_619, { lat: 40.96 }),
      place('ES', 'Salamanca', 143_244, { lat: 40.4, kind: 'PPLX' }),
    ];
    const around = [place('ES', 'Madrid', 3_255_944, { lat: 40.41 })];
    expect(hints('Salamanca', [...salamanca, ...around])).toEqual(['', 'Madrid']);
  });
  it('is also there when only another spelling is the same', () => {
    const louis = [place('US', 'St. Louis', 315_685, { lat: 38.6 }), place('US', 'Saint Louis', 7482, { lat: 43.4 })];
    const around = [place('US', 'Lansing', 115_056, { lat: 43 })];
    expect(hints('Saint Louis', [...louis, ...around])).toEqual(['Lansing']);
    expect(hints('St. Louis', [...louis, ...around])).toEqual(['']);
  });
});

describe('the file', () => {
  it('names its source, then the countries in every language, then the places', () => {
    const all = [
      place('MX', 'Juárez', 1_321_004, { lat: 31.72024, lng: -106.46084 }),
      place('SA', 'Mecca', 1_323_624, { lat: 21.42664, lng: 39.82563 }),
      place('SA', 'Null', 9000, { lat: -0.001, lng: 0.5 }),
    ];
    const [source, mexico, arabia, ...rest] = lines(chosen(all, { MX: 'Juárez > Ciudad Juárez' }));
    expect(source).toBe('# GeoNames, CC BY 4.0, https://www.geonames.org');
    expect(mexico).toMatch(/^MX\|Mexico\|México/);
    expect(arabia).toMatch(/^SA\|Saudi Arabia\|Arabia Saudita/);
    expect(rest).toEqual(['', 'Mecca|SA|21.43|39.83', 'Ciudad Juárez|MX|31.72|-106.46||Juárez', 'Null|SA|0|0.5']);
  });
});
