/** The open line to the phones. What is said on it: ClientMessage and ServerMessage in packages/core/src/api.ts. */
import websocket from '@fastify/websocket';
import { shortAddress } from '../http/network.ts';
import type { Area } from './index.ts';

const OPENINGS = { max: 120, windowS: 60 };
const TICK_MS = 1_000;
/** The longest message of a phone has a few hundred bytes. */
const MAX_BYTES = 4_096;

export const lineRoutes: Area = async ({ app, services: { lines, limiter, background } }) => {
  await app.register(websocket, {
    options: { maxPayload: MAX_BYTES },
    // a phone that breaks the protocol: ws closes the line, and services/lines.ts notices it
    errorHandler: (_, socket) => socket.close(1011),
    // otherwise the process would wait for every line that is open
    preClose: (done) => {
      clearInterval(clock);
      lines.close();
      done();
    },
  });
  // The plugin hangs up when its own route says no. A website that app.ts refuses before that would keep its connection
  // for ever: after an upgrade nobody reads there any more, and the process would wait for it when it stops
  app.addHook('onResponse', async ({ raw }) => {
    if (raw.headers.upgrade) raw.socket.destroy();
  });
  const clock = setInterval(() => background.run(async () => lines.tick()), TICK_MS).unref();

  app.get(
    '/v1/ws',
    {
      websocket: true,
      onRequest: async (request) => limiter.take(`line:network:${shortAddress(request.ip)}`, OPENINGS),
    },
    (socket, request) => lines.accept(socket, shortAddress(request.ip)),
  );
};
