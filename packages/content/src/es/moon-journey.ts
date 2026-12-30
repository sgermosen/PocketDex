/**
 * Festival 7 in Spanish. "Querer es poder" (where there is a will, there is a way) learned to fly here, and "pedir la luna" (to
 * ask for the impossible) is exactly what an astronaut with biscuits does not do.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'El Viaje de la Luna',
  tagline: 'Todos los cohetes salen de la sala de una casa',
  description: 'Las cajas se vuelven cohetes, las rodillas tiemblan un poquito y todo el mundo mira hacia arriba. Algunas noches, casi parece que la luna también nos mira.',
  quests: {
    'mj-1': { title: 'Caja busca tripulación', text: 'Ayuda a 2 Brumigos del festival. ¡Cascos puestos!' },
    // The number in words: 384.400 here is 384,400 there
    'mj-2': { title: 'Un pequeño paso, y luego otro', text: 'Sal de paseo. La luna está aquí al lado, a casi cuatrocientos mil kilómetros.' },
    'mj-3': { title: 'Se aceptan rodillas temblorosas', text: 'Reconoce 3 emociones a la primera. Hasta los astronautas las tienen.' },
    'mj-4': { title: 'Nadie vuela sin copiloto', text: 'Haz 3 cosas con alguien que quieres. ¿Y quién cuida las galletas?' },
    'mj-5': { title: 'Mira quién vino con nosotros', text: 'Ayuda a 5 Brumigos del festival. Después, asómate a la ventana.' },
  },
  creatures: {
    // ------------------------------------------------------------ the cardboard rocket
    boxtimist: {
      // optimista + caja
      name: 'Optimicaja',
      moment: 'Nació diez minutos después de abrir el regalo grande. El regalo, en un rincón. Y todo el mundo, jugando con la caja.',
      mischief: 'Se sienta en el pasillo, dice "soy un cohete" y espera el despegue.',
      gift: 'Dice que querer es volar. Y con eso ya tienes medio cohete.',
      wish: 'Con un cojín adentro, el cohete ya tiene primera clase.',
      askTogether: '¿En qué se puede convertir una caja vacía?',
      trick: 'Vuelo de prueba',
    },
    cartonaut: {
      // cartón + astronauta
      name: 'Cartonauta',
      moment: 'Nació en el "tres, dos, uno... ¡cero!", cuando el colador era un casco y el sofá quedaba lejos, lejísimos, allá abajo.',
      mischief: 'Llama a la Tierra cada dos minutos. No pide la luna: pide galletas.',
      gift: 'Tiene un segundo asiento para tu adulto. Las rodillas van junto a las orejas.',
      wish: '¡Atención, Tierra! Una flor en la alfombra: ¡hay vida!',
      askTogether: '¿Dónde aterriza primero nuestro cohete?',
      trick: 'Del sofá a la luna',
    },
    // ------------------------------------------------------------ courage
    bravelly: {
      // valiente + gelatina
      name: 'Valientina',
      moment: 'Nació en la escalera del tobogán grande, de dos rodillas de gelatina que subieron de todos modos.',
      mischief: 'Se queda arriba y deja pasar a todo el mundo: a los gemelos, al bebé, a una hormiga.',
      gift: 'Sube temblando a tu lado. Temblor más temblor, igual a valor.',
      wish: 'La hormiga ya bajó. Dice que solo es viento, ¡y da risa!',
      askTogether: '¿Qué hiciste aunque te temblaban las rodillas?',
      trick: 'Tembleque valiente',
    },
    // ------------------------------------------------------------ looking up
    moonalong: {
      // luna + al lado
      name: 'Lunalado',
      moment: 'Nació de regreso a casa, cuando alguien gritó desde el asiento de atrás: "¡La luna nos está siguiendo!".',
      mischief: 'Sigue a todos los autos al mismo tiempo y se marea en las curvas.',
      gift: 'Te acompaña hasta la puerta, vayas por donde vayas.',
      wish: 'Deja la luz encendida, que la luna se está estacionando.',
      askTogether: '¿Qué ve la luna cuando nos mira desde allá arriba?',
      trick: 'Contigo a casa',
    },
  },
};
