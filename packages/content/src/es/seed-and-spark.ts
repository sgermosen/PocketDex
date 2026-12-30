/**
 * Festival 4 in Spanish.
 *
 * - Sayings that are meant twice: "entre algodones" (the bean of every school, and somebody pampered), "irse por las ramas"
 *   (to ramble), "le falta un tornillo" (has a screw loose), "otra vuelta de tuerca" (one more twist). The crack bends
 *   "no hay mal que por bien no venga", and what comes out of it is "un diente" (a new tooth!) "de león" (a dandelion).
 * - Never name the bean: frijol, poroto, habichuela, caraota, judía... every country has its own word.
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Semilla y Chispa',
  tagline: 'Siémbralo, arréglalo, inténtalo otra vez',
  description: 'Hay una maceta en cada ventana y la caja de herramientas está abierta. Tres semanas para lo que todavía no está listo y para lo que no está roto para siempre.',
  quests: {
    'ss-1': { title: '¿Y a ti quién te plantó?', text: 'Sal de paseo y busca una planta que nadie plantó.' },
    'ss-2': { title: 'Migas para las lombrices', text: 'Dales 5 golosinas a tus Brumigos. Lo que se caiga al suelo ya tiene dueñas.' },
    'ss-3': { title: 'Todavía no. Todavía no. ¡Ya!', text: 'Abre una semilla de sueño. Crece mientras caminas y cuentas cosas.' },
    'ss-4': { title: 'Como nuevo. Bueno, casi.', text: 'Sube de nivel a tus Brumigos 3 veces. Poco a poco, como quien aprieta un tornillo.' },
    'ss-5': { title: 'La taza que goteaba', text: 'Ayuda a 5 Brumigos del festival. Después, trae un poquito de agua.' },
  },
  creatures: {
    // ------------------------------------------------------------ the bean on the windowsill
    beanwhile: {
      // germinar + minuto
      name: 'Germinuto',
      moment: 'Nació entre algodones, en un vasito de yogur junto a la ventana, después del noveno "¿ya creció?" de la mañana.',
      mischief: 'Solo crece cuando nadie mira. Y se asoma para asegurarse.',
      gift: 'Espera a que casi te olvides, y entonces... ¡una hojita!',
      wish: 'Cierra los ojos y cuenta hasta diez. ¡Sin mirar, que crece!',
      askTogether: '¿Qué es lo que más te cuesta esperar?',
      trick: '¿Me están mirando?',
    },
    beanormous: {
      // germinar + enorme
      name: 'Germinorme',
      moment: 'Nació el día en que la planta llegó al balcón de arriba, y del balcón de arriba bajó un plato de sopa.',
      mischief: 'Se asoma a cada cocina por la que pasa y pregunta: "¿Qué hay de cenar?".',
      gift: 'Sube sal, baja azúcar y, cuando cuenta un chisme, se va por las ramas.',
      wish: 'El lunes bajó el azúcar. El martes subió un pastel.',
      askTogether: '¿Quién vive más cerca de nuestra casa, y qué le podríamos llevar?',
      trick: '¿Sube? ¡Sube!',
    },
    // ------------------------------------------------------------ mending
    wobbolt: {
      moment: 'Nació cuando la tostadora por fin volvió a funcionar... y en la mesa todavía quedaba un tornillo.',
      mischief: 'Rueda por la mesa, se cae y dice: "Yo no sobro. A alguien le falta un tornillo".',
      gift: 'Aparece años después, justo cuando una silla empieza a bailar.',
      wish: '¡El juego de las sillas! Ya sabe cuál de todas va a bailar.',
      askTogether: '¿Qué desarmaste una vez solo para ver cómo era por dentro?',
      trick: 'Otra vuelta de tuerca',
    },
    // ------------------------------------------------------------ saving
    mendelion: {
      // remendar + (diente de) león
      name: 'Remendaleón',
      moment: 'Nació cuando la taza buena se rompió y alguien la pegó con paciencia. Goteaba, así que se hizo maceta.',
      mischief: 'Dice que las grietas son un diseño. Muy moderno. Y las pone mirando a la pared.',
      gift: 'No hay grieta que por bien no venga: por ahí le salió un diente... ¡de león!',
      wish: 'Dale la vuelta hacia el sol: la grieta es su mejor perfil.',
      askTogether: '¿Qué se rompió en casa, y en qué lo podríamos convertir?',
      trick: 'Sopla y pide un deseo',
    },
  },
};
