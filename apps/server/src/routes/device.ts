/** A phone introduces itself: challenge, then a proof from Apple or Google, or a little work. */
import { z } from 'zod';
import type { Area } from './index.ts';
import { deviceId, platform } from './schemas.ts';

export const deviceRoutes: Area = ({ router, services: { devices } }) => {
  router.route('POST /v1/device/challenge', {
    access: 'public',
    body: z.strictObject({ deviceId }),
    limits: [{ by: 'device', max: 30, windowS: 600 }],
    handler: ({ body, network }) => devices.challenge(body.deviceId, network),
  });

  router.route('POST /v1/device/attest', {
    access: 'public',
    body: z.strictObject({
      deviceId,
      platform,
      challenge: z.string().max(100),
      keyId: z.string().max(200).optional(),
      attestation: z.string().max(60_000).optional(),
      token: z.string().max(20_000).optional(),
    }),
    bodyLimit: 96 * 1024,
    limits: [
      { by: 'device', max: 10, windowS: 3_600 },
      { by: 'network', max: 600, windowS: 3_600 },
    ],
    handler: ({ body }) => devices.attest(body),
  });
};
