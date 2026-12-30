import type { approvals as source } from '../en/approvals.ts';
import type { Translation } from '../types.ts';

export const approvals = {
  friend: '{kid} quiere hacer amistad con {other}.',
  trade: '{kid} quiere intercambiar con {other}.',
  newer: 'Después de una actualización, este teléfono puede mostrar lo que quiere {kid}.',
  moves: { out: 'Se muda con {name}', in: 'Se muda con {name}' },
  know: 'Di que sí solo si conoces a esta familia.',
  yes: 'Sí',
  no: 'No',

  saidYes: 'Listo. {kid} lo ve enseguida.',
  saidNo: 'Cuéntale a {kid} por qué. De ti suena mejor.',
  answered: 'Alguien ya respondió.',

  nobody: 'No espera ninguna pregunta.',
  nobodyText: 'Cuando un niño pide algo, aparece aquí.',
  onPhone: 'Esto funciona en el teléfono de un adulto.',
} as const satisfies Translation<typeof source>;
