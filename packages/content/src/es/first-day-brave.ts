/**
 * Festival 9 in Spanish.
 *
 * - In the south school begins in March, and every country lets its children out at another hour. So nobody names a month, and
 *   "three o'clock" is "a la salida": what everybody says at a school gate.
 * - "Nada" is the answer in every Spanish-speaking home, so the schoolbag that keeps quiet is Nadachila, and the one that tells
 *   everything Todochila. Never -pack, as in English: "el pack" are naked pictures that somebody passes on, and schools warn of it.
 * - Two sayings: "vivito y coleando" (alive and wagging its tail), said of a snail, and "a mil por hora".
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Valientes del Primer Día',
  tagline: 'Zapatos grandes, mochila grande y una sonrisita temblorosa',
  description: 'Escuela nueva, trabajo nuevo, calle nueva: en alguna parte siempre es el primer día de alguien. Dos semanas para zapatos tiesos, mariposas en la barriga y una mano para apretar hasta la puerta.',
  quests: {
    'fd-1': { title: 'Mariposas en la barriga', text: 'Reconoce 3 emociones a la primera. Las mariposas son dos a la vez: miedo y ganas.' },
    // The two ears of a rabbit: how everybody learns to tie a shoe
    'fd-2': { title: 'Una orejita, otra orejita...', text: 'Dibuja 4 lazos. El doble nudo es para correr.' },
    'fd-3': { title: 'Zapatos con ganas de ver mundo', text: 'Sal de paseo y enséñales el camino. Todavía no se lo saben.' },
    'fd-4': { title: 'De la mano hasta la puerta', text: 'Haz 4 cosas con alguien que quieres. La mano se suelta cuando tú digas.' },
    // What a grown-up with wet eyes says at every school gate
    'fd-5': { title: 'Alguien espera afuera', text: 'Ayuda a 5 Brumigos del festival. "¿Llorar, yo? Es una basurita en el ojo".' },
  },
  creatures: {
    // ------------------------------------------------------------ the question at the gate, the answer in bed
    nadapack: {
      // nada (nothing) at the gate + mochila
      name: 'Nadachila',
      moment: 'Nació a la salida de la escuela, de un "¿qué hiciste hoy?" y de la respuesta más famosa del mundo: "Nada".',
      mischief: 'Dice "nada" mientras se le caen brillitos, dos piedras y un caracol vivito y coleando.',
      gift: 'Te guarda el día enterito hasta que te den ganas de contarlo.',
      wish: '"Nada". ¿Y esta piedra? "¡Ah, esa es de la luna!".',
      askTogether: '¿Me cuentas tres cosas de hoy, dos de verdad y una inventada?',
      // "aquí no pasa nada" (nothing to see here), said in a cloud of glitter
      trick: 'Aquí no brilla nada',
    },
    yadapack: {
      // todo (everything) at bedtime + mochila
      name: 'Todochila',
      moment: 'Nació diez segundos después de apagar la luz, de un "¿te cuento todo lo que hice hoy?".',
      mischief: 'Empieza por el desayuno. Cuando llega al recreo, quien escucha ya ronca.',
      gift: 'Te lo cuenta todo, pero todo. Solo hay que quedarse ahí, a oscuras, y preguntar: "¿Y luego?".',
      wish: 'Un traguito de agua, que apenas vamos por el recreo.',
      askTogether: '¿Qué te pasó hoy que todavía nadie te preguntó?',
      trick: '¿Y luego? ¿Y luego?',
    },
    // ------------------------------------------------------------ new shoes
    zippato: {
      moment: 'Nació en la zapatería, en la carrera de prueba hasta la puerta y de vuelta. Con zapatos nuevos vas más rápido. Está demostrado.',
      mischief: 'Dobla cada esquina a mil por hora y pregunta: "¿Viste eso?". No viste nada.',
      gift: 'Siempre deja un dedito libre en la punta, para todo lo que todavía vas a ser.',
      wish: '¿Que si lo vi? No, ¡pero sentí el viento!',
      askTogether: '¿Qué te hace correr más rápido, además de unos zapatos nuevos?',
      trick: 'Suelas relámpago',
    },
    // ------------------------------------------------------------ holding hands until the gate
    bravigate: {
      moment: 'Nació en el portón de la escuela, cuando alguien chiquito le dijo a alguien grandote: "Sé valiente. Nos vemos a la salida".',
      mischief: 'Te suelta la mano una esquina antes, por si hay gente mirando.',
      gift: 'A la salida te vuelve a dar la mano, y no la suelta hasta llegar a casa.',
      wish: 'Tu mano sigue calentita hasta la salida. Ya lo probamos.',
      askTogether: '¿Quién es más valiente el primer día: quien entra o quien se queda esperando afuera?',
      trick: 'Nos vemos a la salida',
    },
  },
};
