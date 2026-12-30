/**
 * Festival 12 in Spanish.
 *
 * - We never ask a child to keep a secret: a good deed is done "sin firma" and whistling.
 * - The week lasts two weeks, from 10 to 24 November (`window` in ../festivals/kindness-week.ts). That is now a joke: it is that
 *   kind. Whoever changes the dates changes the sentence, too.
 * - "Capa" is a cape and a ply: "doble capa" stands on toilet paper and suits a hero. "Buen ojo": a good eye, and a kind one.
 * - Caperoll (capa, rollo) and Ascensorry (ascensor) work by themselves.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'La Semana Amable',
  tagline: 'Haz algo bonito y sal silbando',
  description: 'Alguien barrió la escalera, alguien dejó galletas en la puerta y toda la calle pregunta quién fue. Una semana de favores sin firma, tan amable que dura dos.',
  quests: {
    'kw-1': { title: 'Un deseo de regalo', text: 'Visita 3 pozos de los deseos y pide algo bonito para otra persona. ¡Qué cara va a poner!' },
    'kw-2': { title: 'Habrá sido el viento', text: 'Ayuda a 6 Brumigos. Dicen que fue el viento. ¡Qué viento tan amable!' },
    'kw-3': { title: 'Alguien lo está buscando', text: 'Sal de paseo. Si ves un guante perdido, cuélgalo en una reja para que lo encuentren.' },
    'kw-4': { title: 'Dos bajo el mismo paraguas', text: 'Haz 4 cosas con alguien que quieres. Cambien de lado: los hombros se mojan por turnos.' },
    'kw-5': { title: 'Llueve, pero encima de ti no', text: 'Ayuda a 5 Brumigos del festival. Después mira quién camina a tu lado.' },
  },
  creatures: {
    // ------------------------------------------------------------ quiet favours
    caperoll: {
      moment: 'Nació cuando alguien cambió el rollo de papel higiénico y ni siquiera presumió. Hasta el día de hoy no sabemos quién fue.',
      mischief: 'Corre por toda la casa con su capa blanca. Cuanto más larga la capa, más chiquito el héroe.',
      gift: 'Aparece justo cuando una voz grita desde el baño: "¡No hay papeeel!".',
      wish: 'Un himno para quien cambió el rollo. ¡Qué orejas tan rojas!',
      askTogether: '¿A quién podríamos darle hoy una sorpresa bonita?',
      trick: 'Ventisca de doble capa',
    },
    kindspector: {
      // bondad + detective
      name: 'Bondetective',
      moment: 'Nació el día en que el rollo vacío se volvió telescopio y descubrió, a lo lejos, seis paquetes y solo dos manos.',
      mischief: 'Se esconde detrás de un poste y, en cuanto ve un favor, grita: "¡Ajá!".',
      gift: 'Ve qué paquete está a punto de caerse, y ya lo tiene bien agarrado.',
      wish: '¿Quién lavó los platos? ¡Ajá! ¡Esas mangas están mojadas!',
      askTogether: '¿Qué favor te hicieron sin decírtelo, y cómo te diste cuenta?',
      trick: '¡Qué buen ojo!',
    },
    // ------------------------------------------------------------ holding the door
    ascensorry: {
      moment: 'Nació en el ascensor, cuando alguien muy amable quiso abrirle la puerta a la vecina... y apretó el botón de cerrar.',
      mischief: 'Se cierra leeento, leeento, mientras la vecina y tú se miran con cara de "perdón".',
      gift: 'Vuelve a bajar, abre de par en par y dice: "¿Lo intentamos otra vez?".',
      wish: 'Mira las lucecitas: 3... 2... 1... ¡Volvió por la vecina!',
      askTogether: '¿Cuándo quisiste ayudar y todo salió al revés?',
      trick: 'Perdón, piso equivocado',
    },
    // ------------------------------------------------------------ sharing the umbrella
    shelterella: {
      // paraguas + Cenicienta
      name: 'Paraguicienta',
      moment: 'Nació debajo de un paraguas para una sola persona. Eran dos, con un hombro mojado cada una.',
      mischief: 'Camina despacito a propósito, para que la lluvia dure un poco más.',
      gift: 'Se inclina hacia la persona más pequeña y dice: "No te preocupes, que de mi lado casi no llueve".',
      wish: '¿Una manta para dos? "Toda tuya, casi no tengo frío".',
      askTogether: '¿Quién más cabe bajo nuestro paraguas si nos apretamos?',
      trick: 'Un paso grande, dos chiquitos',
    },
  },
};
