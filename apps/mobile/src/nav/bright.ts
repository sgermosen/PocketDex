import { services } from '../services/index.ts';
import { realTimers } from '../services/shared/timing.ts';
import { createAwake } from './awake.ts';

/** The one light switch of the screen. Screens use the hook useAwake; nobody else calls services.device.keepAwake. */
export const awake = createAwake({
  set: (on) => services.device.keepAwake(on),
  now: () => services.clock.now(),
  timers: realTimers,
});
