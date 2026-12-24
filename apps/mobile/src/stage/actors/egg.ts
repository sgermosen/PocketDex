/** Stands in for a creature whose model is not on the phone yet: a sleepy round shape of mist. */
import { writeGlb } from '@game/glb';
import { modeller } from '../clay/kit.ts';

export const egg = (): Uint8Array =>
  writeGlb(
    modeller()
      .ball([0.19, 0.22, 0.18], { at: [0, 0.22, 0], color: '#dfe8fb' }, 18)
      .ball([0.055, 0.075, 0.05], { at: [-0.1, 0.42, 0], turn: [0, 0, 22], color: '#cddaf5' }, 8)
      .ball([0.055, 0.075, 0.05], { at: [0.1, 0.42, 0], turn: [0, 0, -22], color: '#cddaf5' }, 8)
      .document('egg'),
  );
