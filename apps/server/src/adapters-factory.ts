/** Chooses the implementations behind the interfaces of adapters.ts, as the configuration says. */
import type { FastifyBaseLogger } from 'fastify';
import type { Adapters } from './adapters.ts';
import { createAtlasService } from './atlas/index.ts';
import type { ServerConfig } from './config.ts';
import { createIntegrityVerifier } from './integrity/index.ts';
import { createMailer } from './mail/index.ts';
import { createStoreVerifiers } from './store/index.ts';

export function createAdapters(config: ServerConfig, log: Pick<FastifyBaseLogger, 'warn' | 'error'>): Adapters {
  return {
    integrity: createIntegrityVerifier(config, {
      refused: (what, reason) => log.warn({ what, reason }, 'a device could not prove that it is genuine'),
    }),
    stores: createStoreVerifiers(config),
    atlas: createAtlasService(config, {
      report: (level, message) => log[level === 'error' ? 'error' : 'warn'](`atlas: ${message}`),
    }),
    mailer: createMailer(config),
  };
}
