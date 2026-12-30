/**
 * Festival 5 in Spanish.
 *
 * - Sayings, some of them bent: "en un abrir y cerrar de ojos", "árbol que nace torcido, jamás su tronco endereza", "le entra
 *   por un oído" (and does not come out of the other one), "manos a la obra". Change the sentence and the joke is gone.
 * - For a photo, America says "queso" and Spain says "patata". This family comes from both sides.
 * - "Mesa larga" is what a family needs when everybody comes. The name needs no "juntos", which leaves out two girls.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Días de Mesa Larga',
  tagline: 'Aquí cabe toda tu gente',
  description: 'Sillas prestadas, historias viejas y la última foto. Bueno, una más. Dos semanas para abuelas, hermanitos, tíos, vecinas y toda la gente a la que llamas familia.',
  quests: {
    'td-1': { title: '¡Júntense más, que no caben!', text: 'Haz 2 cosas con alguien que quieres. Siempre hay quien cierra los ojos, y no pasa nada.' },
    'td-2': { title: 'Manda quien va más despacio', text: 'Sal de paseo, bien despacito. Hay tiempo para cada caracol.' },
    'td-3': { title: 'Come, come, que se enfría', text: 'Dales 6 golosinas a tus Brumigos. De aquí nadie se va con hambre.' },
    'td-4': { title: 'Tamaño familiar', text: 'Llena 2 corazones. Son de los que se estiran.' },
    'td-5': { title: 'En medio del abrazo', text: 'Ayuda a 4 Brumigos del festival. Después pasa, que aquí está calentito.' },
  },
  creatures: {
    // ------------------------------------------------------------ the family photo
    snapshut: {
      // parpadear + foto
      name: 'Parpafoto',
      moment: 'Nació en un abrir y cerrar de ojos. Media familia dijo "queso", la otra media dijo "patata", y la foto salió justo en el "cerrar".',
      mischief: 'Cuenta hasta tres y cierra los ojos en el dos y medio.',
      gift: 'Espera un segundo más, porque la mejor foto es la risa que viene después.',
      wish: 'El viento hizo los peinados. ¿Quién va a mirar los ojos?',
      askTogether: '¿Qué gritamos en la foto en vez de "queso"?',
      trick: 'Uno, dos y... ¡flash!',
    },
    allofuss: {
      // foto + torcida
      name: 'Fotorcida',
      moment: 'Nació de la foto torcida, esa que tiene un dedo en la esquina. Es la única en la que sale toda la familia.',
      mischief: 'Lo enderezan y se vuelve a torcer. Foto que nace torcida, jamás se endereza.',
      gift: 'Guarda un marquito vacío para quien llegue después.',
      wish: '¡Cabeza con cabeza! Si nos ladeamos, la foto está derecha.',
      askTogether: '¿Quién no puede faltar en nuestra foto?',
      trick: '¡Cabe todo el mundo!',
    },
    // ------------------------------------------------------------ somebody far away
    grandear: {
      // oreja + abuelo
      name: 'Orejabuelo',
      moment: 'Nació el domingo en que el abuelo se puso la videollamada en la oreja, y le contamos todo lo de la escuela a una oreja gigante.',
      mischief: 'Pregunta "¿me oyes?" once veces y luego te muestra el techo.',
      gift: 'La historia del dinosaurio le entra por un oído... y ahí se queda. Después la pide otra vez.',
      wish: '¡Qué linda lámpara, abuelo! Ahora muéstranos tu cara.',
      askTogether: '¿A quién te gustaría llamar hoy, aunque viva lejísimos?',
      trick: 'Todo oídos',
    },
    // ------------------------------------------------------------ the big hug
    hugloo: {
      // abrigo + iglú, with an abrazo inside
      name: 'Abriglú',
      moment: 'Nació en medio de un abrazo de toda la familia, ahí donde la persona más pequeña solo ve suéteres.',
      mischief: 'Se le hacen nudo las mangas y ya no sabe de quién es cada brazo.',
      gift: 'Primero pregunta. Después abraza. Y nunca suelta antes que tú.',
      wish: '¡Cuántos suéteres en un abrazo! Hasta saltan chispitas.',
      askTogether: '¿Cómo te gustan los abrazos: largos, cortos, apretados... o mejor un saludo con la mano?',
      trick: '¡Mangas a la obra!',
    },
  },
};
