/**
 * Globe 1 in Spanish, and the reference for the voice of every other Spanish file.
 *
 * - Written to be read aloud: short, concrete, a small laugh at the end. Every moment starts with "Nació".
 * - Nobody is a boy or a girl. Turn the sentence until the ending disappears: "la persona más pequeña", "alguien de cinco años".
 * - Count Hurry says "¡No hay tiempo!" and "Muy eficiente.", and always leaves with "¡Me voy, me voy, me fui!": even his
 *   grammar is in a hurry. When he is sad, the line breaks off.
 * - His helpers are "las Prisitas". When they play, the P falls off and only "risitas" (giggles) are left.
 * - Quotes: a capital letter after a colon, a small one inside the sentence, the full stop after the closing mark.
 * - A child who speaks no English must hear the joke in the name and be able to say it. So about three in four have a new one, at
 *   most 14 letters long, with the pun beside it. The others stay because they work: Mallowink, Triplop and Escargogo are as
 *   silly in Spanish as in English, and Recordito or Postalgia are even better.
 * - "Una persona adulta" sounds like a form to fill in. Say what is seen: "alguien de pies grandes", "quien leía el cuento".
 * - Words with a rude cousin somewhere stay out, however innocent they look: palito, bolita (except for rice), pija-, chorrito.
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Valle Cobijo',
  tagline: 'La sala patas arriba',
  description: 'Las colinas son cojines, los árboles son lámparas de pie y el río es una bufanda a rayas que alguien nunca terminó de tejer.',
  wellName: 'Pozo de la Tetera',
  intro: [
    /* nana */ 'Este es el Valle. Aquí guardo todas tus tardes de sofá y manta. En alguna parte.',
    /* wick */ '¡Cuánta Bruma! ¿Y por qué suenan todos los despertadores a la vez?',
    /* hurry */ '¿Qué hora es? ¡Hace cinco minutos! ¡Tarde, tarde, tarde! ¡No hay tiempo para mantitas!',
    /* nana */ 'Ese que pasó volando es mi nieto. Se toma la sopa de pie. ¿Damos un paseo?',
  ],
  outro: [
    /* quiltimoth */ 'Ya me acuerdo. Este retazo es el primer día de escuela. Y este, el día que nevó.',
    /* hurry */ '¿Mi pijama azul? ¿Guardaste... mi pijama azul? Yo... ¡No hay tiempo! ¡Me voy, me voy, me fui!',
    /* wick */ 'Se le olvidó un despertador. ¿Y qué hora marca? ¡La hora de la siesta!',
    /* nana */ 'Un globo vuelve a brillar. Y en el siguiente... creo que oigo un jardín.',
  ],
  stages: {
    'ch-01': {
      title: 'Primeros pasos',
      intro: [/* wick */ '¡Mi llama crece cuando caminamos! Y despacito es más bonito.'],
    },
    'ch-02': {
      title: 'Dos holas',
      intro: [/* nana */ 'Primero mira la cara. Ahí se lee lo que alguien necesita.'],
    },
    'ch-03': {
      title: 'El Pozo de la Tetera',
      outro: [/* wick */ '¡Una semilla de sueño! Para abrirse tiene que caminar. Como no tiene pies... ¡usa los tuyos!'],
    },
    'ch-04': {
      title: '¡Pijamada!',
      match: 'Duelo en pijama',
      intro: [
        /* hurry */ '¿En pijama a estas horas? ¡Prisitas! ¡Enséñenles lo que es tener prisa!',
        /* wick */ '¡Un Duelo de Ánimos! Animamos y animamos hasta que todo el mundo se sienta a sonreír.',
      ],
      outro: [/* hurry */ '¿Se... sentaron? ¿En el suelo? ¿Y sin reunión? ¡Me voy, me voy, me fui!'],
    },
    'ch-05': { title: 'Algo para el corazón' },
    'ch-06': {
      title: 'La bufanda sin fin',
      intro: [/* nana */ 'Empecé esa bufanda en 1987. Si encuentras el final, avísame.'],
    },
    'ch-07': {
      title: '¿Quién anda ahí abajo?',
      intro: [/* wick */ 'Hay algo debajo de la cama grande. Yo NO tengo miedo. Tú primero.'],
    },
    'ch-08': {
      title: 'Crecer un poquito',
      intro: [/* nana */ 'Corazones y un poco de hilo. Así un momentito se vuelve un momentazo.'],
    },
    'ch-09': {
      title: 'Prisitas en la alfombra',
      match: 'Duelo en la alfombra',
      intro: [/* hurry */ '¡Esta alfombra ahora es una autopista! ¡Carril izquierdo para correr! ¡Carril derecho para correr más!'],
      outro: [/* wick */ '¡Las Prisitas juegan a que el piso es lava! ¡Se les cayó la P en la lava! ¡Ahora son risitas!'],
    },
    'ch-10': { title: 'Una página llena de amigos' },
    'ch-11': {
      title: 'Bajo la misma manta',
      intro: [/* nana */ 'A una voz sola no le va a hacer caso. Está hecha de una familia entera.'],
    },
    'ch-12': {
      title: 'La colcha olvidada',
      match: 'Mantariposa',
      intro: [
        /* hurry */ '¡Camisetas viejas! ¡No sirven! Lo cubrí todo de Bruma. Muy eficiente.',
        /* quiltimoth */ 'Tantos retazos... y no conozco ni uno.',
        /* wick */ 'No se acuerda de nadie. Vamos. ¡Fuerte y con cariño, las dos cosas a la vez!',
      ],
      outro: [/* quiltimoth */ 'Qué bonito fue eso. Acércate. Creo que de este sí me acuerdo...'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ the blanket fort (first friend)
    fortling: {
      moment: 'Nació debajo de dos sillas y una manta, cuando alguien susurró: "Aquí no nos encuentra nadie".',
      mischief: 'Se construye alrededor de todo lo que se queda quieto, gato incluido.',
      gift: 'Hace un cuartito en cualquier rincón. Y siempre cabe alguien más.',
      wish: 'Una lucecita adentro, y las dos sillas ya son un castillo.',
      askTogether: '¿Qué te llevarías a tu fuerte de mantas?',
      trick: 'Toc, toc',
    },
    blanketeer: {
      // manta + centinela
      name: 'Mantinela',
      moment: 'Nació cuando al fuerte le hacía falta un guardia y al guardia le hacía falta una capa.',
      mischief: 'Exige la contraseña. Se le olvidó la contraseña.',
      gift: 'Cuida la puerta y deja pasar a toda la gente buena.',
      wish: 'Una contraseña cantada no se le olvida a nadie.',
      askTogether: '¿Qué contraseña inventamos para toda la familia?',
      trick: 'Remolino de capa',
    },
    cushtellan: {
      // castillo + cojín
      name: 'Castillojín',
      moment: 'Nació la noche en que toda la familia durmió en el fuerte, hasta quien dijo: "Solo cinco minutos".',
      mischief: 'Junta todos los cojines de la casa y dice que es un reino.',
      gift: 'Sostiene el techo toda la noche para que nadie tenga que despertarse.',
      wish: 'Sostuvo el techo toda la noche. Ahora le toca dormir.',
      askTogether: '¿Cuál es el lugar más raro donde has dormido?',
      trick: '¡Arriba, torre!',
    },

    // ------------------------------------------------------------ the odd sock
    soxolo: {
      moment: 'Nació la mañana en que el calcetín izquierdo se fue solito a ver el mundo.',
      mischief: 'Esconde un calcetín de cada par y luego te ayuda a buscarlo.',
      gift: 'Te calienta el pie izquierdo, luego el derecho, y luego grita: "¡Cambio!".',
      wish: 'Todo gran viaje empieza en un tendedero con viento.',
      askTogether: '¿Qué es lo más gracioso que has perdido?',
      trick: 'Patín de calcetín',
    },
    sockrates: {
      moment: 'Nació detrás de la lavadora, después de once semanas pensando: "Solo sé que no sé dónde está el otro".',
      mischief: 'Pregunta "¿pero qué ES un pie izquierdo?" hasta que llegamos tarde.',
      gift: 'Escucha tu pregunta y te devuelve una mejor.',
      wish: 'Para una pregunta tan grande hace falta una buena piedra donde sentarse.',
      askTogether: '¿Qué pregunta no sabe contestar nadie en nuestra familia?',
      trick: 'Pensamiento profundo',
    },
    pairadise: {
      // pareja + paraíso
      name: 'Parejaíso',
      moment: 'Nació en el fondo de la canasta de la ropa, cuando un calcetín perdido encontró a su media naranja.',
      mischief: 'Ata entre sí todos los calcetines del cajón para que nunca se separen.',
      gift: 'Enrolla a dos personas en un solo ovillo, bien calentito.',
      wish: 'Dos calcetines bien enrollados son la mejor pelota de la casa.',
      askTogether: '¿A quién te alegra siempre volver a ver?',
      trick: '¡Por fin juntos!',
    },

    // ------------------------------------------------------------ cocoa
    mallowink: {
      moment: 'Nació cuando el último malvavisco se partió en dos, para que fuera justo.',
      mischief: 'Se duerme en todas las tazas y desaparece poquito a poco.',
      gift: 'Siempre te deja la mitad más grande.',
      wish: 'Entre dos manos calentitas, medio malvavisco se siente entero.',
      askTogether: '¿Qué te gusta compartir? ¿Y qué te cuesta un poquito?',
      trick: 'Aterrizaje suave',
    },
    cocoamoo: {
      // ¡muuu! + chocolate, and there is always mucho
      name: 'Muchocolate',
      moment: 'Nació un día de lluvia, cuando la familia entera llegó hecha una sopa y nadie quería hablar todavía.',
      mischief: 'Dice que está muuuy triste hasta que la leche se sale de la olla.',
      gift: 'No se enfría hasta que terminas de contarlo todo.',
      wish: 'Hasta una vaca de chocolate sueña con un prado en flor.',
      askTogether: '¿Qué te hace sentir mejor después de un mal día?',
      trick: 'Muuu de vapor',
    },
    cocoamoose: {
      // chocolate + alce
      name: 'Chocoalce',
      moment: 'Nació cuando llegó tanta visita que el chocolate se hizo en la olla grande.',
      mischief: 'Se le enredan los cuernos en la lámpara de la cocina. Siempre.',
      gift: 'Le sirve una taza a cada visita y nunca derrama una gota. Bueno, casi nunca.',
      wish: 'Quien sirve todas las tazas también quiere jugar.',
      askTogether: '¿A quién invitamos a tomar chocolate?',
      trick: 'Nevada de malvaviscos',
    },

    // ------------------------------------------------------------ five more minutes (first friend)
    snoozle: {
      // despertar + tarde
      name: 'Despertarde',
      moment: 'Nació un lunes a las 7:02, entre el primer despertador y "cinco minutitos más".',
      mischief: 'Manda a dormir a los despertadores. Hasta a los de la casa de al lado.',
      gift: 'Tararea bajito hasta que la mañana se pone suavecita.',
      wish: 'Ningún despertador es tan suave como un rayito de sol en la nariz.',
      askTogether: '¿Cuál es tu truco para despertarte de buen humor?',
      trick: 'Hacerse un ovillo',
    },
    duvetta: {
      // edredón + doña
      name: 'Edredoña',
      moment: 'Nació cuando alguien llegó a desayunar arrastrando el edredón entero, como una reina con su capa.',
      mischief: 'No sale de la cama. Y a la cama tampoco la deja salir.',
      gift: 'Te envuelve tan bien que solo queda un rollito con cara.',
      wish: 'Por un desayuno en la cama, hasta una reina hace un huequito.',
      askTogether: '¿Qué harías con un día entero en pijama?',
      trick: 'Entrada de reina',
    },
    grandoze: {
      // siesta + sillón
      name: 'Siestón',
      moment: 'Nació cuando alguien dijo "solo voy a descansar los ojos" y roncó la película entera.',
      mischief: 'Dice "¡pero si no estoy durmiendo!" y sigue roncando.',
      gift: 'Te guarda el sueño donde lo dejaste, para que puedas volver.',
      wish: 'Un ronquido tan grande necesita mucho aire.',
      askTogether: '¿Quién ronca mejor en nuestra familia?',
      trick: 'Burbuja de ronquidos',
    },

    // ------------------------------------------------------------ under the bed
    undabed: {
      // submarino + cama
      name: 'Subcamarino',
      moment: 'Nació debajo de una cama, la noche en que un pie que colgaba se escondió a toda velocidad.',
      mischief: 'Colecciona pantuflas, porque dan menos miedo que los pies.',
      gift: 'Mira debajo de la cama antes que tú y levanta el pulgar.',
      wish: 'Con una lucecita se ve clarito: ahí abajo solo hay pelusas.',
      askTogether: '¿Qué te ayuda cuando está oscuro?',
      trick: 'Ojitos de periscopio',
    },
    creakle: {
      // escalón + cruje, and nearly an escalofrío
      name: 'Escalocruje',
      moment: 'Nació del tercer escalón, el chismoso, ese que siempre te delata.',
      mischief: 'Cruje más fuerte cuando llevas una galleta.',
      gift: 'Dice "soy yo, nada más" para que cada ruido tenga nombre.',
      wish: 'Por media galleta, el tercer escalón no oyó nada.',
      askTogether: '¿Qué ruidos hace nuestra casa de noche?',
      trick: 'Canción crujiente',
    },
    boogentle: {
      // ¡bu! + gentil
      name: 'Bugentil',
      moment: 'Nació cuando alguien de cinco años le dijo a la cosa del armario: "Te puedes quedar, pero pórtate bien".',
      mischief: 'Dice "¡bu!" y enseguida: "Perdón, ¿fue muy fuerte?".',
      gift: 'Se sienta junto a tu cama y tiene miedo contigo, hasta que a nadie le queda.',
      wish: 'Nadie le había llevado nunca flores al armario.',
      askTogether: '¿Qué te daba miedo antes y ahora ya no?',
      trick: 'Bu con cariño',
    },

    // ------------------------------------------------------------ pancakes
    flaplet: {
      moment: 'Nació del primer panqueque, ese que nunca sale bien.',
      mischief: 'Se pega al techo para ver mejor.',
      gift: 'Te recuerda que los más raros son los más ricos.',
      wish: 'Para darse la vuelta, un panqueque tiene que volar.',
      askTogether: '¿Qué no te salía al principio y ahora sí?',
      trick: 'Primera voltereta',
    },
    flipjack: {
      moment: 'Nació cuando alguien dijo "¡miren esto!" y casi le sale.',
      mischief: 'Voltea gorros, tareas y, una vez, a un hámster muy sorprendido.',
      gift: 'Cae con la mantequilla hacia arriba y reparte los aplausos.',
      wish: 'Después de un truco así, alguien tiene que lanzar flores.',
      askTogether: '¿Qué sabes hacer que merezca un aplauso?',
      trick: 'Doble voltereta',
    },
    stackaroo: {
      // panqueque + canguro
      name: 'Pancanguro',
      moment: 'Nació un domingo de "uno más y ya", "uno más y ya", "uno más y ya"... Nadie llevaba la cuenta.',
      mischief: 'Se va a saltos, como un canguro, con el desayuno en el bolsillo.',
      gift: 'Guarda un panqueque en el bolsillo para emergencias exactamente como esta.',
      wish: 'A nadie le gusta el panqueque frío. Para eso está el bolsillo.',
      askTogether: '¿Cuál es el mejor desayuno del mundo?',
      trick: 'Lluvia de panqueques',
    },

    // ------------------------------------------------------------ pillows (first friend)
    plumpo: {
      moment: 'Nació en ese segundo de silencio antes del grito: "¡Almohadas... listas... ya!".',
      mischief: 'Se lanza solito. No sabe esperar su turno.',
      gift: 'Convierte cualquier mal humor en plumas.',
      wish: 'Tiene plumas por dentro. ¡Claro que quiere volar!',
      askTogether: '¿Quién empieza las fiestas de almohadas en nuestra casa?',
      trick: 'Nube de plumas',
    },
    pillowallop: {
      // what every child calls it already
      name: 'Almohadazo',
      moment: 'Nació cuando ganó la persona más pequeña, porque el resto ya no podía levantarse de la risa.',
      mischief: 'Ensaya su gran almohadazo justo al lado del jarrón bueno.',
      gift: 'Te enseña a reír con toda la barriga.',
      wish: 'Con flores en el jarrón bueno, cualquiera apunta mejor.',
      askTogether: '¿Cuándo fue la última vez que lloraste de risa?',
      trick: 'Tormenta de plumas',
    },
    plumpion: {
      // pluma + campeón
      name: 'Plumpeón',
      moment: 'Nació cuando cayó la última pluma y dos personas se quedaron dormidas en medio de todo.',
      mischief: 'Lleva cinturón de campeón y dice: "Aprieta aquí. ¡Puro relleno!".',
      gift: 'Le da su trofeo a quien más lo necesita hoy.',
      wish: 'Sin himno no hay campeonato.',
      askTogether: '¿Quién de nuestra familia merece un trofeo, y por qué?',
      trick: 'Victoria esponjosa',
    },

    // ------------------------------------------------------------ the biscuit tin
    tinpostor: {
      // lata + impostor
      name: 'Latimpostor',
      moment: 'Nació cuando una mano llena de esperanza abrió la lata de galletas... y solo había hilos y botones.',
      mischief: 'Suena a galletas. Nunca son galletas.',
      gift: 'Tiene justo el botón que perdiste el año pasado.',
      wish: 'No es una lata sin galletas. ¡Es una maraca!',
      askTogether: '¿Qué abriste una vez y no era lo que esperabas?',
      trick: 'No son galletas',
    },
    sewprise: {
      // coso + sorpresa
      name: 'Cosorpresa',
      moment: 'Nació cuando el agujero del pantalón favorito se convirtió en un parche con forma de cohete.',
      mischief: 'Cose bolsillos donde no caben bolsillos.',
      gift: 'Lo remienda tan bonito que te gusta más que antes.',
      wish: 'Un cohete sin chispa se queda en parche.',
      askTogether: '¿Qué cosa hemos arreglado tú y yo?',
      trick: 'Puntada mágica',
    },

    // ------------------------------------------------------------ the missing piece
    pieceful: {
      // pieza + feliz, as in its question
      name: 'Piezafeliz',
      moment: 'Nació un domingo de lluvia, cuando solo faltaba la pieza 500 de 500.',
      mischief: 'Se esconde bajo la alfombra, feliz de que nadie hable de otra cosa.',
      gift: 'Aparece en el momento justo y encaja.',
      wish: '¡Que llueva! Con sol nadie arma rompecabezas.',
      askTogether: '¿Qué pieza te falta hoy para estar feliz?',
      trick: 'Encaje perfecto',
    },
    jigsawyer: {
      // knows all about pieces, like a geólogo about stones
      name: 'Piezólogo',
      moment: 'Nació cuando nadie quería perderse la última pieza, y la pusieron a cuatro manos.',
      mischief: 'Desarma rompecabezas "para revisar una cosita".',
      gift: 'Sabe cómo encajan las cosas. Y las personas también.',
      wish: 'Quinientas piezas necesitan una mesa que no baile.',
      askTogether: '¿Qué nos sale genial en equipo?',
      trick: 'En mil piezas',
    },

    // ------------------------------------------------------------ the night light
    lampkin: {
      moment: 'Nació de una pregunta bajita: "¿Me dejas la luz encendida? ¿Solo un poquito?".',
      mischief: 'Se enciende a las 3 de la mañana para ver si falta alguien.',
      gift: 'Encoge la oscuridad. Solo un pasito, pero se nota.',
      wish: 'A las 3 de la mañana, hasta una lucecita se queda sin batería.',
      askTogether: '¿Cuál es tu luz favorita de la casa?',
      trick: 'Lucecita',
    },
    lampadour: {
      moment: 'Nació de la lámpara más fea de la casa, esa que está prohibido regalar.',
      mischief: 'Se pasa una hora peinándose la pantalla. Y luego apaga la luz.',
      gift: 'Con su luz, hasta las caras de sueño se ven bonitas.',
      wish: 'Con una flor en la pantalla, ya no quiere apagarse.',
      askTogether: '¿Qué cosa vieja de la casa tiene la mejor historia?',
      trick: 'Gran pantalla',
    },

    // ------------------------------------------------------------ barefoot at night
    blockle: {
      // tropezar + trapezoide
      name: 'Tropezoide',
      moment: 'Nació en el suelo del cuarto, un segundo antes de que lo encontrara un pie descalzo.',
      mischief: 'Espera en la oscuridad. Siempre con la punta hacia arriba.',
      gift: 'Puede ser casa, barco o pastel de cumpleaños.',
      wish: 'Con pantuflas, hasta da gusto encontrárselo.',
      askTogether: '¿Qué es lo mejor que has construido?',
      trick: 'Giro en punta',
    },
    ouchitect: {
      // ¡ay! + arquitecto
      name: 'Ayquitecto',
      moment: 'Nació cuando alguien de pies grandes pisó un bloque, saltó en un pie, no dijo ni "ay" y se sentó a ayudar con la torre.',
      mischief: 'Solo construye por donde pasa la gente.',
      gift: 'Diseña torres tan buenas que nadie quiere desarmarlas.',
      wish: 'Una torre así merece roca firme, no la alfombra del pasillo.',
      askTogether: 'Si pudieras hacernos un cuarto nuevo, ¿qué habría dentro?',
      trick: 'Ver las estrellas',
    },

    // ------------------------------------------------------------ the blanket roll
    blankito: {
      // manta + burrito. "Blankito" is heard as "blanquito", in the Caribbean a word about skin and money.
      name: 'Mantarrito',
      moment: 'Nació cuando enrollaron a alguien en una manta y ya nadie encontraba los pies.',
      mischief: 'Rueda por todo el pasillo y dice que es un medio de transporte.',
      gift: 'Deja un lado abierto, por si quieres entrar.',
      wish: 'Los pies están jugando a las escondidas. ¡A buscarlos!',
      askTogether: '¿Cuál es el rincón más calentito de la casa?',
      trick: 'Modo rollito',
    },
    bedgehog: {
      // cama + erizo
      name: 'Camerizo',
      moment: 'Nació cuando la persona más pequeña de la cama grande ocupó casi toda la cama.',
      mischief: 'Duerme en forma de X, de esquina a esquina.',
      gift: 'Calienta tu lado y luego te deja un rinconcito. Chiquitito.',
      wish: 'Parece una X. Con un buen sueño se enrolla y queda una O.',
      askTogether: '¿Cuánta cama necesitas? ¡A ver, enséñame!',
      trick: 'Estrella de mar',
    },

    // ------------------------------------------------------------ the midnight snack
    nibblin: {
      // mordisco
      name: 'Mordisquín',
      moment: 'Nació de la galleta que "ya estaba rota", así que no contaba.',
      mischief: 'Le da un mordisquito a cada cosa, con mucha educación.',
      gift: 'Sabe dónde están las galletas buenas y te lo dice al oído.',
      wish: 'Las galletas de los sueños tampoco cuentan.',
      askTogether: '¿Qué sabe más rico cuando se comparte?',
      trick: 'Mordisquito',
    },
    midnibble: {
      // medianoche + ñam
      name: 'Medianoñam',
      moment: 'Nació cuando dos personas se encontraron a medianoche frente al refrigerador y las dos dijeron que solo querían agua.',
      mischief: 'Abre el refrigerador solo para mirar la lucecita.',
      gift: 'Convierte una noche sin sueño en un pequeño picnic.',
      wish: '¿No habían dicho que solo querían agua?',
      askTogether: '¿Qué llevarías a un picnic de medianoche?',
      trick: 'Luz del refrigerador',
    },

    // ------------------------------------------------------------ singles: already exactly right
    couchameleon: {
      // sofá + camaleón
      name: 'Sofamaleón',
      moment: 'Nació entre los cojines del sofá, al lado de una moneda, una miga y el control remoto.',
      mischief: 'Es igualito al sofá, hasta que te sientas encima.',
      gift: 'Devuelve lo que perdiste. Hoy no, pero algún día.',
      wish: 'Siéntate despacito. Este sofá lo siente todo.',
      askTogether: '¿Qué crees que hay debajo de nuestro sofá?',
      trick: 'Ahora me ves',
    },
    hugworn: {
      // abrazo + corazón
      name: 'Abrazón',
      moment: 'Nació del peluche que iba a todas partes, hasta que quedó planito de tantos abrazos.',
      mischief: 'Se le cae una oreja y te escucha con la otra.',
      gift: 'Recuerda todos los cuentos que le contaste. Hasta el de la cuchara.',
      wish: 'Quedó planito de tantos abrazos, y todavía le cabe uno más.',
      askTogether: '¿Quién fue tu primer amigo de peluche?',
      trick: 'Abrazo planito',
    },
    yawnder: {
      // bostezo + cama: it wears its own bed, and yawns in it
      name: 'Bostecama',
      moment: 'Nació de un bostezo que le dio la vuelta a toda la mesa.',
      mischief: 'Salta de cara en cara. Tú ya estás bostezando, ¿verdad?',
      gift: 'Te avisa con cariño que ya es hora de dormir.',
      wish: 'Con la nariz fría no se puede bostezar. ¿O sí?',
      askTogether: '¿Puedes bostezar sin contagiarme?',
      trick: 'Bostezo gigante',
    },
    tuckatoo: {
      // arropar + cacatúa
      name: 'Arropatúa',
      moment: 'Nació de un "arrópame otra vez, pero ahora bien".',
      mischief: 'Arropa todo lo que ve: las cucharas, los zapatos, el perro de al lado.',
      gift: 'Te dobla la manta bajo los pies para que no se cuele el frío.',
      wish: 'Cuando nieva, hasta las cucharas piden que las arropen.',
      askTogether: '¿Qué no puede faltar antes de dormir?',
      trick: 'Doblar y arropar',
    },
    cinnamonk: {
      // canela + monje
      name: 'Canelonje',
      moment: 'Nació del olor que despierta a toda la casa, nariz por nariz.',
      mischief: 'Dice "paciencia, paciencia" y se come primero el centro.',
      gift: 'Inhala despacio... y exhala canela.',
      wish: 'Hace falta un poquito de viento para llegar a todas las narices.',
      askTogether: '¿Qué olor te hace sentir en casa?',
      trick: 'Soplo de canela',
    },

    // ------------------------------------------------------------ guardian and legend
    quiltimoth: {
      // manta + mariposa
      name: 'Mantariposa',
      moment: 'Nació cuando todas las camisetas que se quedaron pequeñas se cosieron en una sola colcha.',
      mischief: 'Dobla las alas y olvida todos los nombres que lleva cosidos por dentro.',
      gift: 'Abre las alas sobre la cama, y cada retazo cuenta un año.',
      wish: '¿Esa mancha verde en el retazo? Fue un partidazo.',
      askTogether: '¿Qué ropa vieja recuerdas con más cariño?',
      trick: 'Alas de retazos',
    },
    hushabye: {
      // arrorró (lullaby) + oso
      name: 'Arrorroso',
      moment: 'Nació de la primera canción de cuna. De la letra no se acuerda nadie. De la voz, todo el mundo.',
      mischief: 'Tararea media canción y se duerme antes del final.',
      gift: 'Bosteza, y salen estrellas nuevas.',
      wish: 'Con una cucharadita de miel canta hasta el final.',
      askTogether: '¿Qué canción te cantan o te cantaban para dormir?',
      trick: 'El primer arrorró',
    },
  },
};
