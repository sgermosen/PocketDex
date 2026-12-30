import type { ReactElement, ReactNode } from 'react';
import { createElement, isValidElement } from 'react';
import { jsx, jsxs } from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LEGAL } from '../../src/generated/legal.ts';
import { inWords, pieces, plainText } from '../../src/ui/text/hyphens.ts';
import { joined, together } from '../../src/ui/text/together.native.ts';

/** The words that are kept in one line. */
const kept = (text: string): string[] => pieces(text).filter((_, i) => i % 2);

describe('a word with a hyphen', () => {
  it('is found with all its parts and the signs around it, and nothing gets lost around it', () => {
    const text = '(Grown-ups) carry Whisper-weight, a merry-go-round and 2026-12-30.';
    expect(kept(text)).toEqual(['(Grown-ups)', 'Whisper-weight,', 'merry-go-round', '2026-12-30.']);
    expect(pieces(text).join('')).toBe(text);
  });

  it('is not a dash, a minus or a part of an address', () => {
    for (const text of ['no hyphen', 'here - and there', '-3', 'half- and', ''])
      expect(pieces(text), text).toEqual([text]);
    for (const text of ['help@night-lamp.test', 'www.night-lamp.test/one', 'night-lamp.test', 'night-lamp@home.test'])
      expect(pieces(text), text).toEqual([text]);
    expect(kept('Ask a grown-up.')).toEqual(['grown-up.']);
  });
});

describe('on a phone', () => {
  it('gets a sign behind its hyphen that nobody sees, and keeps our own hyphen', () => {
    expect(joined('For grown-ups - you know')).toBe('For grown-\u2060ups - you know');
  });

  it('is also found in what is bold or leads somewhere', () => {
    const line = ['Ask a ', createElement('b', { key: 'b' }, 'grown-up'), ' in the half-light'];
    const [first, bold, last] = together(line) as [string, ReactElement<{ children: string }>, string];
    expect(first).toBe('Ask a ');
    expect(isValidElement(bold) && bold.props.children).toBe('grown-\u2060up');
    expect(last).toBe(' in the half-\u2060light');
  });

  it('costs nothing where there is none: the very same thing comes back', () => {
    const line = ['Good ', createElement('b', { key: 'b' }, 'night'), 7, null];
    expect(together(line)).toBe(line);
    expect(inWords('Good night', joined)).toBe('Good night');
  });
});

it('is said as it is written, also when a text comes in several pieces', () => {
  // the same words in a new list are the same words: a phone must not try them in large letters again
  expect(plainText(['Ask a ', 'grown-up', ', ', 2, ' times', null, false])).toBe('Ask a grown-up, 2 times');
  expect(plainText('Good night')).toBe('Good night');
  expect(plainText(['Read the ', createElement('a', { key: 'a' }, 'notice')])).toBeNull();
});

it('has nothing without a key: what was written side by side is a list afterwards', () => {
  const complaints = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  // the bubble of a story: the words that are told already, then the ones that nobody can see yet
  const bubble = jsxs('p', { children: ['Good ', jsx('i', { children: 'evening, grown-ups' })] });
  const { children } = (bubble as ReactElement<{ children: ReactNode }>).props;
  expect(renderToStaticMarkup(createElement('p', null, together(children)))).toBe(
    '<p>Good <i>evening, grown-\u2060ups</i></p>',
  );
  expect(complaints).not.toHaveBeenCalled();
  complaints.mockRestore();
});

it('no legal text brings such a sign itself, nor the hyphen that is missing in our letters', () => {
  expect(JSON.stringify(LEGAL).match(/.{0,20}[\u2011\u2060].{0,20}/g)).toBeNull();
});
