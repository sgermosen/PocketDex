/** Spanish texts for the pretend shop of preview builds. */
import type { harness as source } from '../en/harness.ts';
import type { Translation } from '../types.ts';

export const harness = {
  shop: {
    note: 'Tienda de mentira. Aquí no se mueve dinero.',
    pay: 'Pagar',
    refused: 'La tarjeta no funciona',
    later: 'Alguien tiene que aprobarlo antes',
  },
} as const satisfies Translation<typeof source>;
