/** A tiny router. The page is kept behind '#', so the console works under any address without server rules. */
import { useEffect, useState, useSyncExternalStore } from 'react';

export type PageName =
  'overview' | 'players' | 'grants' | 'risk' | 'orders' | 'live' | 'content' | 'assets' | 'audit' | 'staff' | 'account';

export interface Place {
  page: string;
  /** Second and third part of the address: '#/live/festivals/home-lights'. */
  parts: string[];
  query: Record<string, string>;
}

/** A damaged link should lead to "not found" and not to a crash. */
const decode = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

export function parsePlace(hash: string): Place {
  const [path = '', search = ''] = hash.replace(/^#?\/?/, '').split('?');
  const [page = '', ...parts] = path.split('/').filter(Boolean).map(decode);
  return { page: page || 'overview', parts, query: Object.fromEntries(new URLSearchParams(search)) };
}

export function hrefOf(
  page: PageName,
  parts: readonly string[] = [],
  query: Record<string, string | undefined> = {},
): string {
  const path = [page, ...parts].map(encodeURIComponent).join('/');
  const search = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1])).toString();
  return `#/${path}${search ? `?${search}` : ''}`;
}

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};
const read = (): string => window.location.hash;

let lastHash = '';
let lastPlace = parsePlace('');

export function usePlace(): Place {
  const hash = useSyncExternalStore(subscribe, read);
  if (hash !== lastHash) {
    lastHash = hash;
    lastPlace = parsePlace(hash);
  }
  return lastPlace;
}

export const go = (href: string): void => {
  window.location.hash = href;
};

/** Changes the query without a new entry in the browser history, for filters and tabs. */
export function setQuery(patch: Record<string, string | undefined>): void {
  const place = parsePlace(window.location.hash);
  const href = hrefOf(place.page as PageName, place.parts, { ...place.query, ...patch });
  if (href === window.location.hash) return;
  window.history.replaceState(null, '', href);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/**
 * The text of a search field that is also the "q" of the address. The address follows a moment after the last letter,
 * and the field follows the address when that changes from elsewhere: the back button, a link, the navigation.
 */
export function useSearchText(waitMs = 0): [text: string, setText: (text: string) => void, search: string] {
  const search = usePlace().query.q ?? '';
  /** What was typed, and the address that it belongs to. */
  const [typed, setTyped] = useState({ text: search, search });
  const text = typed.search === search ? typed.text : search;
  useEffect(() => {
    const next = text.trim();
    if (next === search) return;
    const timer = setTimeout(() => {
      setQuery({ q: next || undefined });
      setTyped({ text, search: next });
    }, waitMs);
    return () => clearTimeout(timer);
  }, [text, search, waitMs]);
  return [text, (value) => setTyped({ text: value, search }), search];
}
