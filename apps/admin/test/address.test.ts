/** Every view has an address that can be sent to a colleague. */
import { describe, expect, it } from 'vitest';
import { hrefOf, parsePlace } from '../src/hooks/use-route.ts';

describe('an address', () => {
  it('leads back to the same place', () => {
    const query = { q: 'brave otter & co', tab: '100% new?' };
    const parts = ['festivals', 'a/b c'];
    expect(parsePlace(hrefOf('live', parts, query))).toEqual({ page: 'live', parts, query });
  });

  it('leaves empty filters out', () => {
    expect(hrefOf('orders', [], { status: '', cursor: undefined })).toBe('#/orders');
    expect(hrefOf('orders', [], { status: 'paid' })).toBe('#/orders?status=paid');
  });

  it('that was damaged on its way is no reason to crash', () => {
    expect(parsePlace('#/players/%?q=%')).toEqual({ page: 'players', parts: ['%'], query: { q: '%' } });
  });

  it('without a page is the overview', () => {
    for (const hash of ['', '#', '#/', '#//'])
      expect(parsePlace(hash)).toEqual({ page: 'overview', parts: [], query: {} });
  });
});
