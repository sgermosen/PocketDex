/** Spanish texts for the market stall of Nana Mira. */
import type { shop as source } from '../en/shop.ts';
import type { Translation } from '../types.ts';

export const shop = {
  title: 'El puesto de Nana',
  shelves: 'Estantes',
  shelf: {
    // "Golosinas" is wider than a quarter of a small phone. A "merienda" is what they are for: "¡A merendar!"
    treats: 'Merienda',
    helpers: 'Ayudas',
    garden: 'Jardín',
    clothes: 'Ropa',
  },
  nana: {
    treats: '¡Adivina a quién le encantan las palomitas!',
    helpers: 'Yo nunca salgo de paseo sin algo de esto.',
    garden: 'Una maceta más es un sueño más.',
    clothes: 'Pruébatelo, mi cielo. Mirar no cuesta nada.',
    suitsYou: 'Te queda muy bien.',
    lovely: '¡Ay, qué bonito!',
  },
  plate: {
    price: '{name}, {price}',
    yours: '{name}. Esto ya es tuyo',
    asleep: '{name}. Despierta cuando seas Guardafarol de nivel {level}',
  },
  buy: 'Comprar',
  putOn: 'Póntelo',
  useIt: 'Usar',
  toGarden: 'Al jardín',
  line: {
    missing: {
      one: 'Falta {count} botón. Un paseo trae algunos.',
      other: 'Faltan {count} botones. Un paseo trae algunos.',
    },
    far: 'Cada Brumigo al que ayudas trae algunos.',
    asleep: 'Despierta cuando seas Guardafarol de nivel {level}',
    yours: 'Esto ya es tuyo',
    inBag: 'Ya está en tu bolsa.',
    inGarden: 'Ya está en tu jardín.',
  },
} as const satisfies Translation<typeof source>;
