/** Spanish texts for the settings, the thank-you page and the pages with the legal texts. */
import type { settings as source } from '../en/settings.ts';
import type { Translation } from '../types.ts';

export const settings = {
  me: {
    oldName: 'No, el de antes',
    clothes: 'Gorros, abrigos y todo lo que llevas.',
  },

  help: {
    title: '¿Cuánta ayuda?',
    ask: '¿Mucha, un poco o cuando me la pidas? A mí me gustan las tres.',
    when: 'Cuenta desde el próximo encuentro.',
    little: { name: 'Mucha', text: 'Menos Bruma, juegos más lentos, y Wick te muestra qué ayuda.' },
    classic: { name: 'Un poco', text: 'Wick te deja pensar primero, y luego te da una pista.' },
    explorer: {
      name: 'Cuando la pido',
      text: 'Cinco encantos, un poco más de Bruma, y Wick espera a que le pidas ayuda.',
    },
  },

  sound: {
    title: 'Sonido',
    music: { title: 'Música', text: 'Cada globo tiene su propia canción.' },
    sounds: { title: 'Sonidos', text: 'Campanas, botones y las voces de los Brumigos.' },
    silent: '¿No se oye nada? Tal vez el teléfono está en modo silencio.',
    hello: 'Desde ahora te leo yo.',
  },

  comfort: {
    title: 'A tu medida',
    phoneAsks: 'Tu teléfono lo pide así.',
  },

  switch: {
    haptics: { title: 'Vibración', text: 'El teléfono vibra suavecito en tu mano.' },
    readAloud: { title: 'Léeme en voz alta', text: 'Tu teléfono lee los cuentos, las preguntas y lo que dice Wick.' },
    calmMotion: { title: 'Imágenes tranquilas', text: 'Menos chispas, y nada tiembla ni sale volando.' },
    bigButtons: { title: 'Botones grandes', text: 'Presionas en vez de dibujar y arrastrar.' },
    leftHanded: { title: 'Mano izquierda', text: 'Lo que más tocas pasa a la izquierda.' },
    batterySaver: { title: 'Ahorrar batería', text: 'Se mueve menos fluido, para un paseo más largo.' },
    arEncounters: { title: 'Brumigos aquí mismo', text: 'En el paseo, la cámara puede mostrarlos donde estás.' },
  },

  language: {
    auto: 'Como el teléfono',
  },

  know: {
    title: 'Es bueno saberlo',
    'privacy-for-children': 'Ocho dibujos, ocho frases.',
    seen: 'Tu adulto puede ver cuánto has caminado y cuánto has jugado.',
    'community-rules': 'Para leer en familia. Es corto.',
    'before-the-first-walk': 'Una página, tres minutos.',
    'privacy-notice': 'Qué se guarda, dónde y por cuánto tiempo.',
    'terms-of-use': 'Lo que prometemos y lo que te pedimos.',
    credits: 'De quién son los mapas, las letras y las herramientas.',
  },

  grownUps: {
    title: 'Para adultos',
    text: 'Reglas, paseos y el lugar del globo. Antes hay una pregunta.',
  },

  broken: {
    title: '¿Algo no funciona?',
    text: 'Cuéntanos qué pasó.',
    codes: 'Nada de esto se envía. Si nos escribes, dinos el código.',
    write: 'Escríbenos',
  },

  legal: {
    draft: 'Borrador',
    other: 'Leer en {language}',
    child: 'tu hijo o hija',
    locked: 'Esta página es para adultos.',
    exact: 'Para adultos: las palabras exactas',
  },

  credits: {
    title: 'Gracias',
    hello: 'Mucha gente nos deja usar lo que hizo: mapas, letras, herramientas. ¡Gracias!',
    code: 'Su código es abierto: cualquiera puede leerlo, aprender de él y seguir construyendo.',
    map: '© Colaboradores de OpenStreetMap',
    mapText: 'Dibujan las calles y los parques de todo el mundo.',
    lens: 'La lupa mágica',
    towns: 'La lista de ciudades',
    townsText: 'Ciudades: una selección de GeoNames, algunas con otra grafía, CC BY 4.0',
    townsLicence: 'Lo que cualquiera puede hacer con la lista de ciudades.',
    letters: 'Las letras',
    lettersText: '{fonts}, libres para todo el mundo.',
    software: 'Otro software libre',
    softwareText: 'Quién lo escribió y qué permite.',
    stuck: 'La lista no se abre.',
  },
} as const satisfies Translation<typeof source>;
