import { AppState } from 'react-native';
import { services } from '../services/index.ts';
import { sleep } from '../services/shared/timing.ts';
import { createHidden } from './hidden.ts';

const inFront = (): Promise<void> =>
  new Promise((done) => {
    if (AppState.currentState === 'active') return done();
    const watching = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      watching.remove();
      done();
    });
  });
/** A slow phone shows a picture some frames after it was drawn. Like every timer this one stands still while the app is away. */
const SHOWN_MS = 300;
const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));

/** The one curtain before the window. Screens use the hook useHidden; nobody else calls services.device.hidden. */
export const secret = createHidden({
  set: (on) => services.device.hidden(on),
  async gone() {
    await inFront();
    // with the first one Android draws what has changed, with the second one it is on its way to the glass
    await frame();
    await frame();
    await sleep(SHOWN_MS);
  },
});
