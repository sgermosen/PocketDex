/**
 * Families keep an app for months, and what it says to the server never changes any more. Something is red here? Then an app that is out
 * would run into it: friends that somebody found would be lost. Give a field another name by adding the new one and keeping the old one, let
 * a new field be optional, and leave a command that nobody needs any more where it is. docs/ARCHITECTURE.md, "Old apps".
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { startWorld } from '../support/world.ts';
import { frozenApps } from './frozen.ts';
import type { OldApp } from './today.ts';
import { appOfToday, SIGNED_AT } from './today.ts';
import type { Forms } from './understood.ts';
import { formsOfToday, notUnderstood } from './understood.ts';
import { unsaid } from './unsaid.ts';

const today = appOfToday('1.0.0', SIGNED_AT);
let forms: Forms;
beforeAll(async () => {
  const world = await startWorld();
  forms = await formsOfToday(world.services);
  await world.close();
});

describe('the server understands', () => {
  it('the app of today', () => {
    expect(today.routes.length).toBeGreaterThan(40);
    expect(notUnderstood(today, forms)).toEqual([]);
  });

  it.each(frozenApps().map((app) => [app.app, app] as const))('version %s, which people have', (_, app) => {
    expect(notUnderstood(app, forms)).toEqual([]);
  });
});

it('there is an example of everything that the app of today can say: a new one belongs into today.ts', () => {
  const ofType = (type: string) => today.commands.filter((cmd) => (cmd as { type: string }).type === type);
  expect([
    ...today.routes.flatMap((id) => {
      const { body, query } = forms.routes.get(id)!;
      return [
        ...(body ? unsaid(body, today.bodies[id] ?? [], id) : []),
        ...(query ? unsaid(query, today.queries[id] ?? [], id) : []),
      ];
    }),
    ...Object.entries(forms.commands).flatMap(([type, form]) => unsaid(form, ofType(type), type)),
    ...unsaid(forms.message, today.messages, 'open line'),
    ...unsaid(forms.proof, today.proofs, 'proof'),
  ]).toEqual([]);
});

describe('somebody changes the server, and the app that is out runs into', () => {
  /** An app that says something else than the one of today is the same as a server that wants something else. */
  const said = (change: (app: OldApp) => void): string[] => {
    const app = structuredClone(today);
    change(app);
    return notUnderstood(app, forms);
  };
  const first = (app: OldApp, type: string) =>
    (app.commands as Array<Record<string, unknown>>).find((cmd) => cmd.type === type)!;

  it('a field with another name', () => {
    const problems = said((app) => {
      const walk = first(app, 'walk');
      walk.metres = walk.meters;
      delete walk.meters;
    });
    expect(problems).toHaveLength(2);
    expect(problems.join()).toContain('walk meters');
    expect(problems.join()).toContain('metres');
  });

  it('a new field that every body needs', () => {
    expect(said((app) => delete (app.bodies['POST /v1/gifts']![0] as { to?: string }).to).join()).toContain(
      'POST /v1/gifts to',
    );
  });

  it('a command, a route or a message that is gone', () => {
    expect(said((app) => app.commands.push({ type: 'well.drink' }))).toEqual(['well.drink: is not read any more']);
    expect(said((app) => app.routes.push('POST /v1/wells'))).toEqual(['POST /v1/wells: is gone']);
    expect(said((app) => app.messages.push({ t: 'wave' })).join()).toContain('open line');
  });

  it('a body that nobody reads any more', () => {
    expect(said((app) => void (app.bodies['POST /v1/auth/logout'] = [{ everywhere: true }]))).toEqual([
      'POST /v1/auth/logout: is not read any more',
    ]);
  });

  it('another way to sign, or another name of a header', () => {
    const problem = ['signature: does not fit any more'];
    expect(said(({ signed }) => void (signed.body += ' '))).toEqual(problem);
    for (const name of Object.keys(today.signed.headers))
      expect(
        said(({ signed }) => void delete signed.headers[name]),
        name,
      ).toEqual(problem);
  });
});
