/**
 * Everything that touches sensors, storage, the network, the shop or sound.
 *
 *   import { services } from '../services/index.ts';
 *   services.haptics.play('tick');
 */
import type { Services } from '../contracts/services.ts';
import { createServices } from './create';

const made = createServices();

/** Always the same object, so it may be kept. */
export const services: Services = made.services;
/** For the stores in src/state only. */
export const backstage = made.backstage;

/** Tests put fakes here. The object stays the same, only its parts change. */
export function setServices(patch: Partial<Services>): void {
  Object.assign(services, patch);
}
