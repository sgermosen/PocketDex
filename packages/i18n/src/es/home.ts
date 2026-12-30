/** Spanish texts for the globe, the screen where a family is while it walks. */
import type { home as source } from '../en/home.ts';
import type { Translation } from '../types.ts';

export const home = {
  asleep: {
    hello: 'Shhh, todos duermen. ¿Despertamos el farol?',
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
    trailInMist: 'Te espera {distance} más adelante',
    there: '¡Ahí está!',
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
    locked: 'Un adulto puede activarlo.',
  },
  notHere: {
    ask: { title: '¿Hay aquí un lugar que no es seguro?', text: 'Un adulto puede hacer que nadie espere ahí.' },
    forget: { title: 'Olvidar mis lugares tranquilos', text: 'Entonces alguien puede volver a esperar ahí.' },
    forgotten: 'Alguien puede volver a esperar ahí.',
    title: '¿Quién espera ahí?',
    hint: 'Elige a quien está en ese lugar. Así ya nadie espera ahí.',
    where: 'a unos {distance}, {side}',
    side: { ahead: 'delante de ti', right: 'a la derecha', behind: 'detrás de ti', left: 'a la izquierda' },
    button: 'Que nadie espere aquí',
    nobody: { title: 'Nadie espera cerca', text: 'Así que nadie corre hacia allá. Cuando te acerques, mira otra vez.' },
    done: { title: 'Listo, en este teléfono', text: 'Cuéntanos también, y valdrá para todo el mundo.' },
    tell: 'Contarnos',
    back: 'Volver al paseo',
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
    askAgain: 'Probar otra vez',
    phoneSettings: 'Ajustes del teléfono',
    noMap: 'Todavía no tenemos calles aquí en el mapa. Así que contamos pasos.',
    countSteps: 'Contar pasos',
    weak: 'No veo bien el cielo.',
    dusk: 'Pronto será de noche. ¿Volvemos a casa?',
    battery: 'La batería tiene sueño. Guardamos lo que queda para llamar.',
    thread: 'Se soltó el hilo que te une a tu familia. Un adulto puede atarlo otra vez.',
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
