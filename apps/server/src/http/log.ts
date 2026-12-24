/**
 * What the server writes down. One line per request with the pattern of the route, never the real path, a token or a
 * body. Region packs are logged without any address, because their numbers say roughly where somebody lives.
 */
import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import type { ServerConfig } from '../config.ts';
import { shortAddress } from './network.ts';

/** Errors of the database repeat values in `detail`, `where` and `query`; those stay out. */
export function describeError(e: unknown): { [key: string]: unknown; type: string; message: string; stack: string } {
  const { name, message, code, constraint, table, stack } = (e ?? {}) as Record<string, string | undefined>;
  return {
    type: name ?? typeof e,
    message: message ?? '',
    stack: stack ?? '',
    ...(code ? { code } : {}),
    ...(constraint ? { constraint } : {}),
    ...(table ? { table } : {}),
  };
}

export const loggerOptions = (
  config: Pick<ServerConfig, 'logLevel'>,
  stream?: { write(line: string): void },
): FastifyServerOptions['logger'] => ({
  level: config.logLevel,
  base: null,
  // the default serializers would write down addresses and paths
  serializers: { err: describeError, req: () => ({}), res: () => ({}) },
  ...(stream ? { stream } : {}),
});

export function logRequests(app: FastifyInstance): void {
  app.addHook('onResponse', async (request, reply) => {
    const route = request.routeOptions.url ?? 'unknown';
    const line = { method: request.method, route, status: reply.statusCode, ms: Math.round(reply.elapsedTime) };
    if (route === '/healthz') return request.log.debug(line);
    if (route.startsWith('/v1/atlas/')) return app.log.info(line);
    request.log.info({ ...line, network: shortAddress(request.ip) });
  });
}

const LEVELS: Record<number, string> = { 10: 'trace', 20: 'debug', 30: 'info', 40: 'warn', 50: 'error', 60: 'fatal' };

/** Log lines for a developer's terminal. Everywhere else they stay JSON, one object per line. */
export function terminalStream(out: { write(text: string): unknown }): { write(line: string): void } {
  return {
    write(line) {
      const {
        level,
        time,
        msg = '',
        err,
        method,
        route,
        status,
        ms,
        reqId: _,
        network: __,
        ...rest
      } = JSON.parse(line) as Record<string, unknown>;
      const head = `${new Date(time as number).toTimeString().slice(0, 8)} ${(LEVELS[level as number] ?? 'info').padEnd(5)}`;
      const request = method ? `${status} ${method} ${route} ${ms} ms` : '';
      const more = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
      const trace = (err as { stack?: string } | undefined)?.stack;
      out.write(`${head} ${request}${msg as string}${more}${trace ? `\n${trace}` : ''}\n`);
    },
  };
}
