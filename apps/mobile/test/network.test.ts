/** What the phone itself hears of a question to our server. */
import { afterEach, expect, it, vi } from 'vitest';
import { network } from '../src/services/phone/network.ts';

afterEach(() => vi.unstubAllGlobals());

it('tells the phone to keep no answer, because the map around the home is one of them', async () => {
  const phone = vi.fn(async (_url: string, _init: RequestInit) => Response.json({}));
  vi.stubGlobal('fetch', phone);
  const headers = { accept: 'application/json', 'if-none-match': '"of-yesterday"' };
  await network('https://play.example/v1/atlas/12/2180/1423', { method: 'GET', headers, redirect: 'error' });
  const [url, init] = phone.mock.calls[0]!;
  expect(url).toBe('https://play.example/v1/atlas/12/2180/1423');
  expect(init).toMatchObject({ method: 'GET', redirect: 'error' });
  // `cache` in the init would not do: Expo hands only the headers on
  expect(Object.fromEntries(new Headers(init.headers))).toEqual({ ...headers, 'cache-control': 'no-store' });
});
