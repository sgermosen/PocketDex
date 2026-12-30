/**
 * Festival 3 in Spanish.
 *
 * - Sayings that are meant twice: "para gustos, los colores", "dejar huella", "a manos llenas", "como el día y la noche".
 * - "marrón", not "café": understood everywhere, and nobody thinks of a cup.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'El Día de Todos los Colores',
  tagline: 'Ponte ropa vieja. Aquí nadie se queda mirando.',
  description: 'El día y la noche miden exactamente lo mismo, y en medio caben todos los colores. Vuelan puñados de color, las manos aterrizan en la pared y la ropa limpia dura dos minutos.',
  quests: {
    'cd-1': { title: 'Yo no fui', text: 'Ayuda a 2 Brumigos del festival. Hoy no se regaña a nadie.' },
    'cd-2': { title: 'Para gustos, los colores', text: 'Sal de paseo. ¿Encuentras algo de cada color?' },
    'cd-3': { title: 'A lavar los pinceles', text: 'Visita 3 pozos de los deseos. Si el agua se pone verde, es normal.' },
    'cd-4': { title: 'Un color en cada dedo', text: 'Dibuja 4 lazos, con el dedo que más te guste.' },
    'cd-5': { title: 'Nos vemos a mitad de camino', text: 'Ayuda a 5 Brumigos del festival. El día viene de un lado y la noche, del otro.' },
  },
  creatures: {
    // ------------------------------------------------------------ painted hands
    thumblot: {
      // pulgar + garabato
      name: 'Pulgarabato',
      moment: 'Nació de un pulgar azul en una puerta blanquísima, mientras toda la familia decía: "Yo no fui".',
      mischief: 'Deja huella en todo lo que está limpio y luego señala al bebé.',
      gift: 'Dice "fui yo" y se ofrece a pintar también la otra puerta, para que hagan juego.',
      wish: 'Una huella azul en una piedra, dos ojitos: ¡un escarabajo!',
      askTogether: '¿Cuándo dijiste "yo no fui"... y sí fuiste?',
      trick: '¡Plaf! ¿Quién fue?',
    },
    handprince: {
      // príncipe + palma (de la mano)
      name: 'Principalma',
      moment: 'Nació el día en que volvieron a pintar la pared de blanco. Toda, menos una manita.',
      mischief: 'Lleva los cinco dedos de corona y choca los cinco con todo el mundo. Con el cactus, solo una vez.',
      gift: 'Se queda así de pequeñito, como tu mano aquel día.',
      wish: '¡El cactus tiene una flor! Esta vez, solo de lejitos.',
      askTogether: '¿Qué hacen mejor las manos pequeñas que las grandes?',
      trick: 'A manos llenas',
    },
    // ------------------------------------------------------------ one more colour
    brownbow: {
      // marrón + arcoíris
      name: 'Marroniris',
      moment: 'Nació cuando alguien mezcló todos los colores para hacer el más bonito del mundo. Salió marrón.',
      mischief: 'Mira tu dibujo un buen rato y dice: "Le falta un colorcito".',
      gift: 'Sabe quién más es marrón: el chocolate, los ositos de peluche y la tierra donde nacen todas las flores.',
      wish: '¿Marrón? ¡En la pastelería a eso lo llaman chocolate!',
      askTogether: '¿Cuál es la mejor cosa marrón del mundo?',
      trick: 'Arcoíris por dentro',
    },
    // ------------------------------------------------------------ day equals night
    noonight: {
      // noche + día
      name: 'Nochedía',
      moment: 'Nació el día en que la luz y la oscuridad comparten el cielo como una manta y, por una vez, nadie se queda con los pies al aire.',
      mischief: 'Una mitad duerme y la otra canta. Luego cambian. Son como el día y la noche.',
      gift: 'Guarda todos los colores en la rayita donde el día le da la mano a la noche.',
      wish: 'Para una mitad, lamparita. Para la otra, lentes de sol.',
      askTogether: '¿Quién es el gallo madrugador de la familia? ¿Y el búho trasnochador?',
      trick: 'Con un ojo abierto',
    },
  },
};
