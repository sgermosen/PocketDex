/** A tiny router. The page is kept behind '#', so the console works under any address without server rules. */
import { useSyncExternalStore } from 'react';

export type PageName =
  | 'overview'
  | 'players'
  | 'grants'
  | 'risk'
  | 'orders'
  | 'live'
  | 'content'
  | 'assets'
  | 'audit'
  | 'staff'
  | 'account';

export interface Place {
  page: string;
  /** Second and third part of the address: '#/live/festivals/home-lights'. */
  parts: string[];
  query: Record<string, string>;
}

export function parsePlace(hash: string): Place {
  const [path = '', search = ''] = hash.replace(/^#?\/?/, '').split('?');
  const [page = '', ...parts] = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { page: page || 'overview', parts, query: Object.fromEntries(new URLSearchParams(search)) };
}

export function hrefOf(page: PageName, parts: readonly string[] = [], query: Record<string, string | undefined> = {}): string {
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
