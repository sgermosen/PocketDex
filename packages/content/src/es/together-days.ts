/** Festival 5 in Spanish. */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Días de Estar Juntos',
  tagline: 'Aquí cabe toda tu gente',
  description: 'Mesas largas, historias viejas y otra foto, por si acaso. Dos semanas para abuelas, hermanitos, tíos, vecinas y toda la gente a la que llamas familia.',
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
      // America says "queso", Spain says "patata": this family comes from both sides
      moment: 'Nació cuando media familia dijo "queso", la otra media dijo "patata" y todo el mundo salió con los ojos cerrados.',
      mischief: 'Cuenta hasta tres y cierra los ojos en el dos y medio.',
      gift: 'Espera un segundo más, porque la mejor foto es la risa que viene después.',
      askTogether: '¿Qué gritamos en la foto en vez de "queso"?',
      trick: '¡Flash!',
    },
    allofuss: {
      moment: 'Nació de la foto torcida, esa que tiene un dedo en la esquina. Es la única en la que salimos todos.',
      mischief: 'En cuanto alguien lo endereza, se vuelve a torcer.',
      gift: 'Guarda un marquito vacío para quien llegue después.',
      askTogether: '¿Quién no puede faltar en nuestra foto?',
      trick: '¡Cabemos todos!',
    },
    // ------------------------------------------------------------ somebody far away
    grandear: {
      moment: 'Nació el domingo en que el abuelo se puso la videollamada en la oreja, y le contamos todo lo de la escuela a una oreja gigante.',
      mischief: 'Pregunta "¿me oyes?" once veces y luego te muestra el techo.',
      gift: 'Escucha entera la historia del dinosaurio y luego dice: "Cuéntamela otra vez".',
      askTogether: '¿A quién que vive lejos te gustaría llamar hoy?',
      trick: 'Todo oídos',
    },
    // ------------------------------------------------------------ the big hug
    hugloo: {
      moment: 'Nació en medio de un abrazo de toda la familia, ahí donde la persona más pequeña solo ve suéteres.',
      mischief: 'Se le hacen nudo las mangas y ya no sabe de quién es cada brazo.',
      gift: 'Primero pregunta. Después abraza. Y nunca suelta antes que tú.',
      askTogether: '¿Cómo te gustan los abrazos: largos, cortos, apretados... o mejor un saludo con la mano?',
      // manos a la obra: let us get to work
      trick: '¡Mangas a la obra!',
    },
  },
};
