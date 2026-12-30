import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanTag, createFormats, createTranslator, languageOf, pickLocale } from '../src/index.ts';
import { pluralRule } from '../src/plural.ts';

/** Intl puts different invisible spaces between number and unit; readers do not care which one. */
const plain = (text: string): string => text.replace(/[\u00a0\u202f]/g, ' ');

afterEach(() => vi.unstubAllGlobals());

describe('texts', () => {
  const en = createTranslator('en');
  const es = createTranslator('es');

  it('finds a text in both languages', () => {
    expect(en('common.button.notNow')).toBe('Not now');
    expect(es('common.button.notNow')).toBe('Ahora no');
  });

  it('fills in parameters and writes numbers the way the language does', () => {
    expect(en('common.word.level', { level: 3 })).toBe('Level 3');
    expect(en('common.count.buttons', { count: 12345 })).toBe('12,345 buttons');
    expect(es('common.count.buttons', { count: 12345 })).toBe('12.345 botones');
    expect(en('common.timesItem', { count: 2, item: 'Warm Milk' })).toBe('2 x Warm Milk');
  });

  it('picks the plural form', () => {
    expect(en('common.count.brumigos', { count: 1 })).toBe('1 Brumigo');
    expect(en('common.count.brumigos', { count: 0 })).toBe('0 Brumigos');
    expect(es('common.count.pages', { count: 1 })).toBe('1 página nueva');
    expect(es('common.count.pages', { count: 2 })).toBe('2 páginas nuevas');
    expect(es('common.count.metres', { count: 1_000_000 })).toBe('1.000.000 metros');
  });

  it('accepts keys that are put together from data', () => {
    for (const element of ['cozy', 'splash', 'play'] as const)
      expect(en(`common.element.${element}`)).not.toContain('.');
    expect(en.has('common.element.cozy')).toBe(true);
    expect(en.has('common.element.lava')).toBe(false);
  });

  it('never breaks on a wrong key or a missing parameter', () => {
    // @ts-expect-error the compiler already refuses this key
    expect(en('common.nothing.here')).toBe('common.nothing.here');
    // @ts-expect-error the compiler already asks for { level }
    expect(en('common.word.level')).toBe('Level {level}');
    // @ts-expect-error a plain text has no parameters
    expect(en('common.button.ok', { count: 1 })).toBe('OK');
    // @ts-expect-error the count of a plural is a number
    expect(en('common.count.days', { count: 'two' })).toBe('two days');
  });

  it('does not read inherited properties as parameters', () => {
    expect(en('common.word.level', JSON.parse('{}'))).toBe('Level {level}');
    expect(en('common.word.level', Object.create({ level: 9 }))).toBe('Level {level}');
  });
});

describe('languages', () => {
  it('understands every form of a device tag', () => {
    expect(cleanTag('es_mx')).toBe('es-MX');
    expect(cleanTag('es-419')).toBe('es');
    expect(cleanTag('zh-Hant-TW')).toBe('zh-TW');
    expect(languageOf('es-AR')).toBe('es');
    expect(languageOf('fr-FR')).toBe('en');
  });

  it('takes the first language of the device that we speak', () => {
    expect(pickLocale(['ca-ES', 'es-ES', 'en-GB'])).toBe('es-ES');
    expect(pickLocale(['ja-JP'])).toBe('en');
    expect(pickLocale([])).toBe('en');
  });

  it('reads English with English numbers when it does not know the language', () => {
    const t = createTranslator('de-DE');
    expect(t.language).toBe('en');
    expect(t('common.count.buttons', { count: 1234 })).toBe('1,234 buttons');
    expect(createTranslator('')('common.button.ok')).toBe('OK');
  });

  it('prepares every language once', () => expect(createTranslator('es_MX')).toBe(createTranslator('es-MX')));
});

describe.each([
  ['with Intl', false],
  ['without Intl, like older Hermes builds', true],
])('numbers and units %s', (_, bare) => {
  const formats = (tag: string) => {
    if (bare) vi.stubGlobal('Intl', undefined);
    return createFormats(tag);
  };

  it('numbers', () => {
    const [en, es, mx] = [formats('en'), formats('es'), formats('es-MX')];
    expect([en.number(1234.56), es.number(1234.56), es.number(12345.6), mx.number(12345.6)]).toEqual([
      '1,234.6',
      '1234,6',
      '12.345,6',
      '12,345.6',
    ]);
    expect([en.number(5), en.number(-2.5), en.number(0.04), en.number(Number.NaN), en.number(1000)]).toEqual([
      '5',
      '-2.5',
      '0',
      '0',
      '1,000',
    ]);
    expect(plain(en.percent(0.85))).toBe('85%');
    expect(plain(es.percent(0.85))).toBe('85 %');
  });

  it('distances and times', () => {
    const [en, es] = [formats('en'), formats('es')];
    expect([0, 45, 152, 996, 1200, 12_340, 123_400].map((m) => plain(en.distance(m)))).toEqual([
      '0 m',
      '45 m',
      '150 m',
      '1 km',
      '1.2 km',
      '12.3 km',
      '123 km',
    ]);
    expect(plain(es.distance(1200))).toBe('1,2 km');
    expect(plain(en.distance(-5))).toBe('0 m');
    expect(plain(en.distance(Number.NaN))).toBe('0 m');
    expect([0, 25, 60, 70].map((m) => plain(en.minutes(m)))).toEqual(['0 min', '25 min', '1 h', '1 h 10 min']);
    expect(plain(en.duration(61_000))).toBe('2 min');
    expect([plain(en.time(1200)), plain(es.time(1200)), plain(es.time(425)), plain(en.time(0))]).toEqual([
      '8:00 PM',
      '20:00',
      '7:05',
      '12:00 AM',
    ]);
  });

  it('prices always name a real currency', () => {
    const [en, es] = [formats('en'), formats('es')];
    expect(plain(en.price(499, 'EUR'))).toBe('€4.99');
    expect(plain(es.price(499, 'EUR'))).toBe('4,99 €');
    expect(plain(en.price(999, 'SEK'))).toMatch(/SEK/);
  });

  it('dates', () => {
    const [en, es] = [formats('en'), formats('es')];
    expect(es.date('2026-12-24', 'full')).toBe('24 de diciembre de 2026');
    expect(es.date('12-15')).toBe('15 de diciembre');
    expect(es.date('2026-12-24', 'short')).toBe('24 dic');
    expect(en.date('2026-12-24', 'full')).toMatch(/24.*2026/);
    expect(en.date('02-29')).toMatch(/29/);
    expect(en.date(new Date(2026, 6, 4, 12).getTime(), 'long')).toMatch(/July/);
    expect(en.date('someday')).toBe('someday');
  });

  it('weekdays', () => {
    const [en, es, mx] = [formats('en'), formats('es'), formats('es-MX')];
    expect([en.weekday('2026-12-27'), es.weekday('2026-12-27'), mx.weekday('2026-12-27')]).toEqual([
      'Sunday',
      'domingo',
      'domingo',
    ]);
    const days = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];
    expect(days.map((day) => en.weekday(day, 'short'))).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    for (const f of [es, mx])
      expect(days.map((day) => f.weekday(day, 'short'))).toEqual(['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']);
    // a yearly day has no weekday, and nothing breaks on a wrong one
    expect([en.weekday('12-24'), en.weekday('someday')]).toEqual(['12-24', 'someday']);
  });

  it('lists', () => {
    const [en, es] = [formats('en'), formats('es')];
    expect(en.list([])).toBe('');
    expect(en.list(['toast'])).toBe('toast');
    expect(en.list(['toast', 'milk', 'jam'])).toBe('toast, milk and jam');
    expect(es.list(['Ana', 'Inés'])).toBe('Ana e Inés');
    expect(es.list(['pan', 'hielo'])).toBe('pan y hielo');
  });

  it('plurals', () => {
    if (bare) vi.stubGlobal('Intl', { NumberFormat: Intl.NumberFormat });
    const [en, es] = [pluralRule('en'), pluralRule('es')];
    expect([0, 1, 2, 1.5].map(en)).toEqual(['other', 'one', 'other', 'other']);
    expect([0, 1, 2, 1_000_000].map(es)).toEqual(['other', 'one', 'other', 'other']);
  });
});
