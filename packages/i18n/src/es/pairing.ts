/** Spanish texts for bringing one more phone into the family. The names of the two buttons below the consent stand in docs/legal/es/parental-consent.md. */
import type { pairing as source } from '../en/pairing.ts';
import type { Translation } from '../types.ts';

export const pairing = {
  title: 'Teléfonos',

  account: {
    title: 'Primero hace falta una cuenta familiar',
    text: 'En su mesa hay una silla para cada quien, y cada quien juega en su propio teléfono.',
  },
  notHere: {
    title: 'Esto funciona en el teléfono de un adulto',
    text: 'Allí está en {family}, {grownUps}, {phones}.',
  },

  letter: {
    title: 'Primero abre nuestra carta',
    onTitle: '¿Seguimos con el otro teléfono?',
    onText: 'Tu dirección está confirmada. Ahora puedes añadir a un menor o invitar a otro adulto.',
  },

  who: {
    title: '¿Quién va a jugar en el otro teléfono?',
    text: 'Te mostramos un código para ese teléfono.',
    without: 'No se guardó nada. En el otro teléfono se puede jugar ya mismo: abre el juego allí.',
    noPhone: 'Todavía sin teléfono',
    phones: { one: 'Ya tiene {count} teléfono', other: 'Ya tiene {count} teléfonos' },
    add: 'Añadir a un menor',
    addText: 'Una silla nueva en la mesa.',
    addFull: 'Las {count} sillas de los niños están ocupadas.',
    invite: 'Invitar a otro adulto',
    inviteText: 'Con su propio correo.',
    inviteFull: 'Las {count} sillas de los adultos están ocupadas.',
  },

  child: {
    age: '¿Cuántos años tiene?',
    ageText: 'De aquí salen las primeras reglas. Puedes cambiarlas cuando quieras.',
    little: 'Una voz lo lee todo, y el globo es pequeño.',
    kid: 'Cada paseo empieza con un adulto.',
    tween: 'Un paseo puede empezar sin compañía.',
    name: 'Nombre y cara en el juego',
    nameText: 'Aquí nadie usa su nombre real.',
    otherName: 'Otro nombre',
    otherFace: 'Otra cara',
    later: '{name} puede cambiar las dos cosas después, en su propio teléfono.',
    agree: 'Acepto',
    notNow: 'Ahora no, jugar sin esto',
    both: 'Primero marca las dos casillas.',
    changed: 'Este texto cambió. Por favor, actualiza primero el juego.',
  },

  password: {
    title: 'Primero, tu contraseña',
    text: 'Otro adulto ve y decide todo sobre los niños, igual que tú. Por eso queremos saber que eres tú.',
    show: 'Mostrar el código',
    sent: 'Una carta va en camino a la dirección de tu cuenta. Su enlace funciona durante una hora. Luego entra otra vez en este teléfono con la contraseña nueva.',
    again: 'Un código sirve durante diez minutos. Para darte otro, te pedimos la contraseña una vez más.',
  },

  code: {
    child: 'Un código para {name}',
    grownUp: 'Un código para un adulto',
    picture: 'El código como dibujo, para la cámara del otro teléfono',
    until: 'Sirve hasta: {time}',
    other: 'En el otro teléfono',
    open: 'Abre el juego y despierta el farol.',
    already: 'Toca “{button}”.',
    inside: '¿Alguien ya juega ahí? Entonces {family}, {grownUps}, “{join}”.',
    hold: 'Ponlo frente a este dibujo, o escribe las letras.',
    over: 'Este código se durmió',
    overText: 'Un código sirve durante diez minutos. Aquí tienes otro enseguida.',
    again: 'Código nuevo',
    here: '{name} ya está en la mesa',
    hereText: 'El otro teléfono está conectado. Lo que se encuentre en él queda guardado desde ahora.',
  },

  join: {
    title: '¡A la mesa!',
    who: '¿Quién va a jugar en este teléfono?',
    child: 'Un niño o niña',
    childText: 'Con el código de un adulto.',
    grownUp: 'Un adulto',
    grownUpText: 'Con su propio correo.',

    look: 'Ahora mira el otro teléfono',
    where: 'El código está allí en {family}, {grownUps}, {phones}.',
    whereInShort: 'Mira en el otro teléfono: {family}, {grownUps}, {phones}.',
    again:
      'Todo lo de este teléfono sigue aquí. Solo hace falta un código nuevo. En el otro teléfono: {family}, {grownUps}, {phones}.',
    stays: 'Todo lo de este teléfono sigue aquí.',
    hint: 'Ponlo frente al código',
    different: 'Este dibujo es otro. Busca el que está en “{phones}”.',
    refused: 'Este código no sirve. Pide uno nuevo en el otro teléfono.',
    before: 'Es el mismo código de antes.',
    type: 'O escribe las letras',
    letters: 'Las ocho letras debajo del dibujo',
    stray: 'En nuestros códigos no hay {letter}. Mira otra vez.',
    count: {
      one: 'Un código tiene ocho letras, y aquí hay {count}.',
      other: 'Un código tiene ocho letras, y aquí hay {count}.',
    },
    have: 'Ya tengo una cuenta',

    check: '¿Es este el código del otro teléfono?',
    comes:
      'Lo que se encontró aquí también viene. Solo si quien va a jugar aquí ya tiene una partida en otro teléfono, sigue esa y esta espera.',
    yes: 'Unirse a la mesa',
    other: 'Otro código',
    wrong: 'Este código no sirve',
    wrongText: 'Tiene más de diez minutos, o es uno para un adulto. Pide uno nuevo en el otro teléfono.',
    wrongTyped:
      '¿Coinciden todas las letras con las del otro teléfono? Entonces tiene más de diez minutos, o es uno para un adulto, y hace falta uno nuevo.',
    typeAgain: 'Escribir otra vez',

    atTable: 'Este teléfono está en la mesa de {family}',
    atATable: 'Este teléfono ya está en una mesa',
    atTableText: 'El código es para el otro teléfono.',
    account: 'A la cuenta',

    face: '¿Quién quieres ser?',
    mine: 'De este teléfono',
    theirs: 'De la mesa',
    hello: '¡Hola, {name}!',
    helloText: 'Ya estás en la mesa. Lo que encuentres queda guardado.',
    helloAgain: 'Ya estás en la mesa, y tu propia partida sigue aquí mismo.',
  },
} as const satisfies Translation<typeof source>;
