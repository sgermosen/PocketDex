import { describe, expect, it } from 'vitest';
import type { RouteId } from '../src/index.ts';
import { ADMIN_ACCESS, ADMIN_ROLES, adminMay, PROOF_ROUTES, routeUrl } from '../src/index.ts';

describe('the address of a request', () => {
  it('is filled with its parameters and its query', () => {
    expect(routeUrl('POST /v1/trades/:id/answer', { id: 't1' })).toEqual(['POST', '/v1/trades/t1/answer']);
    expect(routeUrl('GET /admin/api/players', {}, { q: 'Mira & co', cursor: undefined })).toEqual([
      'GET',
      '/admin/api/players?q=Mira%20%26%20co',
    ]);
  });

  it('is written as a browser sends it, otherwise the signature would not fit', () => {
    const [, url] = routeUrl('GET /admin/api/players', {}, { query: "o'brien+(1)*!~@example.com" });
    expect(url).toBe('/admin/api/players?query=o%27brien%2B(1)*!~%40example.com');
  });

  it('cannot be led somewhere else by a parameter', () => {
    const [, url] = routeUrl('POST /v1/trades/:id/answer', { id: '../../account?x=1#y' });
    expect(url).toBe('/v1/trades/..%2F..%2Faccount%3Fx%3D1%23y/answer');
  });

  it('is never sent with a hole in it', () => {
    expect(() => routeUrl('POST /v1/trades/:id/answer')).toThrow('Missing route parameter "id"');
  });
});

describe('who may do what in the console', () => {
  type AdminRoute = keyof typeof ADMIN_ACCESS;
  const routes = Object.keys(ADMIN_ACCESS) as AdminRoute[];

  it('every role may also do what the ones before it may do', () => {
    const allowed = ADMIN_ROLES.map((role) => routes.filter((r) => adminMay(role, r)));
    allowed.forEach((list, i) => expect(list).toEqual(expect.arrayContaining(allowed[i - 1] ?? [])));
    expect(allowed.at(-1)).toHaveLength(routes.length);
  });

  it('whoever only looks at numbers sees no family and changes nothing in the game', () => {
    const viewer = routes.filter((r) => adminMay('viewer', r));
    expect(viewer.filter((r) => /players|orders|risk|grants|staff|audit/.test(r))).toEqual([]);
    expect(viewer).not.toContain('PUT /admin/api/live');
    expect(adminMay('support', 'PUT /admin/api/live')).toBe(false);
    expect(adminMay('editor', 'POST /admin/api/staff')).toBe(false);
  });
});

it('whatever moves money, friends or a whole account needs a fresh proof', () => {
  const needed: RouteId[] = ['POST /v1/shop/orders', 'POST /v1/trades', 'DELETE /v1/account', 'POST /v1/player/import'];
  expect(PROOF_ROUTES).toEqual(expect.arrayContaining(needed));
});
