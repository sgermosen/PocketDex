/** Spanish texts for the family store. *Compras y devoluciones* is the title of docs/legal/es/refunds.md. */
import type { familyStore as source } from '../en/familyStore.ts';
import type { Translation } from '../types.ts';

export const familyStore = {
  title: 'Tienda familiar',

  off: {
    title: 'Todo el juego es gratis',
    text: 'Nada de lo que hay aquí hace más fuerte a nadie. No hay suscripción.',
  },
  door: {
    account: {
      title: 'Primero, una cuenta familiar',
      text: 'Lo que compras es de una cuenta familiar, para que siga ahí en un teléfono nuevo.',
    },
    letter: { title: 'Nuestra carta te espera', button: 'Ir a la carta' },
    child: { title: 'En este teléfono no', text: 'Esto funciona en el teléfono de un adulto.' },
  },
  silent: 'La tienda de este teléfono no contesta.',

  month: 'Este mes: más o menos {spent} de {cap}',
  monthDollars: 'Este mes: {spent} de {cap} dólares estadounidenses',
  monthText: 'El límite se cambia en Reglas.',

  who: '¿Para quién?',
  whoText: 'Cada cosa de aquí es de una sola persona.',
  not: {
    look: 'Solo es para mirar. No cambia nada en el juego.',
    pass: 'No es una suscripción ni trae más Luz: esa se sigue ganando al caminar. Un segundo pase suma sus días al primero.',
    ride: 'Nunca hace falta. Un viaje a la semana es gratis para todo el mundo.',
  },
  passLeft: {
    one: 'El pase todavía tiene {count} día con paseo.',
    other: 'El pase todavía tiene {count} días con paseo.',
  },
  has: '{name} ya lo tiene.',
  coming: 'Pagado y en camino para {name}.',
  enough: '{name} ya lo recibió hoy. Con eso basta por un día.',

  reason: '{offer} para {name}: {price}',
  there: {
    title: 'Ya está aquí',
    look: '{name} lo encuentra en el ropero.',
    pass: 'Ahora cabe más Luz en el farol de {name}, durante {days} días con paseo.',
    ride: '{name} lo encuentra en la bolsa.',
  },
  pending: { title: 'Primero tiene que aceptar otra persona', text: 'Después llega solo.' },
  checking: { title: 'Pagado', text: 'Todavía esperamos el recibo. Llega solo.' },
  failed: {
    title: 'Esto no funcionó',
    text: 'No cuesta nada. Si la tienda cobró de todos modos, lo que compraste llega solo.',
  },
  needless: {
    title: 'Este pago no hacía falta',
    text: 'Ya está ahí, o {name} ya no está en la familia. {back}',
    google: 'Google devuelve el dinero por sí solo a los tres días.',
    apple: 'Pídele el dinero a Apple: reportaproblem.apple.com',
  },
  again: {
    title: 'Ya está en camino',
    text: 'Alguien de tu familia ya lo eligió. A {name} le llega solo en cuanto termine el pago. Si ahora pagas tú también, tu familia paga dos veces.',
    full: 'Alguien de tu familia ya lo eligió. A {name} le llega solo en cuanto termine el pago. Con otro más pasarías tu límite de este mes.',
    yes: 'Pagar igualmente',
    no: 'Voy a esperar',
  },
  nothingPaid: 'No se pagó nada.',
  limit: 'Con esto pasarías tu límite de este mes.',
  rules: 'Ir a las reglas',
  notOnSale: 'Ahora no está a la venta, o ya lo tienen.',

  bought: {
    title: 'Lo que compramos',
    line: '{name}, {date}',
    somebody: 'Alguien de antes',
    something: 'Algo de antes',
    created: 'Todavía no termina',
    paid: 'Pagado y en camino',
    needless: 'No hacía falta. {back}',
    granted: 'Ya está aquí',
    failed: 'Esto no funcionó',
    refunded: 'El dinero volvió',
    all: 'Ver todo',
    missing: '¿Falta algo?',
    asked: 'Le preguntamos otra vez a la tienda. Si todavía falta algo, escríbenos a {email}.',
  },
  refunds: 'Compras y devoluciones',
  terms: 'Condiciones de uso',
  switchOff: 'Apagar las compras',
} as const satisfies Translation<typeof source>;
