import type { Locale } from '@game/i18n';
import { createTranslator, LANGUAGES } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { LegalId } from '../../src/contracts/legal.ts';
import { dayText, mishapsOf } from '../../src/features/settings/mishaps.ts';
import {
  aroundPictures,
  breakable,
  picturesOf,
  rowsOf,
  SCENE_COUNT,
  sceneOf,
  titleIn,
  unbroken,
  withName,
} from '../../src/features/settings/settings.ts';
import { LEGAL } from '../../src/generated/legal.ts';
import type { Stumble } from '../../src/nav/stumbles.ts';
import { DEFAULT_SETTINGS } from '../../src/state/device.ts';
import { boxesIn, leadsTo, plain } from '../../src/ui/text/legal.ts';

const EVERYBODY = { ar: true, reducedMotion: false, isKid: false };
const ids = (rows: ReadonlyArray<{ id: string }>): string[] => rows.map((row) => row.id);

describe('the rows of the settings', () => {
  it('has a line for every switch that this phone keeps', () => {
    const { sound, comfort } = rowsOf(EVERYBODY);
    const switches = Object.entries(DEFAULT_SETTINGS).flatMap(([id, value]) =>
      typeof value === 'boolean' ? [id] : [],
    );
    expect(ids([...sound, ...comfort]).sort()).toEqual(switches.sort());
  });

  it('speaks of the real room only on a phone that can show it', () => {
    expect(ids(rowsOf({ ...EVERYBODY, ar: false }).comfort)).toEqual([
      'calmMotion',
      'bigButtons',
      'leftHanded',
      'batterySaver',
    ]);
  });

  it('says that the phone itself asks for calm pictures, and for nothing else', () => {
    const asked = (reducedMotion: boolean): string[] => {
      const { sound, comfort } = rowsOf({ ...EVERYBODY, reducedMotion });
      return ids([...sound, ...comfort].filter((row) => row.phoneAsks));
    };
    expect(asked(true)).toEqual(['calmMotion']);
    expect(asked(false)).toEqual([]);
  });

  it('never gives two lines below each other the same colour', () => {
    const { sound, comfort } = rowsOf(EVERYBODY);
    for (const rows of [sound, comfort])
      expect(rows.filter((row, i) => row.colour === rows[i - 1]?.colour)).toEqual([]);
  });

  it('leads to no text about money, and to none that somebody has to agree to', () => {
    const { read } = rowsOf(EVERYBODY);
    expect(ids(read)).toEqual([
      'privacy-for-children',
      'community-rules',
      'before-the-first-walk',
      'privacy-notice',
      'terms-of-use',
    ]);
  });

  it('tells a child on its own page who can see its walks', () => {
    expect(rowsOf({ ...EVERYBODY, isKid: true }).read.map((row) => row.words)).toEqual([
      'seen',
      'community-rules',
      'before-the-first-walk',
      'privacy-notice',
      'terms-of-use',
    ]);
    expect(rowsOf(EVERYBODY).read.some((row) => row.words === 'seen')).toBe(false);
  });
});

describe('the last mishaps', () => {
  const HOUR = 3_600_000;
  const noon = Date.UTC(2026, 11, 30, 12);
  const stumble = (code: string, at: number): Stumble => ({ code, where: 'globe', what: '…', version: '1.0.0', at });

  it('come newest first, and the same one only once', () => {
    const known = [stumble('KFD7X', noon), stumble('BCD23', noon - 30 * HOUR), stumble('KFD7X', noon - 90 * HOUR)];
    expect(mishapsOf(known, 0)).toEqual([
      { code: 'KFD7X', day: '2026-12-30' },
      { code: 'BCD23', day: '2026-12-29' },
    ]);
    expect(mishapsOf([], 0)).toEqual([]);
  });

  it('belong to the day of the phone, not to the day in London', () => {
    const lateEvening = Date.UTC(2026, 11, 31, 3);
    expect(mishapsOf([stumble('KFD7X', lateEvening)], -300)).toEqual([{ code: 'KFD7X', day: '2026-12-30' }]);
  });

  it('are said with the day as people say it', () => {
    const clock = { now: noon, tz: 0 };
    const [en, es] = [createTranslator('en'), createTranslator('es')];
    expect(dayText(en, '2026-12-30', clock)).toBe('Today');
    expect(dayText(es, '2026-12-29', clock)).toBe('Ayer');
    expect(dayText(en, '2026-12-27', clock)).toBe('December 27');
  });
});

describe.each(LANGUAGES.map((one) => one.id))('the texts of docs/legal in %s', (language: Locale) => {
  const texts = LEGAL[language];
  const t = createTranslator(language);
  const wordsOf = (id: LegalId): string => JSON.stringify(texts[id].blocks);

  it('all bring a title, and no two of them the same', () => {
    const titles = Object.values(texts).map(({ blocks }) => titleIn(blocks, { nickname: 'Farol' }));
    expect(titles).toHaveLength(7);
    expect(new Set(titles).size).toBe(7);
    for (const title of titles) expect(title).toMatch(/^[^{}[\]]{8,45}$/);
  });

  it('never tear "grown-ups" apart on a ribbon', () => {
    for (const { blocks } of Object.values(texts)) {
      const title = titleIn(blocks);
      expect(unbroken(title)).not.toMatch(/-/);
      expect(unbroken(title)).toHaveLength(title.length);
    }
  });

  it('put the name into the title of the consent, which only shows its boxes', () => {
    expect(titleIn(texts['parental-consent'].blocks, { nickname: t('settings.legal.child') })).toBe(
      language === 'en' ? "May we keep your child's game safe?" : '¿Guardamos bien la partida de tu hijo o hija?',
    );
    expect(boxesIn(texts['parental-consent'].blocks)).toBeGreaterThan(0);
  });

  it('say in the settings what they say themselves', () => {
    for (const id of ['privacy-for-children', 'community-rules', 'before-the-first-walk'] as const)
      expect(wordsOf(id)).toContain(t(`settings.know.${id}`).replace(/\.$/, ''));
  });

  it('tell a child in the settings who can see its walks, in the very words of the notice', () => {
    const { blocks } = texts['privacy-for-children'];
    expect(picturesOf(blocks).map((told) => told.sentence)).toContain(t('settings.know.seen'));
  });

  it('have eight pictures, each with a scene, and a sentence that a voice can say', () => {
    const told = picturesOf(texts['privacy-for-children'].blocks);
    expect(told).toHaveLength(8);
    expect(SCENE_COUNT).toBe(8);
    for (const { label, sentence } of told) {
      expect(label.length).toBeGreaterThan(10);
      expect(sentence).toMatch(/^\p{Lu}[^"“”«»]+[^.]\.$/u);
    }
    expect(told[0]!.sentence).toBe(
      language === 'en'
        ? 'Here you have a play name, and we do not know your real one.'
        : 'Aquí tienes un nombre de juego, y no sabemos cómo te llamas de verdad.',
    );
  });

  it('give the badge in the first picture the name of whoever plays', () => {
    const [first] = picturesOf(texts['privacy-for-children'].blocks);
    expect(withName(first!.label, 'Curious Kite')).toMatch(/[“"«]Curious Kite[”"»]$/);
  });

  it('keep every word around the pictures, and lead to the notice once', () => {
    const { blocks } = texts['privacy-for-children'];
    const { hello, below } = aroundPictures(blocks);
    expect(hello.map((block) => (block.kind === 'text' ? plain(block.words) : ''))).toEqual([
      expect.stringMatching(language === 'en' ? /^Eight pictures/ : /^Ocho dibujos/),
    ]);
    expect(below.flatMap(leadsTo).filter((word) => word.document)).toHaveLength(1);
    const last = below.at(-1);
    expect(last?.kind === 'text' ? plain(last.words) : '').toMatch(/2026-12-24 · .*\]$/);
  });
});

it('lets a long name break where it was put together, and nowhere else', () => {
  const name = createTranslator('es')('settings.credits.map');
  expect(breakable(name).split('\u200B')).toEqual(['© Colaboradores de Open', 'Street', 'Map']);
});

it('has a plain picture for a row that is added later', () => {
  expect(sceneOf(3)).toMatchObject({ main: 'tab-album' });
  expect(sceneOf(99)).toEqual({ main: 'safety', beside: [] });
});
