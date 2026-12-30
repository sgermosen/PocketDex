/** Spanish texts for everything that can go wrong on the way to the server. */
import type { problems as source } from '../en/problems.ts';
import type { Translation } from '../types.ts';

export const problems = {
  offline: 'El cartero está durmiendo. Prueba otra vez cuando haya conexión.',
  timeout: 'El cartero va muy despacio ahora. Prueba otra vez cuando la conexión sea mejor.',
  slowDown: 'Eso fue mucho a la vez. Espera {time} y prueba otra vez.',
  busy: 'Ahora hay mucho movimiento. Espera {time} y prueba otra vez.',
  moment: 'un momento',
  notFound: 'Eso ya no está aquí.',
  conflict: 'Eso cambió mientras tanto. Así está ahora.',

  guest: 'Para esto hace falta una cuenta familiar. Un adulto puede crear una.',
  session: 'Este teléfono ya no está conectado con la familia. Todo lo que hay en él sigue aquí.',
  suspended: 'Nuestro equipo de ayuda puso en pausa este perfil. Un adulto puede escribir a {email}.',
  outdated:
    'Para esto hace falta una versión más nueva de Mirabrilla. Un adulto puede buscarla en la tienda de aplicaciones.',
  importRefused:
    'La partida de este teléfono no pudo pasar a la cuenta, así que la cuenta sigue con la suya. Esta espera aquí y vuelve cuando salgas de la cuenta.',

  clockWrong: 'La hora de este teléfono no es correcta. Activa la hora automática en sus ajustes y prueba otra vez.',
  notGenuine:
    'Este teléfono no pudo mostrar que tiene la aplicación original. Cierra la aplicación, ábrela de nuevo y prueba otra vez.',

  credentials: 'La dirección de correo o la contraseña no es correcta. Míralas otra vez.',
  notAdult: 'Solo un adulto puede abrir una cuenta familiar.',
  emailTaken: 'Esta dirección no se puede usar. Quizá ya tiene una cuenta.',
  weakPassword: 'Esa contraseña es muy fácil de adivinar. Elige una más larga, sin nada de tu dirección.',
  emailUnverified: 'Primero confirma tu dirección de correo. El enlace está en la carta que te\u00a0enviamos.',
  token: 'Este enlace ya no funciona. Puedes pedir otro.',

  code: 'Este código no es correcto o es demasiado viejo. Un código funciona durante diez minutos.',
  familyFull: 'Ya no queda ninguna silla libre. En una familia caben cuatro adultos y ocho menores.',

  purchasesOff: 'Las compras están apagadas para esta familia. El interruptor está en Reglas.',
  monthlyCap: 'Eso es más que tu límite para este mes.',
  offerUnavailable: 'Esto no está a la venta en este momento, o ya lo tienes.',
  receiptRefused: 'La tienda de aplicaciones no confirma este pago. Si te cobró algo, escribe a {email}.',
  receiptPending:
    'La tienda de aplicaciones todavía está revisando este pago. Lo que compraste llega aquí por sí solo.',
} as const satisfies Translation<typeof source>;
