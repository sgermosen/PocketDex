/**
 * Festival 6 in Spanish.
 *
 * - "La luz larga" is the high beam of a car. The sun that stays up late is a joke for both halves of the world: where it goes to bed
 *   early, it is up on the other side.
 * - Half of our players have winter now: never write as if "here" were summer.
 * - Two bent proverbs: "por el humo se sabe dónde está el fuego" and "más vale tarde que nunca".
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'El Sol Trasnochador',
  tagline: 'Tardes largas de un lado, noches largas del otro y una fogata para todo el mundo',
  description: 'En una mitad del mundo el sol no quiere irse a la cama. En la otra se va tempranito. Y en todas partes alguien enciende una fogata y alguien más se acerca un poquito.',
  quests: {
    'll-1': { title: '¡Pero si todavía es de día!', text: 'Sal de paseo. Se puede ir en pijama.' },
    'll-2': { title: 'Fogata con vista al pozo', text: 'Visita 2 pozos de los deseos. Una buena fogata siempre tiene agua al lado.' },
    'll-3': { title: 'Había una vez una fogata', text: 'Haz 3 cosas con alguien que quieres. Contarse la vida también cuenta.' },
    'll-4': { title: 'Una más y nos vamos', text: 'Ayuda a 6 Brumigos. Y después, ahora sí, a casa.' },
    'll-5': { title: 'Viene alguien de piernas larguísimas', text: 'Ayuda a 5 Brumigos del festival. Guarda un lugar junto al fuego.' },
  },
  creatures: {
    // ------------------------------------------------------------ the bonfire
    puffollow: {
      // humo + sigo. Read aloud in Spanish, the end of "Puffollow" is a rude word.
      name: 'Humosigo',
      moment: 'Nació en la fogata, del humo que se cambia de lugar cada vez que te cambias tú.',
      mischief: 'Se sienta a tu lado. Te mueves. Se mueve. Cree que están jugando.',
      gift: 'Por el humo se sabe a quién quiere más. Es todo un honor. Cof, cof.',
      wish: 'El humo siempre sigue a quien canta. ¡Te toca, abuelo!',
      askTogether: '¿Qué te pasa siempre a ti y nunca a los demás?',
      trick: '¡Achís! Es el humo',
    },
    smellover: {
      // suéter + tufo (a strong smell)
      name: 'Suetufo',
      moment: 'Nació tres días después de la fogata, de un suéter con tanto olor a humo que se quedaba de pie solito.',
      mischief: 'Cada noche se escapa de la canasta de la ropa y duerme entre las camisas limpias.',
      gift: 'Acercas la nariz, respiras hondo... y vuelve la noche entera.',
      wish: 'La lavadora puede esperar. Todavía nos estamos abrazando.',
      askTogether: '¿Qué no quisieras lavar nunca, y por qué?',
      trick: 'Casi, casi limpio',
    },
    // ------------------------------------------------------------ late games in the street
    lamppostpone: {
      // farol + luego, the favourite word of every grown-up
      name: 'Faroluego',
      moment: 'Nació en la calle, donde la regla era "a casa cuando se enciendan los faroles". Por eso nadie miraba hacia arriba.',
      mischief: 'Se tapa la luz con las dos manos y susurra: "Más vale tarde que ahora".',
      gift: 'Te regala una ronda más. Después te alumbra el camino a casa.',
      wish: '¡La última ronda! Y después, la última última.',
      askTogether: '¿A qué jugarías hasta que se haga de noche?',
      trick: '¿Encendido? ¿Yo?',
    },
    // ------------------------------------------------------------ the longest and the shortest day
    solstilts: {
      // zancos + sol
      name: 'Zancosol',
      moment: 'Nació el día más largo del año, cuando el sol se subió a unos zancos para no irse a la cama.',
      mischief: 'Se asoma a tu ventana y dice: "¿A dormir? ¡Pero si todavía es de día!".',
      gift: 'El día más corto se baja de los zancos, se sienta junto al fuego y te hace compañía.',
      wish: 'Ya es de noche y la piedra sigue tibia. Ahí se sentó el sol.',
      askTogether: '¿Qué harías si hoy te regalaran una hora?',
      trick: '¡Cómo vuelan las horas!',
    },
  },
};
