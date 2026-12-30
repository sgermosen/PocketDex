/**
 * Festival 10 in Spanish.
 *
 * - "¿Cómo se dice?" is what every grown-up asks when a child is given something. The right answer is "gracias".
 * - Never give a dish back empty: grandparents on both sides of the ocean live by that rule. And "luna llena" is a full moon, so
 *   plates and moon can be full of each other.
 * - Pleasket and Thanket are Porfanasta and Graciasta: "¡porfa!" is how a child says please, long before it says "por favor".
 * - Moondesto (modesto) and Casserondo (cacerola, redondo, and always "de ronda") work by themselves.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'La Cosecha de Gracias',
  tagline: 'Ningún plato vuelve vacío',
  description: 'La luna está redonda como un plato, y los platos, llenos como la luna. Dos semanas para dar las gracias: con una notita, con un pastel o lavando los platos sin que nadie te lo pida.',
  quests: {
    'ht-1': { title: '¿Cómo se dice?', text: 'Ayuda a 2 Brumigos del festival. Alguien va a contestar: "¡Más!".' },
    'ht-2': { title: 'La mesa chiquita', text: 'Dales 6 golosinas a tus Brumigos. En esta mesa se empieza por el postre.' },
    // "este..." is what we say while we look for a word
    'ht-3': { title: 'Gracias por este precioso... este...', text: 'Abre una semilla de sueño. Y luego da las gracias, sea lo que sea.' },
    'ht-4': { title: 'A devolver el plato', text: 'Sal de paseo y llévale algo a alguien. Si no hay pastel, que sea una hoja bonita.' },
    'ht-5': { title: 'Algo calentito en la escalera', text: 'Ayuda a 5 Brumigos del festival. Huele a pastel, y huele cada vez más cerca.' },
  },
  creatures: {
    // ------------------------------------------------------------ what do we say?
    pleasket: {
      // ¡porfa! + canasta
      name: 'Porfanasta',
      moment: 'Nació en el mercado, de una cereza de regalo. "¿Cómo se dice?", preguntó alguien. La respuesta fue: "¡Más!".',
      mischief: 'Se planta delante de cada puesto y pone su mejor cara de canasta vacía.',
      gift: 'Pide por ti cuando te da vergüenza pedir. Y hasta dice "por favor".',
      wish: '¿Cómo se dice? "¡Más!". ¿Y qué más? "¡Más, por favor!".',
      askTogether: '¿Cuáles son las palabras mágicas de nuestra casa?',
      trick: '¡Más, más, más!',
    },
    thanket: {
      // gracias + canasta
      name: 'Graciasta',
      moment: 'Nació el día en que un "gracias" salió solito, sin ningún "¿cómo se dice?", y alguien grande tuvo que sentarse un momento.',
      mischief: 'Le da las gracias a todo: al autobús, a la lluvia, al calcetín y al otro calcetín.',
      gift: 'Encuentra esa cosita buena que hiciste hoy y que nadie vio, y te da las gracias.',
      wish: 'Los calcetines calentitos contestan: "¡De nada! ¡De nada!".',
      askTogether: '¿Quién se quedaría con la boca abierta si le diéramos las gracias?',
      trick: 'Gracias, otro calcetín',
    },
    // ------------------------------------------------------------ the round moon
    moondesto: {
      moment: 'Nació cuando salió la luna más grande del año, toda la calle le tomó fotos y en todas quedó igual: un puntito blanco.',
      mischief: 'Se esconde de los teléfonos detrás de una chimenea. La chimenea solo le tapa una mejilla.',
      gift: 'Guardas el teléfono, y ahí sigue. Diez veces más grande.',
      wish: 'En la foto, un puntito. En el charco, ¡la luna entera!',
      askTogether: '¿Qué viste alguna vez que no cabe en una foto?',
      trick: 'Puntito blanco',
    },
    // ------------------------------------------------------------ full tables
    casserondo: {
      moment: 'Nació de la cacerola que anda de ronda entre dos puertas vecinas y que nunca, ni una sola vez, volvió vacía.',
      mischief: 'Toca los dos timbres, porque ya nadie sabe de quién es la cacerola. Ni la cacerola.',
      gift: 'Se va llena y vuelve llena, igual que la luna.',
      wish: 'Va y viene, va y viene: ¡es ping-pong con cacerola!',
      askTogether: '¿Qué le pondrías a la cacerola antes de devolverla?',
      trick: 'Mitad para los vecinos',
    },
  },
};
