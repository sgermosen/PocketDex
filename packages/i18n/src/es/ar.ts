/** Spanish texts for augmented reality: finding a floor, safety, photo. */
import type { ar as source } from '../en/ar.ts';
import type { Translation } from '../types.ts';

export const ar = {
  button: {
    enter: 'Verlo aquí mismo',
    room: 'En nuestro cuarto',
    table: 'En nuestra mesa',
    leave: 'Cerrar la cámara',
  },
  safety: {
    title: 'Primero miramos alrededor',
    words:
      'Juega con una persona mayor. Primero mira a tu alrededor: escalones, mesas, calles, otras personas. Después, quédate quieto.',
    ready: 'Todo despejado',
  },
  stand: 'Primero nos quedamos quietos. Luego jugamos.',
  fast: 'Esperamos hasta que vuelvas a caminar. Nunca juegues mientras vas en bici o conduces.',
  camera: {
    title: '¿Puedo mirar por la cámara?',
    words: 'Así tus Brumigos estarán justo delante de ti. Lo que veo se queda en este teléfono y no guardo imágenes.',
    offTitle: 'La cámara está desactivada',
    offWords:
      'Una persona mayor puede activarla en los ajustes de este teléfono. Mientras tanto jugamos con el dibujo, que es igual de bonito.',
  },
  google: {
    title: 'Para mayores: aquí ayuda Google',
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
    table: 'Enséñame una mesa o un sitio libre en el suelo.',
    snow: 'Toca el cristal.',
  },
  broken: {
    title: 'Ahora no funciona',
    words: 'Seguimos con el dibujo, sin problema.',
  },
} as const satisfies Translation<typeof source>;
