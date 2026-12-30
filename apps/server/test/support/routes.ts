import type { FastifyInstance } from 'fastify';

/** Every route for phones, as the server itself prints them: a new one is tried without a new line here. */
export function phoneRoutes(app: FastifyInstance): string[] {
  const path: string[] = [];
  return app
    .printRoutes({ commonPrefix: false })
    .split('\n')
    .flatMap((line) => {
      const [, indent, part, methods] = /^([│ ]*)[├└]── (\S+) \(([A-Z, ]+)\)/.exec(line) ?? [];
      if (!part) return [];
      path.splice(indent!.length / 4, path.length, part);
      const url = path.join('');
      const list = methods!.split(', ').filter((method) => method !== 'HEAD');
      return url.startsWith('/v1/') && url !== '/v1/ws' ? list.map((method) => `${method} ${url}`) : [];
    });
}
