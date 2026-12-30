import type { approvals as source } from '../en/approvals.ts';
import type { Translation } from '../types.ts';

export const approvals = {
  friend: '{kid} quiere hacer amistad\u00a0con {other}.',
  trade: '{kid} quiere intercambiar\u00a0con {other}.',
  tradeWithYou: '{kid} quiere intercambiar\u00a0contigo.',
  newer: 'Después de una actualización, este teléfono puede mostrar lo que quiere {kid}.',
  moves: 'Se muda con {name}',
  movesToYou: 'Se muda contigo',
  begins: 'Empieza en el nivel {level}',
  know: 'Di que sí solo si conoces a\u00a0esta\u00a0familia.',
  knowFirst: 'Di que sí solo si conoces a esta familia. Pregúntales antes: ¿{other} es\u00a0de\u00a0ustedes?',
  cheer: 'Después las dos familias también pueden animar juntas, en\u00a0vivo.',
  yes: 'Sí',
  no: 'No',

  saidYes: 'Listo. {kid} lo ve enseguida.',
  saidNo: 'Cuéntale a {kid} por qué. De ti suena\u00a0mejor.',
  answered: 'Alguien ya respondió.',

  nobody: 'No hay preguntas\u00a0pendientes.',
  nobodyText: 'Cuando los niños piden algo, aparece\u00a0aquí.',
  onPhone: 'Esto funciona en el teléfono de\u00a0un\u00a0adulto.',
} as const satisfies Translation<typeof source>;
