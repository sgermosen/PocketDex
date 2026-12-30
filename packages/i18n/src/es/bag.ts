/** Spanish texts for the bag and what things do. */
import type { bag as source } from '../en/bag.ts';
import type { Translation } from '../types.ts';

export const bag = {
  title: 'Tu bolsa',
  pocket: {
    lantern: 'Para el farol',
    walk: 'Para el paseo',
    rainy: 'Para la lluvia',
    treats: 'Golosinas',
    seeds: 'Semillas',
    // "Recuerdos" would be the Memory Lantern
    keepsakes: 'Tesoros',
  },
  running: {
    helps: '{name} te está ayudando',
    rests: 'Sigue en tu próximo paseo.',
  },
  use: 'Usar',
  // The things are "el", "la", "los": buttons that name the friend and not the thing are right for all of them
  feed: '¡A comer, {name}!',
  plant: 'Plantar',
  showTo: '¡Mira, {name}!',
  whoComes: '¿Quién viene?',
  openGate: 'Abrir la puerta',
  lovedBy: 'Le encanta a {names}',
  asleepInside: 'Adentro duerme {name}.',
  why: {
    walk: 'Primero vamos de paseo. Después te ayuda.',
    home: 'Primero despertamos el farol. Podemos quedarnos en casa.',
    full: 'Tu farol está lleno hasta el borde. Queda para otro momento.',
    gate: 'Ahora no hay ninguna puerta que abrir. Queda para otro día.',
    visitors: 'Alguien ya te está esperando. Primero, un saludo.',
    running: 'Todavía suena otra campanilla. Una canción a la vez.',
    nobody: 'Pronto conocerás a alguien a quien le encanta.',
    keepsake: 'Aquí está a salvo hasta un Gran Brillo muy especial.',
  },
  did: {
    light: '¡Mira cómo brilla tu farol!',
    chime: '¿La oyes? Ahora, ¡a caminar!',
    boost: '¡Ya te está ayudando!',
    finder: '¡Ahora mira a tu alrededor!',
    gate: '¡La puerta está abierta!',
  },
  guests: {
    touch: 'Toca a quien quieras ver.',
    friend: 'Ya se conocen',
    invite: '¡Que venga {name}!',
    free: 'Este viaje es un regalo.',
  },
  key: {
    title: '¿Abrimos la puerta?',
    text: 'La puerta se abre como si hubieras caminado {distance}. Esos metros no cuentan en ningún otro lugar.',
  },
  empty: {
    title: 'Todavía vacía',
    text: 'A los pozos de los deseos les gusta llenarla.',
  },
} as const satisfies Translation<typeof source>;
