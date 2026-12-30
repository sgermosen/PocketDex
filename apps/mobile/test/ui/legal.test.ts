import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import type { LegalBlock, LegalId, LegalWords } from '../../src/contracts/legal.ts';
import { LEGAL } from '../../src/generated/legal.ts';
import { isIconName } from '../../src/ui/icons/names.ts';
import type { LegalTable } from '../../src/ui/text/legal.ts';
import {
  boxesIn,
  filled,
  hasTitles,
  leadsTo,
  plain,
  roomOn,
  shapeOf,
  sharesOf,
  signpost,
  spoken,
} from '../../src/ui/text/legal.ts';

const words = (...texts: string[]): LegalWords => texts.map((text) => ({ text }));
const table = (head: string[], ...rows: string[][]): LegalTable => ({
  kind: 'table',
  head: head.map((text) => words(text)),
  rows: rows.map((row) => row.map((text) => words(text))),
});
/** Every line of a block, as the screen draws it. */
const linesOf = (block: LegalBlock): readonly LegalWords[] =>
  block.kind === 'list' ? block.items : block.kind === 'table' ? block.rows.flat() : [block.words];

const ALL = (['en', 'es'] as const).flatMap((language) =>
  (Object.keys(LEGAL[language]) as LegalId[]).map((id) => ({ language, id, blocks: LEGAL[language][id].blocks })),
);

describe('all legal texts', () => {
  it('are the same seven in both languages', () => {
    expect(Object.keys(LEGAL.en)).toHaveLength(7);
    expect(Object.keys(LEGAL.es)).toEqual(Object.keys(LEGAL.en));
  });

  describe.each(ALL)('$id in $language', ({ blocks }) => {
    it('has no line without a word', () => {
      expect(blocks.length).toBeGreaterThan(0);
      for (const block of blocks) {
        const lines = linesOf(block);
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) expect(plain(line).trim()).not.toBe('');
        if (block.kind !== 'table') continue;
        for (const row of block.rows) {
          expect(row).toHaveLength(block.rows[0]!.length);
          if (block.head.length > 0) expect(row).toHaveLength(block.head.length);
          expect(spoken(block, row)).not.toMatch(/^[:.]|\.\.|: *(?:\.|$)/);
        }
      }
    });

    it('has a button for everything that is underlined', () => {
      for (const block of blocks) {
        const lines = block.kind === 'table' ? [...block.head, ...block.rows.flat()] : linesOf(block);
        const goals = new Set(lines.flat().flatMap((word) => word.document ?? word.link ?? []));
        const buttons = leadsTo(block);
        expect(new Set(buttons.map((word) => word.document ?? word.link))).toEqual(goals);
        expect(new Set(buttons.map((word) => signpost(word).title)).size).toBe(goals.size);
        for (const word of buttons) {
          const { icon, title } = signpost(word);
          expect(isIconName(icon)).toBe(true);
          expect(title.trim()).not.toBe('');
          if (word.document) expect(LEGAL.en[word.document]).toBeDefined();
          else expect(word.link).toMatch(/^(?:https:\/\/|mailto:)\S+$/);
        }
      }
    });

    it('keeps two columns side by side on the smallest phone, with enough room for every word', () => {
      for (const block of blocks)
        if (block.kind === 'table' && block.rows[0]!.length === 2) {
          expect(shapeOf(block, 320)).toBe('columns');
          const shares = sharesOf(block, roomOn(320));
          expect(shares.reduce((all, one) => all + one)).toBeCloseTo(1);
          for (const [i, share] of shares.entries()) {
            const longest = Math.max(
              ...[block.head[i] ?? [], ...block.rows.map((row) => row[i]!)]
                .flatMap((cell) => plain(cell).split(/\s+/))
                // an address may break
                .map((word) => (/[@/]|\w\.\w/.test(word) ? 0 : word.length)),
            );
            // 8 points for a letter. Of the 288 the paper takes 45: its edges, a line, and the air in both cells
            expect(share * (288 - 45)).toBeGreaterThanOrEqual(longest * 8);
          }
        }
    });
  });
});

describe('the name of a document', () => {
  it.each(['en', 'es'] as const)('is the same on every button that leads to it, in %s', (language) => {
    const t = createTranslator(language);
    const titleOf = (id: LegalId): string => plain(linesOf(LEGAL[language][id].blocks[0]!)[0]!).toLowerCase();
    for (const key of ['account.manage.terms', 'account.terms.terms', 'familyStore.terms'] as const)
      expect(t(key).toLowerCase(), key).toBe(titleOf('terms-of-use'));
    for (const key of ['account.manage.privacy', 'account.terms.privacy'] as const)
      expect(titleOf('privacy-notice'), key).toContain(t(key).toLowerCase());
  });
});

describe('what a grown-up can see in the report', () => {
  it.each([
    { language: 'en', everybody: 'Your grown-ups can', one: 'Your grown-up can' },
    { language: 'es', everybody: 'Tus adultos pueden', one: 'Tu adulto puede' },
  ] as const)('is told a child three times with the same words, in $language', ({ language, everybody, one }) => {
    const t = createTranslator(language);
    const pictures = LEGAL[language]['privacy-for-children'].blocks.find((block) => block.kind === 'table')!;
    const said = pictures.rows.map((row) => plain(row[1]!).replace(/^["«]|[.»"]+$/g, ''));
    const inTheSettings = t('settings.know.seen');
    expect(said[4]).toBe(inTheSettings.slice(0, -1));
    // the table of the family adds that nobody sees where
    expect(t('family.seen').replace(everybody, one).startsWith(`${inTheSettings} `)).toBe(true);
  });
});

describe('filled', () => {
  const blocks: readonly LegalBlock[] = [
    { kind: 'heading', level: 2, words: [{ text: 'May we keep {nickname}’s game safe?', bold: true }] },
    { kind: 'text', words: words('Nothing to fill in.') },
    { kind: 'list', style: 'boxes', items: [words('I look after {nickname}.'), words('I agree.')] },
    table(['We store'], ['the game of {nickname}'], ['the day: {date}']),
  ];

  it('puts the name wherever it is asked for, and keeps how the word looks', () => {
    const [title, , boxes, rows] = filled(blocks, { nickname: 'Brave Lantern' });
    expect(title).toEqual({
      kind: 'heading',
      level: 2,
      words: [{ text: 'May we keep Brave Lantern’s game safe?', bold: true }],
    });
    expect(linesOf(boxes!).map(plain)).toEqual(['I look after Brave Lantern.', 'I agree.']);
    expect(linesOf(rows!).map(plain)[0]).toBe('the game of Brave Lantern');
  });

  it('leaves a gap open that nobody can fill, so that it is noticed', () => {
    expect(linesOf(filled(blocks, { nickname: 'Brave Lantern' })[3]!).map(plain)[1]).toBe('the day: {date}');
    expect(plain((filled(blocks, {})[0] as { words: LegalWords }).words)).toContain('{nickname}');
  });

  it('gives back the same block when nothing in it has changed', () => {
    const next = filled(blocks, { nickname: 'Brave Lantern' });
    expect(next[1]).toBe(blocks[1]);
    expect(next[0]).not.toBe(blocks[0]);
    expect(filled(blocks, {})).toBe(blocks);
  });

  it.each(['en', 'es'] as const)('knows how many boxes have to be ticked in %s', (language) => {
    expect(boxesIn(LEGAL[language]['parental-consent'].blocks)).toBe(2);
    expect(boxesIn(LEGAL[language]['privacy-notice'].blocks)).toBe(0);
  });

  it.each(['en', 'es'] as const)('fills the consent in %s completely', (language) => {
    const text = filled(LEGAL[language]['parental-consent'].blocks, { nickname: 'Otto' });
    const all = text.flatMap(linesOf).map(plain).join('\n');
    expect(all).toContain('Otto');
    expect(all).not.toMatch(/[{}]/);
  });
});

describe('where a word leads', () => {
  it('names each goal once', () => {
    const goals = leadsTo({
      kind: 'list',
      style: 'points',
      items: [
        [
          { text: 'our rules', document: 'community-rules' },
          { text: ' and ' },
          { text: 'ICO', link: 'https://ico.org.uk/' },
        ],
        [{ text: 'the rules again', document: 'community-rules' }],
      ],
    });
    expect(goals.map((word) => word.text)).toEqual(['our rules', 'ICO']);
  });

  it('says it on a button', () => {
    expect(signpost({ text: 'community rules', document: 'community-rules' })).toEqual({
      icon: 'sign-next',
      title: 'Community rules',
    });
    expect(signpost({ text: 'write to us', link: 'mailto:support@example.com?subject=Hello' })).toEqual({
      icon: 'sign-mail',
      title: 'support@example.com',
    });
    // "list" alone would tell nobody where it leads
    expect(signpost({ text: 'list', link: 'https://www.edpb.europa.eu/about-edpb/our-members_en' })).toEqual({
      icon: 'sign-link',
      title: 'List',
      text: 'edpb.europa.eu',
    });
    expect(signpost({ text: 'reportaproblem.apple.com', link: 'https://reportaproblem.apple.com' })).toEqual({
      icon: 'sign-link',
      title: 'reportaproblem.apple.com',
    });
    const page = 'https://example.com/delete-account';
    expect(signpost({ text: page, link: page })).toEqual({ icon: 'sign-link', title: 'example.com/delete-account' });
  });
});

describe('tables', () => {
  const two = table(['We store', 'We never store'], ['a name', 'the real name.']);
  const four = table(['What', 'Why', 'Law', 'Deleted'], ['your address', 'to write to you', 'contract', 'with it']);

  it('keeps two columns side by side everywhere, and more of them only where there is room', () => {
    for (const width of [200, 320, 599, 820]) expect(shapeOf(two, width)).toBe('columns');
    expect([320, 599, 600, 820].map((width) => shapeOf(four, width))).toEqual(['cards', 'cards', 'columns', 'columns']);
  });

  it('makes cards on a tablet too when a column would hold only a word or two in each line', () => {
    const sentence = 'a dog '.repeat(27);
    expect(shapeOf(table([], [sentence, sentence, sentence, sentence]), 820)).toBe('cards');
    // one long column gets the room of the others
    expect(shapeOf(table([], ['who', 'why', 'law', sentence]), 820)).toBe('columns');
    for (const language of ['en', 'es'] as const) {
      const shapes = (id: LegalId) =>
        LEGAL[language][id].blocks.flatMap((block) =>
          block.kind === 'table' && block.rows[0]!.length > 2 ? [shapeOf(block, 820)] : [],
        );
      // what we store, then who else receives something
      expect(shapes('privacy-notice')).toEqual(['cards', 'columns']);
      expect(shapes('refunds')).toEqual(['columns']);
    }
  });

  it('puts a pair below each other before letters get so large that a word breaks', () => {
    for (const language of ['en', 'es'] as const) {
      const pair = LEGAL[language]['parental-consent'].blocks.find((block) => block.kind === 'table')!;
      expect([1, 1.7, 2].map((letters) => shapeOf(pair, 320, letters))).toEqual(['columns', 'cards', 'cards']);
      expect(shapeOf(pair, 820, 1.7)).toBe('columns');
      // "the real name" alone would say the opposite of "We never store: the real name"
      expect(hasTitles(pair)).toBe(false);
    }
    expect(hasTitles(four)).toBe(true);
    expect(hasTitles(table([], ['1. Eyes up', 'The street comes first.']))).toBe(true);
  });

  it('knows that some letters need more room than others', () => {
    const [mum, lily] = sharesOf(table([], ['mmmmmmmm', 'lilililili']), 100);
    expect(mum).toBeGreaterThan(lily! * 1.7);
  });

  it('keeps an address in one piece where there is room for it', () => {
    const contact = table(['What', 'Where'], ['Everything else', 'support@example.com']);
    const forAddress = (width: number): number => sharesOf(contact, roomOn(width))[1]! * (roomOn(width) - 45);
    // 19 letters of 9 points
    for (const width of [360, 390, 820]) expect(forAddress(width)).toBeGreaterThan(171);
    // the smallest phone has room for one of them only, and a word matters more
    expect(shapeOf(contact, 320)).toBe('columns');
    expect(forAddress(320)).toBeLessThan(171);
    expect(sharesOf(contact, roomOn(320))[0]! * 243).toBeGreaterThan(90);
  });

  it('knows that bold letters are a little wider', () => {
    const cell = (text: string, bold: boolean): LegalWords => [bold ? { text, bold } : { text }];
    const row: LegalTable = {
      kind: 'table',
      head: [],
      rows: [[cell('Guardafarol', true), cell('Guardafarol', false)]],
    };
    const [heavy, light] = sharesOf(row, 200);
    expect(heavy).toBeGreaterThan(light! * 1.04);
  });

  it('gives more room to the column where more is written', () => {
    const [short, long] = sharesOf(table(['If', 'then'], ['a dog comes', 'we stand still '.repeat(9)]), 360);
    expect(long).toBeGreaterThan(short! * 1.4);
    // one address does not take everything
    const [name, address] = sharesOf(table([], ['Everything else', 'a-very-long-name-of-somebody@example.com']), 288);
    expect(name).toBeGreaterThan(0.35);
    expect(name! + address!).toBeCloseTo(1);
  });

  it('names the columns for whoever cannot see them', () => {
    expect(spoken(two, two.rows[0]!)).toBe('We store: a name. We never store: the real name');
    expect(
      spoken(table([], ['1. Eyes up', 'The street comes first.']), [
        words('1. Eyes up'),
        words('The street comes first.'),
      ]),
    ).toBe('1. Eyes up. The street comes first');
    expect(spoken(table(['Contact', ''], ['Phone', '555']), [words('Phone'), words('555')])).toBe(
      'Contact: Phone. 555',
    );
    const sentence = table(['If ...', 'then ...'], ['a dog comes', 'we stand still. We ask first.']);
    expect(spoken(sentence, sentence.rows[0]!)).toBe('If a dog comes, then we stand still. We ask first');
  });
});
