/** Spanish texts for the kitchen table. The whole family is spoken to as *ustedes*, whoever holds the phone as *tú*. */
import type { family as source } from '../en/family.ts';
import type { Translation } from '../types.ts';

export const family = {
  title: 'Nuestra mesa',
  you: 'Tú',
  people: 'En la mesa',
  setting: 'Estamos poniendo la mesa.',

  jar: {
    ours: 'Lo llenamos en familia.',
    full: '¡Está lleno! Lo lograron en familia.',
    open: 'Abrir el frasco',
    opened: '¡Lo lograron en familia!',
    next: 'Pronto habrá aquí otro frasco.',
  },

  door: {
    gift: 'Regalo',
    trade: 'Intercambio',
    cheer: 'Animar en familia',
    friends: 'Amistades',
  },

  grownUps: 'Para adultos',
  letter: 'Con una cuenta de familia hay una silla para cada quien, y cada quien juega en su propio teléfono.',
  seen: 'Tus adultos pueden ver cuánto y por cuánto tiempo caminaste, a cuántos Brumigos ayudaste y cuántas charlas tuvieron. Nunca dónde.',

  away: 'Este teléfono ya no está en la mesa. Todo lo que hay en él sigue aquí.',
  back: 'Volver a la mesa',
} as const satisfies Translation<typeof source>;
