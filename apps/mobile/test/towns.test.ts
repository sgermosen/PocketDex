import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { LANGUAGES } from '@game/i18n';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fold, readTowns } from '../src/services/towns/search.ts';

const { readBytes } = vi.hoisted(() => ({ readBytes: vi.fn() }));
vi.mock('../src/stage/files/bytes', () => ({ readBytes }));

const bytes = readFileSync(new URL('../assets/towns.data', import.meta.url));
const text = bytes.toString('utf8');
const towns = readTowns(text);
const first = (typed: string, locale: string) => towns.search(typed, locale)[0];

describe('the list of towns', () => {
  it.each([
    ['madrid', 'es-ES', 'Madrid', 'España', 40.42, -3.7],
    ['Oaxaca', 'es-MX', 'Oaxaca', 'México', 17.07, -96.72],
    ['ciudad juarez', 'es-MX', 'Ciudad Juárez', 'México', 31.72, -106.46],
    ['ciudad de mexico', 'es-MX', 'Ciudad de México', 'México', 19.43, -99.13],
    ['lanus', 'es-AR', 'Lanús', 'Argentina', -34.7, -58.4],
    ['tarapoto', 'es-PE', 'Tarapoto', 'Perú', -6.5, -76.37],
    ['limerick', 'en-IE', 'Limerick', 'Ireland', 52.66, -8.62],
    ['dingle', 'en-IE', 'Dingle', 'Ireland', 52.14, -10.27],
    ['ealing', 'en-GB', 'Ealing', 'United Kingdom', 51.51, -0.3],
    ['munchen', 'en-GB', 'München', 'Germany', 48.14, 11.58],
    ['lodz', 'en-US', 'Łódź', 'Poland', 51.77, 19.47],
  ])('finds %s for %s', (typed, locale, name, country, lat, lng) => {
    expect(first(typed, locale)).toEqual({ name, country, center: { lat, lng } });
  });

  it('means the San Sebastián in Gipuzkoa, unless the family lives where there is another one', () => {
    for (const locale of ['es-ES', 'es', 'en-GB'])
      expect(first('san sebastian', locale)).toMatchObject({
        name: 'Donostia / San Sebastián',
        center: { lat: 43.31 },
      });
    expect(first('san sebastian', 'es-PR')).toMatchObject({ name: 'San Sebastián', country: 'Puerto Rico' });
  });

  it('says near what, when a country has a name twice', () => {
    const inMexico = towns.search('zaragoza', 'es-MX').filter(({ country }) => country === 'México');
    expect(inMexico.map(({ near }) => near)).toEqual(['Teziutlán', 'Piedras Negras', 'Minatitlán']);
    expect(first('zaragoza', 'es-ES')).toEqual({
      name: 'Zaragoza',
      country: 'España',
      center: { lat: 41.66, lng: -0.88 },
    });
  });

  it('shows the name that was typed, but the usual one while it still fits', () => {
    const shown = (typed: string) => first(typed, 'es')?.name;
    expect(shown('nueva yo')).toBe('Nueva York');
    expect(shown('new yo')).toBe('New York City');
    expect(shown('londres')).toBe('Londres');
    expect(shown('munich')).toBe('Munich');
    expect(shown('cdmx')).toBe('CDMX');
    expect(shown('kings lynn')).toBe("King's Lynn");
    expect(shown('mexico')).toBe('Ciudad de México');
  });

  it('knows what people write shorter than they say it', () => {
    const shown = (typed: string) => first(typed, 'es')?.name;
    expect(shown('cd juarez')).toBe('Ciudad Juárez');
    expect(shown('Sta. Marta')).toBe('Santa Marta');
    expect(shown('pto vallarta')).toBe('Puerto Vallarta');
    expect(shown('Ft. Worth')).toBe('Fort Worth');
    expect(shown('st louis')).toBe('St. Louis');
    // Nothing comes behind it yet, so it can still be the start of a name.
    expect(shown('cd ')).toBe('CDMX');
  });
});

describe('the order of what is found', () => {
  const list = readTowns(
    [
      '# where it comes from',
      'CL|Chile|Chile',
      'DO|Dominican Republic|República Dominicana',
      'MX|Mexico|México',
      '',
      'Santiago|CL|-33.46|-70.65',
      'Santiago de los Caballeros|DO|19.45|-70.7||Santiago',
      'Villa Santiago|CL|1|1',
      'Santiagoito|MX|2|2',
      'Santiago|MX|25.43|-100.15|Monterrey',
      'Isantiago|MX|3|3',
    ].join('\n'),
  );
  const found = (typed: string, locale: string, max?: number) =>
    list.search(typed, locale, max).map(({ name, country }) => `${name}, ${country}`);

  it('is the whole name, then the start of a name, then a later word, and the largest first in each of them', () => {
    expect(found('santiago', 'en')).toEqual([
      'Santiago, Chile',
      'Santiago de los Caballeros, Dominican Republic',
      'Santiago, Mexico',
      'Santiagoito, Mexico',
      'Villa Santiago, Chile',
    ]);
  });
  it('begins with whole names in the country of the reader', () => {
    expect(found('santiago', 'es-MX').slice(0, 2)).toEqual(['Santiago, México', 'Santiago, Chile']);
    expect(found('santiago', 'es_DO')[0]).toBe('Santiago de los Caballeros, República Dominicana');
  });
  it('ends after as many as the screen wants', () => {
    expect(found('santiago', 'es', 3)).toHaveLength(3);
    expect(towns.search('san', 'es')).toHaveLength(8);
  });
  it('keeps the hint and leaves it out where there is none', () => {
    expect(list.search('santiago', 'es-MX', 2)).toEqual([
      { name: 'Santiago', country: 'México', near: 'Monterrey', center: { lat: 25.43, lng: -100.15 } },
      { name: 'Santiago', country: 'Chile', center: { lat: -33.46, lng: -70.65 } },
    ]);
  });
  it('speaks English with a reader whose language we do not have', () => {
    expect(found('santiago', 'fr-FR')[0]).toBe('Santiago, Chile');
    expect(found('villa', 'fr-FR')).toEqual(['Villa Santiago, Chile']);
    expect(first('madrid', 'de-DE')?.country).toBe('Spain');
  });
  it('finds nothing with less than two letters, and nothing for signs', () => {
    for (const typed of ['', ' ', 'x', 'ñ', ' s ', '...', '|', '\n', '\t', ', Santiago'])
      expect(list.search(typed, 'es-MX'), JSON.stringify(typed)).toEqual([]);
  });
  it('does not mind a country behind a comma or in a second line', () => {
    expect(found('Santiago, Chile', 'en')).toEqual(found('santiago', 'en'));
    expect(found('Santiago\nChile\n', 'en')).toEqual(found('santiago', 'en'));
  });
});

describe('fold', () => {
  it('takes away capital letters, marks and signs', () => {
    expect(fold('  L’Hospitalet de Llobregat ')).toBe('l hospitalet de llobregat');
    expect(fold('SAINT-DENIS / (93)')).toBe('saint denis 93');
    expect(fold('Łódź, Århus, Tromsø, Gießen, Đakovo, Œuilly, Ílhavo, Diyarbakır, Mellieħa, Viðareiði, Þingeyri')).toBe(
      'lodz arhus tromso giessen dakovo oeuilly ilhavo diyarbakir mellieha vidareidi thingeyri',
    );
  });
  it('folds a whole list in one go, line by line', () => {
    const names = ['Łódź', '’Unābah', 'Zürich (Kreis 7)', '', 'Ñuñoa'];
    expect(fold(names.join('\n')).split('\n')).toEqual(names.map(fold));
  });
});

describe('the file', () => {
  const [head = '', body = ''] = text.trimEnd().split('\n\n');
  const [source, ...countries] = head.split('\n');
  const rows = body.split('\n').map((row) => row.split('|'));

  it('says whose work it is', () => {
    expect(source).toBe('# GeoNames, CC BY 4.0, https://www.geonames.org');
  });
  it('has a name in every language for every country that it uses', () => {
    const named = countries.map((line) => line.split('|'));
    for (const [code, ...names] of named) {
      expect(names, `A new language? "npm run towns" adds its name for ${code}`).toHaveLength(LANGUAGES.length);
      for (const name of names) expect(name.length, code).toBeGreaterThan(2);
    }
    expect(new Set(rows.map(([, country]) => country))).toEqual(new Set(named.map(([code]) => code)));
  });
  it('has more than 50,000 places, each with a name and a position that says no more than a kilometre', () => {
    expect(rows.length).toBeGreaterThan(50_000);
    const wrong = rows.filter(
      ([name, country, lat = '', lng = '', ...more]) =>
        !name ||
        !/^[A-Z]{2}$/.test(country ?? '') ||
        ![lat, lng].every((degrees) => /^-?\d{1,3}(\.\d{1,2})?$/.test(degrees)) ||
        Math.abs(Number(lat)) > 90 ||
        Math.abs(Number(lng)) > 180 ||
        more.length > 2,
    );
    expect(wrong).toEqual([]);
  });
  it('shows only names that somebody can read who reads our languages', () => {
    const notLatin = /(?!\p{Script=Latin}|\p{Lm})\p{L}/u;
    expect(rows.filter(([name = '']) => notLatin.test(name))).toEqual([]);
  });
  it('stays small enough to be carried along', () => {
    expect(bytes.length).toBeLessThan(1_700_000);
  });
  it('is searched before the next letter is typed', () => {
    for (const typed of ['sa', 'madrid', 'ciudad juarez', 'san jose', 'no such town']) {
      const times = Array.from({ length: 5 }, () => {
        const start = performance.now();
        towns.search(typed, 'es-MX');
        return performance.now() - start;
      });
      // The fastest of them, because the others tell how busy this machine is.
      expect(Math.min(...times), typed).toBeLessThan(20);
    }
  });
});

describe('loadTowns', () => {
  const load = async () => (await import('../src/services/towns/index.ts')).loadTowns();
  beforeAll(() => {
    // Like Metro: `require` of a file that belongs to the app gives back its number.
    createRequire(import.meta.url).extensions['.data'] = (module) => {
      module.exports = 76;
    };
  });
  beforeEach(() => {
    vi.resetModules();
    readBytes.mockReset();
  });

  it('reads the list out of the app, and only once', async () => {
    readBytes.mockResolvedValue(new Uint8Array(bytes));
    const [one, other] = await Promise.all([load(), load()]);
    expect(await load()).toBe(one);
    expect(other).toBe(one);
    expect(readBytes.mock.calls).toEqual([[76]]);
    expect(one.search('łódź', 'es')[0]?.name).toBe('Łódź');
  });
  it('tries again after it has failed', async () => {
    readBytes.mockRejectedValueOnce(new Error('The file is not on this phone'));
    await expect(load()).rejects.toThrow('not on this phone');
    readBytes.mockResolvedValue(new Uint8Array(bytes));
    expect((await load()).search('madrid', 'en')[0]?.country).toBe('Spain');
  });
});
