/** Spanish texts for the page on which a grown-up puts the globe over the own streets. */
import type { placeGlobe as source } from '../en/placeGlobe.ts';
import type { Translation } from '../types.ts';

export const placeGlobe = {
  title: 'Dónde está el globo',

  first: {
    title: 'Un globo sobre tus calles',
    text: 'Las calles bajo el cristal se vuelven las calles del\u00a0juego.',
    promise: 'El lugar se queda en este teléfono. Nosotros nunca lo\u00a0sabremos.',
    here: 'Aquí, donde estamos',
    town: 'Buscar mi ciudad',
    copy: 'Copiar de otro teléfono',
  },
  leaves: {
    open: '¿Qué se envía?',
    title: 'Nunca el lugar de\u00a0tu\u00a0globo',
    text: 'Para dibujar las calles, este teléfono pide a nuestro servidor cuadrados grandes del mapa, de unos 5 a 10 kilómetros de lado, sin dar nombre ni cuenta. Eso dice qué ciudad es, no qué calle. Una cuenta solo recibe un número del 0 al 63: dice qué criaturas son comunes ahí.',
    more: 'Leer todo',
  },

  here: {
    title: 'Aquí, donde estamos',
    once: 'Este teléfono mira una sola vez dónde está, y después\u00a0ya\u00a0no.',
    stays: 'Lo que averigua se queda en él. El mapa se abre ahí, y tú eliges el punto\u00a0exacto.',
    look: 'Mirar una vez',
    looking: 'Mirando…',
    window: 'Va más rápido cerca de una ventana o\u00a0al\u00a0aire\u00a0libre.',
  },
  town: {
    title: 'Buscar mi ciudad',
    denied: 'No pasa nada',
    deniedText: 'Con tu ciudad basta. Escribe su\u00a0nombre.',
    lost: 'Esta vez no',
    lostText: 'Este teléfono no sabe ahora mismo dónde está. Con tu ciudad basta.',
    settings: 'Permitirlo en ajustes',
    field: 'La ciudad, o una más grande cerca',
    quiet: 'La lista está en este teléfono. Nadie se entera de lo\u00a0que\u00a0buscas.',
    near: '{country}, cerca de {town}',
    nothing: 'No está en nuestra lista',
    nothingText: 'Elige la ciudad más grande que tengas cerca. Desde ahí puedes mover\u00a0el\u00a0mapa.',
  },

  map: {
    find: 'Ahora mueve el mapa: en el centro va el lugar donde sueles empezar. No tiene que ser la puerta de tu casa.',
    stands: 'Aquí está. Mueve el mapa si debe estar en\u00a0otro\u00a0lugar.',
    picture: 'Mapa con el cristal en el centro',
    north: 'Más al norte',
    east: 'Más al este',
    south: 'Más al sur',
    west: 'Más al oeste',
    coming: 'Las calles vienen en camino.',
    missing: 'Las calles todavía no llegan. Puedes poner el globo de todas formas.',
    none: 'Todavía no tenemos un mapa de este lugar. El globo puede estar aquí de todas formas.',
    size: 'Tamaño del globo',
    reach: {
      one: '{distance}, más o menos {count} minuto hasta\u00a0el\u00a0borde',
      other: '{distance}, unos {count} minutos hasta\u00a0el\u00a0borde',
    },
    own: '{name}: hasta\u00a0{distance}',
    rules: 'Reglas de {name}',
    place: 'Ponerlo aquí',
    leave: 'Dejarlo donde estaba',
    elsewhere: 'Ponerlo en otro lugar',
    show: 'Mostrar el código',
    showText: 'Así otro teléfono recibe el\u00a0mismo\u00a0globo.',
  },

  stands: {
    title: 'Aquí está tu globo.',
    text: 'Ahora te esperan tus propias calles.',
    meadow: 'Las calles llegan en cuanto haya conexión. Hasta entonces es\u00a0una\u00a0pradera.',
    none: 'Todavía no tenemos un mapa de este lugar. Hasta entonces es\u00a0una\u00a0pradera.',
    newCode: 'Mostrar el código nuevo',
    others: 'Los otros teléfonos de la familia todavía tienen el\u00a0globo\u00a0anterior.',
    go: 'Ir al globo',
  },
  enough: {
    title: 'Se queda donde\u00a0estaba',
    none: 'Por hoy es suficiente',
    text: 'El globo ya se movió tres veces hoy. Mañana puede moverse otra\u00a0vez.',
  },

  code: {
    title: 'Para otro teléfono',
    careful:
      'Este código sabe dónde está tu globo. Deja que lo lean solo los teléfonos de tu familia, y no le tomes\u00a0fotos.',
    how: 'El otro teléfono abre esta misma página y toca “Copiar de otro\u00a0teléfono”.',
    label: 'Código con el lugar de tu globo',
    covered: 'El código está tapado, para que nadie lo lea de\u00a0paso.',
    again: 'Mostrarlo otra vez',
  },
  copy: {
    title: 'Copiar de otro teléfono',
    hint: 'Apunta al código del otro teléfono',
    where: 'El otro teléfono abre esta misma página y toca “Mostrar el código”.',
    not: 'Esto no es un globo.',
    ask: '¿Poner el mismo globo en este teléfono?',
    askText: 'Así los dos teléfonos caminan por las mismas calles y se encuentran con los mismos\u00a0Brumigos.',
    yes: 'Sí, el mismo',
    without: 'Sin código',
  },

  away: {
    button: 'Quitar el globo',
    ask: '¿Quitar el globo?',
    text: 'Este teléfono olvida el lugar y tú juegas en la pradera. Todos los amigos\u00a0se\u00a0quedan.',
    yes: 'Quitarlo',
    title: 'Ahora juegas en\u00a0la\u00a0pradera.',
    done: 'Todos los amigos se quedan.',
  },
} as const satisfies Translation<typeof source>;
