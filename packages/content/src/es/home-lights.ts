/** Festival 1 in Spanish. The reference for every other Spanish festival file. */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Festival de las Luces de Casa',
  tagline: 'Una luz para quien todavía viene en camino',
  description: 'Velas, balcones, ventanas. Durante tres semanas los globos dan una luz más calentita, y siempre hay alguien a punto de llegar.',
  quests: {
    'hl-1': { title: 'Luz en la ventana', text: 'Sal de paseo y busca luces en las ventanas.' },
    'hl-2': { title: 'Paciencia, por favor', text: 'Ayuda a 2 Brumigos del festival.' },
    'hl-3': { title: 'A poner la mesa', text: 'Dales 6 golosinas a tus Brumigos.' },
    'hl-4': { title: 'Muchas manos a la obra', text: 'Haz 4 cosas con alguien que quieres.' },
    'hl-5': { title: 'Alguien toca a la puerta', text: 'Ayuda a 5 Brumigos del festival. ¿Quién será?' },
  },
  creatures: {
    // ------------------------------------------------------------ the string of lights
    knotlight: {
      // enredo + luz
      name: 'Enredaluz',
      moment: 'Nació en una caja, en enero, cuando guardaron las luces "bien ordenaditas".',
      mischief: 'Se hace un nudo nuevo cada vez que miras para otro lado.',
      gift: 'Se enciende lucecita a lucecita, cuando alguien le tiene paciencia.',
      wish: 'Hace un nudo, se lo deshaces. ¡Uno a uno, empate!',
      askTogether: '¿Qué nos sale mejor si lo hacemos despacio?',
      trick: '¡Adiós, nudos!',
    },
    tanglebright: {
      // enredo + lucero
      name: 'Enredalucero',
      moment: 'Nació cuando por fin colgaron las luces, bien torcidas, y todo el mundo dijo: "Déjalas así. Están perfectas".',
      mischief: 'Tiene una lucecita apagada. No quiere decir cuál.',
      gift: 'Se cuelga del balcón, y la calle entera mira hacia arriba.',
      wish: 'Donde falta una lucecita, una flor. ¡Parece hecho adrede!',
      askTogether: '¿Qué luces de nuestra calle te gustan más?',
      trick: 'Todas a la vez',
    },
    // ------------------------------------------------------------ the late guest
    latecomet: {
      // cometa + tarde, and "come tarde": the last one at the table
      name: 'Cometarde',
      moment: 'Nació de la visita que siempre llega al final, con nieve en el abrigo y un regalo sin nombre.',
      mischief: 'Escribe "¡ya estoy llegando!" desde la otra punta del cielo.',
      gift: 'Llega justo cuando la fiesta empieza a bostezar.',
      wish: 'Trae nieve en el abrigo. ¡De verdad ya estaba llegando!',
      askTogether: '¿Quién llega siempre tarde, y por qué se lo perdonamos?',
      trick: 'Llegada triunfal',
    },
    // ------------------------------------------------------------ the light that stays on
    hearthold: {
      // hogar + farol
      name: 'Hogarol',
      moment: 'Nació de la luz que se queda encendida para quien todavía viene en camino.',
      mischief: 'Pone un plato de más y espera junto a la puerta.',
      gift: 'Dice "donde comen dos, comen tres" y trae otra silla.',
      wish: '¿Quién sube cantando? ¡El plato no estaba de más!',
      askTogether: '¿A quién le dejarías una luz encendida?',
      trick: 'Pasa, pasa',
    },
  },
};
