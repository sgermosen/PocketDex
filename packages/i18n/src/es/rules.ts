/** Spanish texts for the rules of each player. *Reglas*, *Compras* and *Modo suave* stand in docs/legal/es. */
import type { rules as source } from '../en/rules.ts';
import type { Translation } from '../types.ts';

export const rules = {
  title: 'Reglas',
  atOnce: 'Cada cambio vale enseguida.',
  whose: '¿Las reglas de quién?',
  child: 'Esto lo deciden tus adultos. Puedes preguntarles.',
  on: 'Sí',
  off: 'No',

  age: {
    title: 'Edad',
    text: 'De ella salen las reglas habituales y las metas para caminar.',
    adult: 'En este teléfono juega un adulto. ¿Es de un menor? Entonces elige aquí la edad.',
    ask: '¿{age}?',
    askText:
      'Las reglas y las metas para caminar siguen a la nueva edad. Lo que elegiste tú se queda cuando es más estricto.',
    askOlder:
      'Las metas para caminar siguen a la nueva edad. Las reglas se quedan como están, porque nada se afloja solo. Puedes cambiar cada una aquí abajo.',
    askChild:
      'Desde entonces juega un menor en este teléfono, con las reglas de esta edad. Solo una cuenta familiar lo convierte otra vez en el teléfono de un adulto.',
    yes: 'Cambiarla',
  },
  time: {
    title: 'Tiempo',
    day: 'Tiempo por día',
    dayText: 'Después de {time} se pone el sol del globo. El jardín y el álbum siguen abiertos.',
    dayNone: 'Sin límite',
    dayNoneText: 'Todos los paseos que quieras. Cada uno termina igual en la fogata.',
    outing: 'Tiempo por paseo',
    outingText: 'Cada paseo nuevo: {time} y luego la fogata. Un adulto puede añadir {more} en el camino.',
  },
  quiet: {
    title: 'Horas de silencio',
    text: 'De {from} a {to} el globo duerme.',
    none: 'El globo está despierto todo el día y toda la noche.',
    from: 'Desde',
    to: 'Hasta',
    earlierFrom: 'Empezar antes',
    laterFrom: 'Empezar después',
    earlierTo: 'Terminar antes',
    laterTo: 'Terminar después',
  },
  place: {
    title: 'Dónde y con quién',
    size: 'Tamaño del globo',
    sizeText: 'El mundo de {name} termina después de {distance}, a unos {minutes} a pie.',
    two: 'Empezar entre dos',
    twoOn: 'Cada paseo empieza cuando un dedo grande y uno pequeño aprietan juntos.',
    twoOff: 'Un paseo también puede empezar con un solo dedo.',
    trading: 'Intercambios',
    family: 'Familia',
    familyText: 'Solo en la familia.',
    approved: 'Amigos',
    approvedText: 'Con la familia, y con amigos después del sí de las dos familias.',
    none: 'Nadie',
    noneText: 'Nadie intercambia. Cada quien conserva sus Brumigos.',
  },
  ways: {
    title: 'Formas de caminar',
    steps: 'Cuenta pasos. No pide nada más.',
    stroll: 'Camina por el mapa con un dedo, para días de lluvia.',
    gps: 'Muestra por dónde caminas. La posición no sale de este teléfono.',
    gpsOther: 'Le muestra el camino a {name}. La posición no sale de ese teléfono, que preguntará en el próximo paseo.',
    last: 'Siempre queda encendida una forma de caminar.',
    gentle: 'Modo suave',
    gentleText: 'Para piernas que necesitan descanso: el camino en el mapa cuenta del todo. Nadie pregunta por qué.',
    noPlace: 'El teléfono dice que no',
    noPlaceText: 'El mapa en vivo necesita la posición. Puedes permitirla en los ajustes del teléfono.',
  },

  usual: {
    button: 'Volver a lo habitual',
    ask: '¿Volver a las reglas habituales de esta edad?',
    text: 'Todas las reglas de {name} vuelven a estar como al principio. Las compras se quedan como están.',
    yes: 'Sí, las habituales',
  },

  money: {
    title: 'Dinero, para toda la familia',
    purchases: 'Compras',
    onText: 'Solo los adultos pueden comprar, y el teléfono les pregunta cada vez.',
    offText: 'Nadie puede comprar nada con dinero de verdad.',
    ask: '¿Hasta cuánto al mes?',
    askYes: 'Permitir compras',
    limit: 'Límite por mes',
    upTo: 'Hasta',
    less: 'Menos',
    more: 'Más',
    dollars: 'Dólares estadounidenses al mes, para toda la familia.',
    about: 'Aquí son más o menos {price}.',
    tomorrow: 'Desde mañana, {time}. Hasta entonces el límite es {now}.',
    today: 'Desde hoy, {time}. Hasta entonces el límite es {now}.',
  },
} as const satisfies Translation<typeof source>;
