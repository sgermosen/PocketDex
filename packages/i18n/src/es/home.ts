/** Spanish texts for the globe, the screen where a family is while it walks. */
import type { home as source } from '../en/home.ts';
import type { Translation } from '../types.ts';

export const home = {
  asleep: {
    hello: 'Shhh, aquí adentro todo el mundo duerme. ¿Despertamos el farol y salimos a caminar?',
    fullDay: 'Fue un día completo. ¡Buenas noches!',
    go: '¡A caminar!',
    garden: 'Al jardín',
  },
  walk: {
    daylight: {
      much: 'Queda mucha luz de día',
      half: 'Queda la mitad de la luz del día',
      little: 'Queda poca luz de día',
    },
    live: 'El mapa en vivo está encendido',
    campfire: 'A la fogata',
    goHome: '¿Volvemos a casa? La luz viene con nosotros.',
  },
  near: {
    somebody: 'Hay alguien ahí',
    away: 'a unos {distance}',
    here: 'justo a tu lado',
    hello: 'Saludar',
    closer: 'Unos pasos más cerca',
    goThere: 'Ir hasta allá',
    nobody: 'Camina un poquito. Siempre aparece alguien.',
    wander: 'Pasear un poco',
    standStill: 'Primero nos paramos. Luego jugamos.',
    trail: '{name} espera {distance} más adelante',
  },
  well: {
    title: 'Un pozo de los deseos',
    open: 'Abrir el pozo',
    // Not "a las {time}": at one o'clock it is "a la una"
    rests: 'Se está llenando. Próximo deseo: {time}',
    found: '¡Mira lo que salió!',
  },
  ways: {
    title: '¿Cómo caminamos?',
    steps: 'El teléfono cuenta tus pasos. No sabe dónde estás.',
    gps: 'El mapa te sigue por tus calles de verdad. El lugar donde estás no sale de este teléfono.',
    stroll: 'Toca el mapa y tu Guardafarol camina. Para días de lluvia.',
    locked: 'Un adulto puede activarlo',
  },
  trouble: {
    tooFast: 'Esperamos hasta que vuelvas a caminar. Nunca juegues al volante ni en bicicleta.',
    outside: 'Aquí termina nuestro globo. ¿Damos la vuelta?',
    asking: 'El teléfono pregunta si puedo sentir tus pasos.',
    denied: 'No puedo sentir tus pasos.',
    place: {
      asking: 'El teléfono pregunta si el mapa puede ver dónde estamos.',
      denied: 'El mapa no puede ver dónde estamos.',
    },
    askAgain: 'Preguntar otra vez',
    phoneSettings: 'Ajustes del teléfono',
    noMap: 'Todavía no tenemos calles aquí en el mapa. Así que contamos pasos.',
    countSteps: 'Contar pasos',
    weak: 'No veo bien el cielo.',
    dusk: 'Pronto será de noche. ¿Volvemos a casa?',
  },
  sunset: {
    home: 'Hora de volver a casa. La luz viene con nosotros.',
    more: '15 minutos más',
  },
  tip: 'El mapa es un dibujo, no una guía. Elige un camino seguro: hay amigos por todas partes.',
  side: {
    quests: 'Misiones',
    bag: 'Bolsa',
    letter: 'Una carta para tu adulto',
  },
} as const satisfies Translation<typeof source>;
