/**
 * Festival 2 in Spanish. Two jokes hang on one word each, so do not smooth them: "papelón" is a big piece of paper and a
 * big embarrassment, and "lo siento" (I am sorry) sits right next to "siéntate" (sit down), which saves the "sit a bit".
 */
import type { FestivalText } from '../translate.ts';

export const festival: FestivalText = {
  name: 'Faroles de la Amistad',
  tagline: 'Para amigos de toda la vida, amigos desde ayer y amigos que hoy no se hablan',
  description: 'Los farolitos de papel se mecen de balcón en balcón, y en cada bolsillo se esconde una notita doblada. Tres semanas para preguntar, para contestar y para ver quién pide perdón primero.',
  quests: {
    'lf-1': { title: 'Una notita muy corta', text: 'Dibuja 2 lazos en forma de corazón. Un corazón lo dice casi todo.' },
    'lf-2': { title: 'Se entrega en persona', text: 'Sal de paseo. Las mejores notitas viajan a pie.' },
    'lf-3': { title: '¿Y tú qué necesitas?', text: 'Encuentra la debilidad 3 veces. Preguntar no es trampa.' },
    'lf-4': { title: 'Tú primero. No, tú.', text: 'Haz 4 cosas con alguien que quieres. ¿Quién empieza?' },
    'lf-5': { title: '¿Me haces un lugarcito?', text: 'Ayuda a 5 Brumigos del festival. Después, siéntate un ratito.' },
  },
  creatures: {
    // ------------------------------------------------------------ the friendship note
    crumplet: {
      // arruga + papel
      name: 'Arrugapel',
      moment: 'Nació en la papelera. Era el cuarto intento de una notita muy corta: "¿Quieres que seamos amigos?".',
      mischief: 'Se alisa, se lee, se sonroja y... ¡zas! Otra vez pura arruga.',
      gift: 'Te da valor para entregar la notita, con arrugas y todo.',
      wish: 'Hecha avioncito, la notita se entrega sola. ¡Fiu!',
      askTogether: '¿Cómo se hacen los amigos?',
      trick: '¡Qué papelón!',
    },
    glowrinkle: {
      // arruga + farol
      name: 'Arrugarol',
      moment: 'Nació la tarde en que llegó la respuesta: "¡Sí! ¡Pensé que nunca me lo ibas a preguntar!". Y la notita se volvió farol.',
      mischief: 'Le lee la respuesta en voz alta a toda la calle. Dos veces. Con mucho sentimiento.',
      gift: 'Donde más se arrugó, más brilla.',
      wish: 'Dos veces la leyó. ¡A la tercera, la calle entera la canta!',
      askTogether: '¿Qué es lo más bonito que te han dicho tus amigos?',
      trick: 'Flota, farolito',
    },
    // ------------------------------------------------------------ the quarrel
    sorrito: {
      // lo siento + taco. "Sorrito" is heard as "zorrito", a little fox.
      name: 'Losientaco',
      moment: 'Nació de un "lo siento" envuelto en tres excusas, dos suspiros y un "¡pero tú empezaste!".',
      mischief: 'Le pide perdón al suelo, a la puerta y al refrigerador. A todo el mundo menos a ti.',
      gift: 'Se va desenrollando hasta que solo queda la palabrita calentita del centro.',
      wish: 'Una flor también dice "lo siento". ¡Y sin ningún "pero"!',
      askTogether: '¿Cómo se pide perdón sin palabras?',
      trick: 'Echar humito',
    },
    // ------------------------------------------------------------ making up
    sitabit: {
      moment: 'Nació en un banco frío del parque, cuando alguien que seguía de mal humor se hizo a un ladito. Un ladito nada más. Fue suficiente.',
      mischief: 'Se sienta al sol con escarcha en las rodillas y dice que está mejor a solas.',
      gift: 'No le sale decir "lo siento", pero dice "siéntate". Caben dos. El enojo se queda de pie.',
      wish: 'Al sube y baja no se juega a solas. ¡Siéntate!',
      askTogether: '¿Dónde hablamos mejor tú y yo?',
      trick: 'Rompehielos',
    },
  },
};
