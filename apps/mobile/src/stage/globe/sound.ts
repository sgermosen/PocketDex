/** What is heard on the globe. Its screen says what, and whoever moves the keeper in the picture says when a foot comes down. */
import { services } from '../../services/index.ts';
import { createWalkSound } from '../../services/shared/walk-sound.ts';

export const walkSound = createWalkSound({
  play: (id, options) => services.audio.play(id, options),
  loop: (id, options) => services.audio.loop(id, options),
});
