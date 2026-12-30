/** Spanish texts for the handshake and the campfire. */
import type { outing as source } from '../en/outing.ts';
import type { Translation } from '../types.ts';

export const outing = {
  handshake: {
    both: 'Zzz... Dos pulgares, por favor. Uno grande y uno chiquito.',
    one: '¡Oh, un pulgar calentito! ¿Dónde está el otro?',
    warm: 'Mmm... qué calorcito...',
    again: 'Todavía tengo sueño... Hacen falta tres latidos.',
    awake: '¡Ya desperté! ¡Vamos!',
    awakeAlone: 'Entonces, tú y yo. ¡La vista arriba! La luz la llevo yo.',
    big: 'Pulgar grande',
    small: 'Pulgar chiquito',
    beats: 'Latido {have} de {need}',
    alone: 'Hoy camino por mi cuenta',
    weather: '¿Cómo está el tiempo? Con mucho calor, hielo o tormenta, hoy jugamos en casa.',
    evening: {
      soon: 'El sol se pone pronto. ¿Hoy solo una vuelta corta?',
      dark: 'El sol duerme. Solo por calles con luz, y con algo que brille.',
    },
  },

  campfire: {
    steps: {
      title: 'Nuestros pasos',
      little: 'Hoy fue un paseo cortito. Los cortitos también cuentan.',
      elephant: { one: 'Tan largo como {count} elefante', other: 'Tan largo como {count} elefantes, trompa con cola' },
      bus: { one: 'Tan largo como {count} autobús', other: 'Tan largo como {count} autobuses en fila' },
      whale: { one: 'Tan largo como {count} ballena azul', other: 'Tan largo como {count} ballenas azules en fila' },
      pitch: { one: 'Tan largo como {count} cancha de fútbol', other: 'Tan largo como {count} canchas de fútbol' },
      giraffe: { one: 'Tan alto como {count} jirafa', other: 'Tan alto como {count} jirafas, una encima de otra' },
    },
    friends: {
      title: 'A quién conocimos',
      none: 'Hoy no se asomó nadie. Pero las nubes estaban bonitas.',
    },
    talk: {
      title: 'Para contarnos',
      atHome: 'Para contar en casa',
      done: 'Ya lo hablamos',
      after: 'Qué buena charla. {name} lo escuchó todo.',
    },
    ask: {
      funny: '¿Qué fue lo más gracioso que viste hoy?',
      window: '¿Por qué ventana te gustaría asomarte?',
      smell: '¿A qué olía el aire?',
      sound: '¿Qué sonido oíste más veces?',
      name: 'Si nuestra calle tuviera un nombre secreto, ¿cuál sería?',
      far: '¿Qué le enseñarías a alguien que viene de muy lejos?',
      smile: '¿Qué te hizo sonreír hoy?',
    },
    story: {
      title: 'Un cuento para esta noche',
      more: '¿Y después?',
    },
    thanks: {
      title: 'Gracias',
      together: 'Hoy cuidaron muy bien la luz entre los dos.',
      alone: 'Hoy cuidaste muy bien la luz.',
      trail: 'Paseo número {count} del Sendero Familiar',
    },
    night: {
      title: 'Buenas noches, teléfono.',
      text: 'La luz se queda contigo.',
    },
  },
} as const satisfies Translation<typeof source>;
