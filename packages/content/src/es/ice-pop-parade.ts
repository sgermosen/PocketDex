/**
 * Festival 8 in Spanish.
 *
 * - An ice lolly has another name in every country: paleta, polo, helado de agua... So it is "helado" everywhere here, and the
 *   description makes a joke of the others. One of them, "palito", is rude in some places and stays out.
 * - The drinking straw is worse: ten names, and one of them is rude in several countries. So nobody asks for a straw here,
 *   there is rainbow soup instead, and the legend has "sorber" (to slurp) in its name.
 * - "Saber" is to taste and to know. "Echar humo" is to steam with anger, which is where a water balloon is needed most.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'El Desfile de los Helados',
  tagline: 'Derretido también es un sabor',
  description: 'Todo gotea, todo se pega y a nadie le importa. Llámalo paleta, polo o helado de agua: se derrite igual. Y donde ahora es invierno, se come con guantes.',
  quests: {
    // "Vete por la sombrita" is how grandmothers say goodbye: take care
    'pp-1': { title: 'Por la sombrita', text: 'Sal de paseo. ¿Calor? Por la sombra. ¿Frío? Por el sol.' },
    'pp-2': { title: 'Es que goteaba', text: 'Dales 5 golosinas a tus Brumigos. Las derretidas también cuentan.' },
    'pp-3': { title: 'De aquí nadie sale seco', text: 'Visita 3 pozos de los deseos. Llena los globos de agua y escóndete detrás de tu adulto.' },
    'pp-4': { title: '¡A sacar la lengua!', text: 'Haz 3 cosas con alguien que quieres. Después, lenguas afuera: ¿cuál es la más azul?' },
    'pp-5': { title: 'Hoy hay sopa de arcoíris', text: 'Ayuda a 5 Brumigos del festival. En la caja de los helados hay algo, y está tarareando.' },
  },
  creatures: {
    // ------------------------------------------------------------ the blue one
    azulolly: {
      moment: 'Nació en el puesto de helados, cuando alguien miró los veinte sabores, uno por uno, con toda la fila esperando, y dijo: "Azul".',
      mischief: 'Busca su fruta en todos los jardines. No es el arándano: solo es azul por fuera. Ya mordió noventa.',
      gift: 'Sabe exactamente a azul. Cómo lo hace, nadie lo sabe.',
      wish: 'Soñó con un arándano... ¡que también era azul por adentro!',
      askTogether: '¿A qué sabe el azul? ¿Y a qué sabe el lunes?',
      // Lorca, known by heart: "Verde que te quiero verde"
      trick: 'Azul que te quiero azul',
    },
    rainblep: {
      // arcoíris + ¡blep!
      name: 'Arcoblep',
      moment: 'Nació después de los helados, frente al espejo del baño: cinco lenguas, cinco colores. La más larga, la de la abuela.',
      mischief: 'Te pide el helado "solo para probar" y te devuelve la servilleta. Es que goteaba.',
      gift: 'Desenrolla la lengua como una alfombra para una reina, y hasta la gente más seria le contesta: "¡Blep!".',
      wish: 'Concierto en blep mayor. ¡A la batuta, la abuela!',
      askTogether: '¿Qué sabe hacer tu lengua? ¿Se enrolla? ¿Llega hasta la nariz?',
      trick: '¡Todo el mundo, blep!',
    },
    // ------------------------------------------------------------ the water balloon
    wettermelon: {
      // sandía + agua
      name: 'Sandiagua',
      moment: 'Nació de una hora llenando globos de agua y un minuto lanzándolos. ¡Pero qué minuto!',
      mischief: 'Se esconde entre las sandías del mercado. Nadie le avisó que a las sandías se les hace "toc, toc".',
      gift: 'Cae justo donde más calor hace: entre dos personas que ya echan humo.',
      wish: 'Dos personas echando humo, un poco de hielo... ¡pssssss!',
      askTogether: '¿Qué te gusta más: salpicar o que te salpiquen?',
      trick: 'Toc, toc... ¡splash!',
    },
    // ------------------------------------------------------------ melted, and still good
    sipphony: {
      // sorbete (a sherbet here, a drinking straw there) + tuba
      name: 'Sorbetuba',
      moment: 'Nació el día en que los helados llegaron derretidos al picnic, y alguien dijo: "No pasa nada. Hoy hay sopa de arcoíris".',
      mischief: 'Sorbe la última gota como quien toca la tuba. El parque entero se queda mirando.',
      // the saying is "nunca es tarde si la dicha es buena"
      gift: 'Siempre le queda un sorbo para quien llega tarde. Nunca es tarde si la sopa es buena.',
      wish: '¡Flores al escenario! ¡Qué solo, qué sorbo, qué última gota!',
      askTogether: '¿Qué cosa es mejor derretida?',
      // B flat is the key of a real tuba
      trick: 'Burbujas en si bemol',
    },
  },
};
