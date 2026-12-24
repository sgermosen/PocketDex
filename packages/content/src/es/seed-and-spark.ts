/** Festival 4 in Spanish. */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Semilla y Chispa',
  tagline: 'Siémbralo, arréglalo, inténtalo otra vez',
  description: 'Hay una maceta en cada ventana y la caja de herramientas está abierta. Tres semanas para lo que todavía no está listo y para lo que no está roto para siempre.',
  quests: {
    'ss-1': { title: '¿Y a ti quién te plantó?', text: 'Sal de paseo y busca una planta que nadie plantó.' },
    'ss-2': { title: 'Migas para las lombrices', text: 'Dales 5 golosinas a tus Brumigos. Las lombrices dan las gracias.' },
    'ss-3': { title: 'Todavía no. Todavía no. ¡Ya!', text: 'Abre una semilla de sueño. Crece mientras caminas y cuentas cosas.' },
    'ss-4': { title: 'Como nuevo. Bueno, casi.', text: 'Sube de nivel a tus Brumigos 3 veces. Poco a poco, como quien aprieta un tornillo.' },
    'ss-5': { title: 'La taza que goteaba', text: 'Ayuda a 5 Brumigos del festival. Después, trae un poquito de agua.' },
  },
  creatures: {
    // ------------------------------------------------------------ the bean on the windowsill
    // Never name the bean: frijol, poroto, habichuela, caraota, judía... every country has its own word
    beanwhile: {
      // "entre algodones": the bean of every school, and somebody who is pampered
      moment: 'Nació entre algodones, en un vasito de yogur junto a la ventana, después del noveno "¿ya creció?" de la mañana.',
      mischief: 'Solo crece cuando nadie mira. Y se asoma para asegurarse.',
      gift: 'Espera a que casi te olvides, y entonces... ¡una hojita!',
      askTogether: '¿Qué es lo que más te cuesta esperar?',
      trick: '¿Me están mirando?',
    },
    beanormous: {
      moment: 'Nació el día en que la planta llegó al balcón de arriba, y del balcón de arriba bajó un plato de sopa.',
      mischief: 'Se asoma a cada cocina por la que pasa y pregunta: "¿Qué hay de cenar?".',
      gift: 'Sube sal, baja azúcar y lleva chismes en las dos direcciones.',
      askTogether: '¿Quiénes son nuestros vecinos y qué les podríamos llevar?',
      // what everybody says at the door of a lift
      trick: '¿Sube? ¡Sube!',
    },
    // ------------------------------------------------------------ mending
    wobbolt: {
      moment: 'Nació justo cuando la tostadora volvió a funcionar... y en la mesa todavía quedaba un tornillo.',
      // "te falta un tornillo": you have a screw loose
      mischief: 'Rueda por la mesa, se cae y dice: "Yo no sobro. A alguien le falta un tornillo".',
      gift: 'Aparece años después, justo cuando una silla empieza a bailar.',
      askTogether: '¿Qué desarmaste una vez solo para ver cómo era por dentro?',
      trick: 'Vueltita a la derecha',
    },
    // ------------------------------------------------------------ saving
    mendelion: {
      moment: 'Nació cuando la taza buena se rompió y alguien la pegó con paciencia. Goteaba, así que se hizo maceta.',
      mischief: 'Dice que las grietas son un diseño. Muy moderno. Y las pone mirando a la pared.',
      gift: 'Por la grieta le sale su mejor flor: un diente de león.',
      askTogether: '¿Qué hay roto en casa y en qué se podría convertir?',
      trick: 'Sopla y pide un deseo',
    },
  },
};
