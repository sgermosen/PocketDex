import type { Fetch } from '../net/client.ts';

/**
 * The network of the phone. Expo does not tell the phone about `cache: 'no-store'`, and Android then keeps what any cache may keep: also the map around
 * the home, long after the globe has moved. It does listen to this header.
 */
export const network: Fetch = (url, init) => {
  const headers = new Headers(init.headers);
  headers.set('cache-control', 'no-store');
  return fetch(url, { ...init, headers });
};
