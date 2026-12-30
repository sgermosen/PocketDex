/** Spanish texts for the room of the grown-ups. *Personas adultas, Informe, Reglas, Tienda familiar, Cuenta* stand in docs/legal/es. */
import type { parents as source } from '../en/parents.ts';
import type { Translation } from '../types.ts';

export const parents = {
  title: 'Personas adultas',
  last: { today: 'Último paseo: hoy', yesterday: 'Último paseo: ayer', day: 'Último paseo: el {day}' },

  news: {
    questions: { one: '{count} pregunta para ti', other: '{count} preguntas para ti' },
    questionsFrom: 'De {names}',
    letter: 'Abre nuestra carta, por favor',
    letterText: 'Con su enlace pueden empezar los niños, las amistades y las compras.',
    ending: 'Esta cuenta termina el {date}',
    endingText: 'Hasta entonces todo funciona, y puedes cambiar de idea.',
    expiredText: 'Toca aquí para conectarlo otra vez.',
  },

  today: {
    walk: 'Hoy: {numbers}',
    minutes: 'Hoy: {minutes} de paseo',
    none: 'Hoy no salió',
  },
  talks: { one: '{count} charla', other: '{count} charlas' },
  tonight: 'Una pregunta para esta noche',
  tonightIs: 'Una pregunta para esta noche: {question}',
  later: 'Los números llegan cuando vuelva la conexión.',
  older: 'Estos números son de antes. Los nuevos llegan cuando vuelva la conexión.',

  elsewhere: 'Todo lo demás está en tu propio teléfono.',
  door: {
    questions: { title: 'Preguntas', text: 'Lo que quieren hacer los niños.' },
    report: { title: 'Informe', text: 'Los últimos días en pocos números.' },
    reportToday: { title: 'Informe', text: 'El día de hoy en pocos números.' },
    rules: { title: 'Reglas', text: 'Minutos, descansos y más.' },
    rulesToRead: { title: 'Reglas', text: 'Para mirarlas. Se cambian en tu propio teléfono.' },
    globe: { title: 'Dónde está el globo', text: 'Su lugar y hasta dónde llega.' },
    phones: { title: 'Teléfonos', text: 'Trae otro teléfono a la familia.' },
    store: { title: 'Tienda familiar', text: 'Precios reales y tu límite del mes.' },
    account: { title: 'Cuenta', text: 'Niños, teléfonos, cerrar sesión.' },
    accountOfChild: { title: 'Cuenta', text: 'Quitar este teléfono de la mesa.' },
    make: { title: 'Crear una cuenta familiar', text: 'La partida vuelve aunque se rompa un teléfono.' },
    join: { title: 'Unirse a una familia con un código', text: 'Alguien de tu familia te lo muestra.' },
    privacy: { title: 'Privacidad', text: 'Lo que sabemos, y lo que nadie sabe.' },
  },
  giveBack: 'Listo, devolver el teléfono',

  report: {
    title: 'Informe',
    who: '¿Los días de quién?',
    span: '¿Cuántos días?',
    show: '¿Qué muestran las barras?',
    week: '7 días',
    month: '30 días',
    today: 'Hoy',
    meters: 'a pie',
    minutes: 'de paseo',
    purified: { one: 'Brumigo ayudado', other: 'Brumigos ayudados' },
    talks: { one: 'charla', other: 'charlas' },
    measure: { meters: 'Metros', minutes: 'Minutos', talks: 'Charlas' },
    day: '{day}: {numbers}',
    noOuting: 'Sin paseo',
    hint: {
      restDay: 'Un día tranquilo. Descansar también cuenta.',
      restWeek: 'Una semana tranquila. Descansar también cuenta.',
      restMonth: 'Un mes tranquilo. Descansar también cuenta.',
      talk: 'Una idea para la próxima vez: cada Brumigo tiene una pregunta para ustedes dos.',
      short: 'Los paseos cortos también son buenos paseos. La próxima vez, ¿quién elige el camino a casa?',
      fine: 'Hubo paseos y hubo charlas. Aquí no hay nada que hacer.',
    },
    nobodyKnows: 'Sabemos metros y minutos. Nadie sabe dónde.',
    guest: 'Con una cuenta familiar, las últimas semanas se guardan aquí.',
  },
} as const satisfies Translation<typeof source>;
