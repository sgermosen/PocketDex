/** Does the server of today still understand what a version of the app says? Asks the forms that say no when a request comes in. */
import { createHash } from 'node:crypto';
import { clientOf, HEADERS } from '@game/core';
import type { FastifyRequest } from 'fastify';
import Fastify from 'fastify';
import type { z } from 'zod';
import type { Router } from '../../src/http/route.ts';
import { checkSignature, readSignature } from '../../src/http/signature.ts';
import { registerAreas } from '../../src/routes/index.ts';
import { commandSchemas } from '../../src/services/command-schema.ts';
import { proofSchema } from '../../src/services/devices.ts';
import type { Services } from '../../src/services/index.ts';
import { messageSchema } from '../../src/services/line-messages.ts';
import type { OldApp } from './today.ts';
import { SIGNED_AT } from './today.ts';

/** What the server reads: all its routes with their body and query, and every command by its type. */
export interface Forms {
  routes: ReadonlyMap<string, { body?: z.ZodType | undefined; query?: z.ZodType | undefined }>;
  commands: Readonly<Record<string, z.ZodType>>;
  message: z.ZodType;
  proof: z.ZodType;
}

export async function formsOfToday(services: Services): Promise<Forms> {
  const routes = new Map<string, { body?: z.ZodType | undefined; query?: z.ZodType | undefined }>();
  const router: Router = {
    registered: new Set(),
    route: (id, { body, query }) => void routes.set(id, { body, query }),
  };
  const app = Fastify();
  await registerAreas({ app, router, services });
  await app.close();
  return { routes, commands: commandSchemas, message: messageSchema, proof: proofSchema };
}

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

/** In words, so that whoever has changed something reads what an app that is out would run into. */
export function notUnderstood(app: OldApp, forms: Forms): string[] {
  const problems: string[] = [];
  const read = (what: string, form: z.ZodType | undefined, said: unknown): void => {
    const issues = form ? (form.safeParse(said).error?.issues ?? []) : [{ path: [], message: 'is not read any more' }];
    for (const { path, message } of issues) problems.push(`${[what, ...path].join(' ')}: ${message}`);
  };

  for (const id of app.routes) if (!forms.routes.has(id)) problems.push(`${id}: is gone`);
  for (const [id, bodies] of Object.entries(app.bodies))
    for (const said of bodies) read(id, forms.routes.get(id)?.body, said);
  for (const [id, queries] of Object.entries(app.queries))
    for (const said of queries) read(id, forms.routes.get(id)?.query, said);
  for (const said of app.commands as Array<{ type: string }>) read(said.type, forms.commands[said.type], said);
  for (const said of app.messages) read('open line', forms.message, said);
  for (const said of app.proofs) read('proof', forms.proof, said);
  if (!isSigned(app)) problems.push('signature: does not fit any more');
  return problems;
}
