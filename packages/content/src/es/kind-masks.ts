/**
 * Festival 11 in Spanish. These are also the days of the dead, and for some families the loss is recent. So there are people "we
 * miss" and stories to tell again, and nobody says more than that. Nothing is scary, and the soup is always warm.
 *
 * - The marigold is "cempasúchil", its name where the paths of petals come from. Elsewhere it is called after the dead: not here.
 *   The first one is "flores anaranjadas de cempasúchil", so that everybody sees them who does not know the word.
 * - The leaf is of green felt, as in the picture, sewn on at ten at night. The old hat is a beret there, so it is "la boina".
 * - "Otra vez sopa" is soup again, and what people sigh when anything comes back once too often.
 * - Costumato keeps its name: a child hears "costura" (sewing) and "tomate". Its coat is an "abrigo": not everybody says "anorak".
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'La Noche de las Máscaras Amables',
  tagline: 'Sé quien quieras. Eso sí: vuelve para la sopa.',
  description: 'La maestra es un gato, el gato es un tigre y alguien es un tomate. Hay flores anaranjadas de cempasúchil en la puerta, historias de la gente que extrañamos y sopa caliente para todo el mundo.',
  quests: {
    'km-1': { title: '¡Pero abrígate!', text: 'Sal de paseo. Sí, el abrigo va encima del disfraz. Sí, con gorro.' },
    'km-2': { title: 'Detrás de la máscara', text: 'Encuentra la debilidad 3 veces. Debajo del disfraz, todo el mundo tiene una.' },
    'km-3': { title: '¿Te acuerdas de...?', text: 'Haz 3 cosas con alguien que quieres. Empiecen por una vieja historia de alguien que quieren mucho.' },
    'km-4': { title: 'Aguja, hilo y diez de la noche', text: 'Sube de nivel a tus Brumigos 3 veces. Puntada a puntada, va saliendo un tomate.' },
    'km-5': { title: 'La boina de siempre', text: 'Ayuda a 5 Brumigos del festival. Junto a la puerta cuelga otra vez la boina.' },
  },
  creatures: {
    // ------------------------------------------------------------ the tomato
    costumato: {
      moment: 'Nació a la hora de dormir, de un "ah, se me olvidaba: mañana tengo que ser un tomate".',
      mischief: 'Necesita fieltro verde a las diez de la noche, con todas las tiendas cerradas.',
      gift: 'Demuestra que con una sábana roja, dos cojines y alguien que te quiere sale un tomate estupendo.',
      wish: 'Queda una luz encendida. ¡Cuánto quieren a este tomate!',
      askTogether: 'Si mañana tuvieras que ser una verdura, ¿cuál serías?',
      trick: 'Solo de frente, por favor',
    },
    tomanorak: {
      // tomate + abrigo, and what every grandmother calls after you: "¡toma, abrigo!"
      name: 'Tomabrigo',
      moment: 'Nació una noche fría, cuando el tomate tuvo que ponerse el abrigo y todo el mundo le preguntaba: "¿Y tú qué eres?".',
      mischief: 'Explica en cada puerta: "No soy un sofá. Soy un tomate con abrigo".',
      gift: 'Por una noche te deja ser otra persona. Y a casa vuelves siendo tú.',
      wish: '¿Viste alguna vez un sofá con una flor en la cabeza?',
      askTogether: 'Si nadie te reconociera durante un día, ¿qué harías?',
      trick: 'Sin abrigo... ¡y es un tomate!',
    },
    // ------------------------------------------------------------ soup
    ladleship: {
      // cucharón + baronesa. A dish and a baroness both have a "título".
      name: 'Cucharonesa',
      moment: 'Nació el cuarto día de sopa de calabaza, cuando alguien preguntó, con muchísima educación, si había otra cosa.',
      mischief: 'Cada noche se presenta con un título nuevo. Hoy es "la Sorpresa Dorada".',
      gift: 'Cada día sabe mejor. Dice que a la gente le pasa lo mismo.',
      wish: 'Que siga soñando. Mañana quiere llamarse pizza.',
      askTogether: '¿Cómo se llamaría una sopa hecha con todo lo que nos gusta?',
      trick: '¡Otra vez sopa!',
    },
    // ------------------------------------------------------------ remembering
    rememberet: {
      // boina + abuelo
      name: 'Boinabuelo',
      moment: 'Nació cuando la vieja boina del abuelo fue a parar a la cabeza más chiquita de la casa, y hubo risas y alguna lágrima, todo a la vez.',
      mischief: 'Se te resbala hasta los ojos y huele a caramelo de menta y a caja de herramientas.',
      gift: 'Vuelve a contar las historias de siempre, y por un ratito no falta nadie en la mesa.',
      wish: 'Tararea la canción del abuelo. La boina se sabe la letra.',
      askTogether: '¿Qué le copiaste a alguien que quieres: la risa, una frase, un bailecito?',
      trick: 'Camino de pétalos',
    },
  },
};
