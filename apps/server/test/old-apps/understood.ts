/** Does the server of today still understand what a version of the app says? Asks the forms that say no when a request comes in. */
import { createHash } from 'node:crypto';
import { clientOf, HEADERS } from '@game/core';
import type { FastifyRequest } from 'fastify';
import Fastify from 'fastify';
import { z } from 'zod';
import type { Router } from '../../src/http/route.ts';
import { checkSignature, readSignature } from '../../src/http/signature.ts';
import { registerAreas } from '../../src/routes/index.ts';
import { commandSchemas, readCommand } from '../../src/services/command-schema.ts';
import { proofSchema } from '../../src/services/devices.ts';
import type { Services } from '../../src/services/index.ts';
import { messageSchema } from '../../src/services/line-messages.ts';
import type { OldApp } from './today.ts';
import { SIGNED_AT } from './today.ts';

interface RouteForms {
  body?: z.ZodType;
  query?: z.ZodType;
}
export type Forms = ReadonlyMap<string, RouteForms>;

/** What every route reads, taken from the routes themselves. */
export async function formsOf(services: Services): Promise<Forms> {
  const forms = new Map<string, RouteForms>();
  const router: Router = {
    registered: new Set(),
    route: (id, { body, query }) => void forms.set(id, { ...(body ? { body } : {}), ...(query ? { query } : {}) }),
  };
  const app = Fastify();
  await registerAreas({ app, router, services });
  await app.close();
  return forms;
}

const problemOf = (form: z.ZodType | undefined, said: unknown): string | null => {
  if (!form) return 'is not read any more';
  const { error } = form.safeParse(said);
  return error ? error.issues.map(({ path, message }) => [path.join('.'), message].join(' ').trim()).join(', ') : null;
};

const isSigned = ({ app, signed: { method, path, body, headers, secret } }: OldApp): boolean => {
  const bodyHash = createHash('sha256').update(body).digest('hex');
  const request = { method, url: path, raw: { url: path }, headers, bodyHash } as unknown as FastifyRequest;
  try {
    checkSignature(readSignature(request), secret, SIGNED_AT);
  } catch {
    return false;
  }
  return clientOf(headers[HEADERS.client])?.version === app;
};

/** In words, so that whoever changed something reads what an app that is out would run into. */
export function notUnderstood(app: OldApp, forms: Forms): string[] {
  const problems: Array<[string, string | null]> = [
    ...app.routes.map((id) => [id, forms.has(id) ? null : 'is gone'] as [string, string | null]),
    ...(['body', 'query'] as const).flatMap((part) =>
      Object.entries(part === 'body' ? app.bodies : app.queries).flatMap(([id, all]) =>
        all.map((said) => [`${id} ${part}`, problemOf(forms.get(id)?.[part], said)] as [string, string | null]),
      ),
    ),
    ...app.commands.map((cmd) => {
      const read = readCommand(cmd);
      const type = (cmd as { type: keyof typeof commandSchemas }).type;
      return [`command ${type}`, read.ok ? null : problemOf(commandSchemas[type], cmd)] as [string, string | null];
    }),
    ...app.messages.map((said) => [`message ${(said as { t: string }).t}`, problemOf(messageSchema, said)] as [string, string | null]),
    ...app.proofs.map((said) => [`proof ${(said as { kind: string }).kind}`, problemOf(proofSchema, said)] as [string, string | null]),
    ['signature', isSigned(app) ? null : 'does not fit any more'],
  ];
  return problems.flatMap(([what, problem]) => (problem ? [`${what}: ${problem}`] : []));
}
