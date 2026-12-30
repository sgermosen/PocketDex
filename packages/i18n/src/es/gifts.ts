/** Spanish texts for gifts. The twelve picture messages are *dibujos*, as in docs/legal/es/community-rules.md. */
import type { gifts as source } from '../en/gifts.ts';
import type { Translation } from '../types.ts';

export const gifts = {
  title: 'Regalos',
  parcel: 'Un paquete de {name}',
  from: 'De {name}',
  shake: '¡Sacúdelo!',
  again: '¡Otra vez!',
  shakeButton: 'Sacudir',
  bag: '{treat}: a\u00a0tu\u00a0bolsa',
  lovely: '¡Qué lindo!',
  give: 'Regalar algo',

  whom: '¿Para quién?',
  picture: '¿Qué dibujo?',
  treat: '¿Y algo rico?',
  noTreats: 'Ahora no hay golosinas en tu bolsa. Un dibujo solo también\u00a0alegra.',
  treatCount: '{treat}, {count} en tu bolsa',
  onlyPicture: 'Solo el dibujo',
  send: '¡Allá va!',
  onItsWay: 'Va en camino hacia {name}.',
  another: 'Otro paquete',

  enough: 'Un paquete al día para cada persona, y {count} en total. Mañana vuelve el\u00a0cartero.',
  eaten: 'Esa golosina ya no está en tu bolsa. Toma\u00a0otra.',
  notThere: 'Este paquete no puede ir ahí. Elige a otra\u00a0persona.',
  nobody: 'Primero alguien se sienta a\u00a0tu\u00a0mesa.',
  toFriends: 'A tus amistades',
} as const satisfies Translation<typeof source>;
