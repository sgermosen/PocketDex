/**
 * Bodies of requests. The signature covers every byte, so a body is here before we know who has sent it. Two rules keep
 * that cheap: large bodies share a limited room, and nobody reads what a body says before the rest of the request is right.
 */
import { finished } from 'node:stream';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { sha256Hex } from '../lib/crypto.ts';
import { refuse } from './errors.ts';
import { shortAddress } from './network.ts';

const MB = 1024 * 1024;

/** Enough for everybody without a session, and for nearly all others. It never has to wait for room. */
export const SMALL_BODY = 16 * 1024;
/** The most that a route with a session takes, unless it says otherwise. */
export const USUAL_BODY = 256 * 1024;
/** For larger bodies at the same moment. A whole game has up to 4 MB, and one process has 768 MB for everything. */
const ROOM = { network: 16 * MB, everybody: 128 * MB };

/** What is on its way to us. Whoever does not say it may send as much as the route takes. */
function sizeOf({ headers, routeOptions }: FastifyRequest): number {
  const most = routeOptions.bodyLimit ?? SMALL_BODY;
  const size = headers['transfer-encoding'] ? most : Number(headers['content-length']) || 0;
  // more than that is refused without being read
  return size > most ? 0 : size;
}

/** JSON only. The bytes stay as they came: their hash is part of the signature, and readBody() reads them later. */
export function takeBodies(app: FastifyInstance): void {
  const taken = new Map<string, number>();
  let together = 0;
  app.addHook('preParsing', async (request, reply) => {
    const size = sizeOf(request);
    if (size <= SMALL_BODY) return;
    const network = shortAddress(request.ip);
    const here = taken.get(network) ?? 0;
    if (here + size > ROOM.network || together + size > ROOM.everybody)
      throw refuse('busy', undefined, { retryAfter: 5 });
    taken.set(network, here + size);
    together += size;
    // also when somebody hangs up in the middle
    finished(reply.raw, () => {
      const rest = taken.get(network)! - size;
      if (rest) taken.set(network, rest);
      else taken.delete(network);
      together -= size;
    });
  });

  app.decorateRequest('bodyHash', '');
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (request, body, done) => {
    const bytes = body as Buffer;
    if (bytes.length) request.bodyHash = sha256Hex(bytes);
    done(null, bytes.length ? bytes : undefined);
  });
}

/** What the body says, undefined when there is none. Large ones cost up to half a second, so ask everything else first. */
export const readBody = (request: FastifyRequest): Promise<unknown> =>
  new Promise((resolve, reject) => {
    if (!request.body) return resolve(undefined);
    const parse = request.server.getDefaultJsonParser('error', 'error');
    parse(request, (request.body as Buffer).toString('utf8'), (error, said) =>
      error ? reject(error) : resolve(said ?? undefined),
    );
  });
