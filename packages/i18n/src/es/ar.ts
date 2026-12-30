/** Spanish texts for augmented reality: finding a floor, safety, photo. */
import type { ar as source } from '../en/ar.ts';
import type { Translation } from '../types.ts';

export const ar = {
  button: {
    enter: 'Verlo aquí mismo',
    room: 'En nuestro cuarto',
    table: 'En nuestra mesa',
    open: 'Abrir la cámara',
    leave: 'Cerrar la cámara',
  },
  safety: {
    title: 'Primero miramos alrededor',
    // Word for word as in docs/legal/STORE_FORMS.md, section 6. Everywhere else it is "tu adulto": T-114 changes both at once
    words:
      'Juega con una persona mayor. Primero mira a tu alrededor: escalones, mesas, calles, otras personas. Después, quédate quieto.',
    ready: 'Todo despejado',
  },
  stand: 'Primero nos paramos. Luego jugamos.',
  fast: 'Esperamos hasta que vuelvas a caminar. Nunca juegues al volante ni en bicicleta.',
  camera: {
    title: '¿Puedo mirar por la cámara?',
    words: 'Así tus Brumigos estarán justo delante de ti. Lo que veo se queda en este teléfono y no guardo imágenes.',
    offTitle: 'La cámara está apagada',
    offWords:
      'Un adulto puede encenderla en los ajustes de este teléfono. Mientras tanto jugamos con el dibujo, que es igual de bonito.',
  },
  google: {
    title: 'Para adultos: aquí ayuda Google',
    words:
      'Esta aplicación funciona con Servicios de Google Play para RA (ARCore), que ofrece Google y que se rige por la Política de Privacidad de Google.',
    install: 'Si aún no está en este teléfono, Google pedirá instalarlo.',
    link: 'Política de Privacidad de Google',
  },
  sign: {
    search: 'Mira al suelo y muéveme despacio de un lado a otro.',
    slower: 'Despacio, despacio. Me estoy mareando.',
    bare: 'Aquí veo poco. Busca una alfombra o un suelo con dibujos.',
    dark: 'Está muy oscuro para mis ojos. Un poco de luz, por favor.',
    nothing: 'No encuentro el suelo. ¿Seguimos con el dibujo?',
    lost: '¿Dónde estamos? Enséñame otra vez el suelo.',
    tap: 'Toca el suelo y vendrá.',
    tapMany: 'Toca el suelo y vendrán.',
    table: 'Enséñame una mesa o un lugar libre en el suelo.',
    noTable: 'No encuentro un buen lugar. ¿Volvemos a nuestro globo?',
    snow: 'Toca el cristal.',
  },
  broken: {
    title: 'Ahora no funciona',
    words: 'Seguimos con el dibujo, sin problema.',
  },
} as const satisfies Translation<typeof source>;
