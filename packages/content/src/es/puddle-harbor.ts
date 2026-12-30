/**
 * Globe 3 in Spanish. The rules of the voice are in cozy-hollow.ts.
 *
 * - "El charco" is also what families on both shores call the ocean between them. Olalejos lives from that.
 * - Many jokes here are sayings that every grandparent knows, bent a little: "al mal tiempo, buenas botas", "poner su
 *   granito de arena", "el mundo es un pañuelo", "llegar a buen puerto". Change the sentence and the joke is gone.
 * - Two old nursery songs hide in Papelitán (the little boat that could not sail) and Dunevan (the keys at the bottom of the sea).
 *   They are sung on both shores, and both sentences are funny without the song: a boat that will not sail, keys in a dune.
 * - A bucket is a "balde", because of Baldegrino: "en balde" means "in vain".
 * - Ducks are always "patitos" and shells always "caracolas". The shorter words are rude in some countries.
 *   A caracola is what one holds to the ear. The flat shell on top of Castlump is not one, so it is "un regalito del mar".
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Puerto Charco',
  tagline: 'El charco más grande del mundo',
  description: 'Barquitos de papel en el muelle, faros que antes eran botas de lluvia y gaviotas que opinan de todo.',
  wellName: 'Pozo de la Botella Mensajera',
  intro: [
    /* nana */ 'Esto era un charquito de nada. Un día alguien saltó adentro. Luego alguien trajo un barco. Así empiezan los puertos.',
    /* wick */ '¡Botes! ¡Botas! ¡Gaviotas! Pero... ¿por qué el mar está leyendo un horario?',
    /* hurry */ '¡El mar siempre llegaba antes de tiempo! ¡Pues ya no! ¡Marea alta a las nueve! ¡Marea baja a las diez! ¡En punto!',
    /* nana */ 'Pobre mar, con lo que le gusta ir y venir. Ponte las botas. El capitán nos necesita.',
  ],
  outro: [
    /* bootswain */ '¡Ya me acuerdo! La marea se va, pero siempre vuelve. Una vez me trajo esta banderita.',
    /* hurry */ '¿Mi banderita? ¿La de mi castillo? ¡El mar llegó y yo no había terminado! Nunca hay tiem... ¡Me voy, me voy, me fui!',
    /* wick */ '¡Se le olvidaron los zapatos! Y mira sus huellas: ¡pasan por EN MEDIO del charco!',
    /* nana */ 'Ese día tenía seis años, y se enojó muchísimo con el mar. Vamos. El próximo globo huele a pan tostado.',
  ],
  stages: {
    'ph-01': {
      title: 'A ponerse las botas',
      intro: [/* wick */ 'Es muchísima agua para una llama tan chiquita. ¡Súbeme bien alto, por favor, y salpica con cariño!'],
    },
    'ph-02': {
      title: 'Marea alta, marea baja',
      intro: [/* nana */ 'La marea alta trae chapuzones y brisas. La marea baja, piedritas y melodías. Cada hora tiene su visita.'],
    },
    'ph-03': {
      title: 'Un salto por persona',
      match: 'Duelo en el charco',
      intro: [
        /* hurry */ '¡Fila para el charco! ¡Un salto por persona! ¡Prohibido salpicar! ¡Prisitas, el silbato!',
        /* wick */ '¿Un solo salto? ¡Los charcos no funcionan así! ¡Hora de un Duelo de Ánimos!',
      ],
      outro: [
        /* hurry */ '¿Todo el mundo a la vez? ¿Sin número? ¿Y por qué mis pantalones están...? ¡Me voy, me voy, me fui!',
        /* wick */ 'Se le cayó el silbato al charco. ¡Ahora el charco hace prrriii!',
      ],
    },
    'ph-04': {
      title: 'Deseos en una botella',
      outro: [/* wick */ 'Pedí menos viento. Una gaviota leyó mi deseo y le puso tres estrellas. De cien.'],
    },
    'ph-05': {
      title: 'Algo cruje',
      intro: [/* nana */ '¿Arena en los sándwiches? Entonces fue un buen día. ¿Quién quiere la mitad con caracola?'],
      outro: [/* wick */ '¡Una perla! Nana dice que es una gota de lluvia que decidió quedarse. Algunos amigos necesitan una para su Gran Brillo.'],
    },
    'ph-06': {
      title: 'Hasta el final del muelle',
      intro: [/* nana */ 'Este muelle mide lo mismo que tu cuento más largo. Cuéntalo por el camino. Sin prisa, por favor.'],
      outro: [/* wick */ '¡Con esa gorra, aquí mandas tú! Los patitos ya hicieron fila y esperan órdenes.'],
    },
    'ph-07': {
      title: '¿Quién vive debajo del muelle?',
      intro: [/* wick */ 'Con la marea baja se puede mirar debajo del muelle. Alguien nos saluda. ¡Con una pinza!'],
    },
    'ph-08': {
      title: 'Diez minutos por castillo',
      match: 'Duelo en la arena',
      intro: [
        /* hurry */ '¡Diez minutos por castillo! ¡Más rápido! Hay que terminarlo antes de que el mar... Digo: ¡siguiente! ¡Siguiente!',
        /* wick */ '¿Le viste la cara? De verdad quiere que alguien termine ese castillo.',
      ],
      outro: [/* nana */ 'De pequeño, siempre ponía una banderita roja en lo más alto de sus castillos.'],
    },
    'ph-09': {
      title: 'El mismo salto, pero más grande',
      intro: [/* nana */ 'Nadie crece de un solo salto. Es el mismo saltito, una y otra vez, hasta que un día sale grande.'],
    },
    'ph-10': {
      title: 'Diecinueve estrofas',
      match: 'Duelo marinero',
      intro: [
        /* hurry */ '¿Diecinueve estrofas? ¿Para una sola canción? ¡Con una basta! ¡La! ¡Listo! ¡Siguiente!',
        /* rushling */ '¡Siguiente! ¡Siguiente! ¡Siguiente! ...¿Y qué pasa en la segunda estrofa?',
      ],
      outro: [/* wick */ '¡Las Prisitas se doblaron como barquitos de papel! ¡La P se fue flotando! Las risitas ya van por la estrofa once.'],
    },
    'ph-11': {
      title: 'Al mismo paso',
      intro: [/* nana */ 'El capitán no les hace caso a los gritos. Pero a dos personas que caminan al mismo paso las oye siempre.'],
    },
    'ph-12': {
      title: 'El capitán de la bota',
      match: 'Botallena',
      intro: [
        /* hurry */ '"¿Cuál es la prisa?", decía el capitán. ¡La prisa SOY YO! Así que lo cubrí de Bruma. ¡Y la marea, puntual! Muy eficiente.',
        /* bootswain */ 'Toco la bocina, y la vuelvo a tocar... ¿A quién esperamos? Ya no me acuerdo.',
        /* wick */ '¡Entonces nos espera a TI y a MÍ! ¡Vamos! ¡Fuerte, con cariño y salpicando un poquito!',
      ],
      outro: [/* bootswain */ 'Qué cosquillas, hasta la punta de la bota. Acércate. Creo que esta canción me la sé...'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ jumping in puddles
    plippet: {
      moment: 'Nació en un charco, de un "¡con los zapatos nuevos, no!" que llegó un segundo tarde.',
      mischief: 'Salta dentro de sí mismo y grita: "¡Mira, mira! ¿Me viste? ¡Otra vez!".',
      gift: 'Dice "al mal tiempo, buenas botas" y te abre la puerta.',
      wish: '¡Plop! Una piedrita sí puede: no lleva zapatos nuevos.',
      askTogether: '¿Cómo suena un charco de los buenos?',
      trick: 'Plip chiquitito',
    },
    squelchior: {
      // Melchor, one of the Three Kings + charco
      name: 'Melcharco',
      moment: 'Nació cuando el charco resultó ser más hondo que las botas.',
      mischief: 'Hace "chof" a cada paso. En la biblioteca hace "¡CHOF!".',
      gift: 'Te exprime primero los calcetines y después el mal humor.',
      wish: '¡Calcetines secos! Hasta la biblioteca da las gracias.',
      askTogether: '¿Cuándo te empapaste por última vez? ¿Valió la pena?',
      trick: 'Chof, dos, tres',
    },
    splajesty: {
      // charco + majestad, and it sounds like a carcajada
      name: 'Charcajestad',
      moment: 'Nació el día en que alguien con corbata miró a la izquierda, miró a la derecha... y saltó también.',
      mischief: 'Toma tanto impulso que tiene que empezar en la calle de al lado.',
      gift: 'Deja que los adultos vuelvan a tener seis años. Justo lo que dura un salto.',
      wish: 'Para un salto real, trompetas: ta-ta-ta... ¡chof!',
      askTogether: '¿Qué deberían hacer los adultos mucho más a menudo?',
      trick: 'Chapuzón real',
    },

    // ------------------------------------------------------------ are we there yet?
    yetyet: {
      // ¿ya llegamos? It grows up into ¿falta mucho?
      name: 'Yallegamos',
      moment: 'Nació en el primer semáforo, a dos minutos de casa: "¿Ya llegamos?".',
      mischief: 'Lo pregunta otra vez en el siguiente poste. Y en el siguiente. Y de noche, en la bañera.',
      gift: 'Hasta en la parte más aburrida del camino encuentra un perro con suéter.',
      wish: 'Mientras mastica, no pregunta. ¡Alcanza para dos postes!',
      askTogether: '¿Cuál fue la caminata más larga de tu vida?',
      trick: '¿Por dónde?',
    },
    muchlonger: {
      // ¿falta mucho?
      name: 'Faltamucho',
      moment: 'Nació en un embotellamiento, cuando ya no quedaban uvas, ni canciones, ni buenas ideas.',
      mischief: 'Si preguntas "¿falta mucho?", contesta: "Sí, soy yo".',
      gift: 'Se sabe un juego para cada kilómetro, hasta para esos donde no hay nada de nada.',
      wish: 'Te duermes en el auto y, al despertar, ya no falta nada.',
      askTogether: '¿Qué juego hace más corto un camino largo?',
      trick: 'Más largo todavía',
    },
    seahoy: {
      // "¡mar a la vista!"
      name: 'Maralavista',
      moment: 'Nació en la última colina: "¡El mar! ¡Yo lo vi primero!". Quien manejaba el autobús, que lo ve primero todos los días, no dijo nada.',
      mischief: 'Grita "¡el mar!" cada vez que ve un charco, un lavamanos o un vaso de agua.',
      gift: 'Te sube bien alto para que, esta vez, de verdad lo veas tú primero.',
      wish: '¡Mar a la vista! En un vaso, sí, ¡pero yo lo vi primero!',
      askTogether: '¿Qué te hizo gritar "¡mira!" hoy?',
      trick: '¡Ahí está!',
    },

    // ------------------------------------------------------------ sandcastle against tide
    castlump: {
      moment: 'Nació debajo de un balde que alguien levantó muy, muy despacito. Medio castillo se quedó adentro.',
      mischief: 'Dice que es un palacio. Todo el mundo ve un balde, pero nadie se lo dice.',
      gift: 'Se cae, se levanta y se pone de corona un regalito del mar.',
      wish: 'Con una banderita al viento, ya nadie ve un balde.',
      askTogether: '¿Qué te salió muy distinto de como lo imaginabas?',
      trick: 'Derrumbito',
    },
    moatilda: {
      moment: 'Nació diez minutos antes de que llegara el mar, cuando cuatro personas cavaban con una palita, dos cucharas y una chancla.',
      mischief: 'Grita "¡más ancho, más ancho!" desde la torre más alta. La palita, ni la toca.',
      gift: 'No deja pasar ni una ola hasta que terminas la frase.',
      wish: 'Esas dos cucharas, en realidad, eran para el helado.',
      askTogether: '¿Qué quieres tanto que le harías un foso alrededor?',
      trick: 'Burbujas en el foso',
    },
    castleaway: {
      // castillo + lejos
      name: 'Castilejos',
      moment: 'Nació cuando la marea se llevó el castillo y alguien, en vez de llorar, le dijo adiós con la mano.',
      mischief: 'Se va sin avisar y manda postales empapadas.',
      gift: 'Te enseña que algo puede irse y seguir siendo tuyo.',
      wish: 'Cierra los ojos: ahí está otra vez, con todas sus torres.',
      askTogether: '¿Qué cosa ya no está, pero todavía te hace sonreír?',
      trick: 'Soltar amarras',
    },

    // ------------------------------------------------------------ songs in the car
    hummit: {
      // tararear + cangrejo ermitaño
      name: 'Tarareño',
      moment: 'Nació un lunes, cuando alguien tarareó en el autobús. El viernes ya tarareaba todo el autobús.',
      mischief: 'Se muda a tu oreja y no paga alquiler.',
      gift: 'Cuando no hay nadie más, te hace la segunda voz.',
      wish: 'Vive gratis en tu oreja, y ahora hasta tiene calefacción.',
      askTogether: '¿Qué canción no se te sale de la cabeza?',
      trick: 'Canción pegajosa',
    },
    crabaret: {
      // cangrejo + jazz. A "cabaret" is a place for grown-ups
      name: 'Cangrejazz',
      moment: 'Nació con el "¡otra vez!" número veintitrés, cuando quien manejaba se dio cuenta de que también estaba cantando.',
      mischief: 'Aprieta "otra vez" con la pinza grande. El botón ya se rindió.',
      gift: 'Encuentra la única canción del mundo que le gusta a todo el auto.',
      wish: 'El botón se había rendido. Una chispita y... ¡otra vez!',
      askTogether: '¿Qué te gusta que nadie adivinaría?',
      // cancán + cangrejo
      trick: 'Cancangrejo',
    },
    chorustacean: {
      // coro + crustáceo
      name: 'Corustáceo',
      moment: 'Nació en un semáforo en rojo, con las ventanillas abajo, cuando el auto de al lado se sumó al coro.',
      mischief: 'Canta a cuatro voces. Tres se van inventando la letra.',
      gift: 'En su coro todo el mundo tiene voz, hasta quien solo se sabe el "la, la, la".',
      wish: 'Semáforo, no te pongas verde: ¡todavía falta el coro!',
      askTogether: '¿Qué podemos hacer mientras esperamos la luz verde?',
      trick: '¡Ventanillas abajo!',
    },

    // ------------------------------------------------------------ one pair of swimming shorts and its long day
    brrmuda: {
      moment: 'Nació en el mar, en el segundo exacto en que el agua fría llegó a la bermuda.',
      mischief: 'Grita "¡el agua está d-d-deliciosa!" y los dientes le hacen taca-taca-taca.',
      gift: 'Entra primero y grita por dos.',
      wish: 'El agua está d-d-deliciosa. La toalla está deliciosa.',
      askTogether: '¿Cómo entras al agua fría: de un salto o dedito por dedito?',
      trick: 'Piel de gallina',
    },
    modestowel: {
      // modesto + toalla
      name: 'Modestoalla',
      moment: 'Nació detrás de una toalla, donde alguien se cambiaba en un solo pie. El viento quería ayudar.',
      mischief: 'Se esconde detrás de sí mismo y pregunta si hay alguien mirando.',
      gift: 'Te hace una pared de toalla y mira para otro lado.',
      wish: 'Cuatro piedras en las puntas. El viento ya ayudó bastante.',
      askTogether: '¿Qué sabes hacer en un solo pie?',
      trick: '¡No mires!',
    },
    soggabond: {
      // empapado + nauseabundo
      name: 'Empapabundo',
      moment: 'Nació en la mochila de natación que se quedó en el pasillo de un jueves al siguiente.',
      mischief: 'Abre la cremallera un centímetro, y la familia se va a vivir a la cocina.',
      gift: 'Se cuelga al sol hasta que vuelve a oler a vacaciones.',
      wish: '¡Suerte, florecita! Fue una semana entera en la mochila.',
      askTogether: '¿Qué es lo más apestoso de nuestra casa ahora mismo?',
      trick: 'Aliento de jueves',
    },

    // ------------------------------------------------------------ sand in everything
    grittle: {
      moment: 'Nació en un sándwich de queso que no tenía por qué crujir.',
      mischief: 'Se mete en las papitas, en el libro, en la oreja izquierda y en la cama limpia.',
      gift: 'Pone su granito de arena: uno por cada día bueno, en el rincón de tu bolsillo.',
      wish: '¿Quién te deja arenita en los ojos de noche? ¡Adivina!',
      askTogether: '¿En qué lugar rarísimo has encontrado arena?',
      trick: '¡Crac!',
    },
    sandalune: {
      moment: 'Nació mucho después del verano, cuando alguien volteó una sandalia y cayó una playa chiquita.',
      mischief: 'De un granito de arena hace una montaña en cada cuarto. La otra sandalia no vio nada.',
      gift: 'Un martes gris cualquiera, te devuelve un minuto de verano.',
      wish: '¡No barras todavía! Primero, un castillo en el pasillo.',
      askTogether: '¿Cuál fue el mejor día de las últimas vacaciones?',
      trick: 'Lluvia de arena tibia',
    },
    dunevan: {
      moment: 'Nació en el asiento de atrás, el año en que la familia guardó la aspiradora y dijo: "Ya tenemos playa".',
      mischief: 'Se tragó las llaves del auto. No están en el fondo del mar: están en la tercera duna.',
      gift: 'Lleva la playa a todas partes: donde se estaciona, ya llegamos.',
      wish: 'Algo brilla en la tercera duna a la izquierda: ¡las llaves!',
      askTogether: '¿Qué hay en el fondo de nuestra mochila? ¡Primero adivina y luego mira!',
      trick: '¿Dónde están las llaves?',
    },

    // ------------------------------------------------------------ the call from the beach
    helloyster: {
      // hola + ostra
      name: 'Holostra',
      moment: 'Nació de una mano pequeña, una caracola y tres palabras: "Es para ti".',
      mischief: 'Suena a la hora de la cena. Es la luna otra vez, y otra vez se equivocó de número.',
      gift: 'Te comunica con dinosaurios, nubes y bisabuelas.',
      wish: 'Los dinosaurios hablan horas y horas. ¡A cargar la caracola!',
      askTogether: 'Si ahora mismo sonara una caracola, ¿quién te gustaría que fuera?',
      trick: 'Es para ti',
    },
    clamute: {
      // silencio + ostra. It grows out of Holostra: first it says hola, then nobody can hear it. ("Callostra" sounds like calostro)
      name: 'Silenciostra',
      moment: 'Nació al final de la mejor historia de la tía, cuando toda la pantalla gritó: "¡No se te oye!".',
      mischief: 'Habla diez minutos sin sonido y luego pregunta: "¿Quedó claro?".',
      gift: 'Te oye hasta cuando no te sale la voz.',
      wish: 'Las flores tampoco hacen ruido, y se les entiende todo.',
      askTogether: '¿Qué quisiste decir hoy que nadie oyó?',
      trick: 'Discurso en silencio',
    },
    farawave: {
      // hola + ola + lejos, and together it sounds like "a lo lejos" (far away)
      name: 'Olalejos',
      moment: 'Nació de un teléfono que alguien acercó a las olas, para una persona que no podía estar ahí.',
      mischief: 'Contesta todo con tres segundos de retraso. Es que viene de lejos.',
      gift: 'Lleva tu voz al otro lado del charco, hasta la persona en quien piensas.',
      wish: '¡Abrazo enviado! Llega en tres segundos: viene de lejos.',
      askTogether: '¿A quién le encantaría estar aquí ahora mismo?',
      trick: '¿Oyes el mar?',
    },

    // ------------------------------------------------------------ the bath duck
    rubberta: {
      moment: 'Nació en una bañera que ya no tenía agua, cuando alguien explicó: "Es que todavía estoy nadando".',
      mischief: 'Se mete debajo de la alfombrita del baño hasta que una persona muy seria le pone el pie encima. ¡Cuic!',
      gift: 'Siempre sale a flote. En los días malos te enseña cómo.',
      wish: 'En los sueños nadie quita el tapón de la bañera.',
      askTogether: 'De todo lo que flota, ¿qué te gusta más?',
      trick: 'Barba de espuma',
    },
    armaduck: {
      // flota (a fleet, and it floats) + ¡cuac!
      name: 'Flotacuac',
      moment: 'Nació el día en que el patito de la bañera vio el mar por primera vez y preguntó: "¿Quién dejó el agua corriendo?".',
      mischief: 'Dice que es una flota. Es uno solo, pero flotar, flota.',
      gift: 'Cuando algo es muy grande y muy nuevo, va nadando delante de ti.',
      wish: 'Primero el agua, ahora el sol. ¿Quién lo dejó encendido?',
      askTogether: '¿Qué resultó ser mucho más grande de lo que esperabas?',
      trick: 'Flota de uno',
    },

    // ------------------------------------------------------------ paper boats
    skippaper: {
      // papelito + capitán
      name: 'Papelitán',
      moment: 'Nació de una lista de compras doblada en forma de barquito. Nadie se acordó de la leche.',
      mischief: 'Es un barquito chiquitito que no quiere, que no quiere navegar. Ya vio lo que el agua le hace al papel.',
      gift: 'Se lleva tus preocupaciones a bordo. Por ti, hasta se moja.',
      wish: 'Nadie pensó en la leche. En las galletas, todo el mundo.',
      askTogether: '¿Qué preocupación mandarías lejos en un barquito?',
      trick: '¡Y navegó!',
    },
    origamiral: {
      moment: 'Nació cuando todo el periódico se hizo a la mar y la abuela solo había leído el pronóstico del tiempo.',
      mischief: 'Busca su barco por todo el puerto. Lo lleva puesto de sombrero.',
      gift: 'Dobla las malas noticias en barquitos y las lleva a buen puerto.',
      wish: 'La abuela sí leyó una página. Decía: ¡mañana, sol!',
      askTogether: '¿Qué buscamos siempre por toda la casa y está ahí mismo?',
      trick: 'Sombrero, barco, sombrero',
    },

    // ------------------------------------------------------------ the hole at the beach, never deeper than the knees
    spadoodle: {
      moment: 'Nació de dos palitas iguales como dos gotas de agua. Solo que una era roja.',
      mischief: 'Cava siempre justo donde alguien acaba de estirar su toalla.',
      gift: 'Cuenta hasta veinte y te presta la roja. De verdad.',
      wish: 'Dos gelatinas, y las dos son rojas. ¡Qué paz!',
      askTogether: '¿Qué color quieres siempre, y por qué?',
      trick: 'Cava, cava, cava',
    },
    holedini: {
      // hoyo + the famous escape artist
      name: 'Hoyudini',
      moment: 'Nació cuando alguien grande dijo "te ayudo un minuto" y, dos horas después, era la única persona que seguía cavando.',
      mischief: 'Desaparece todas las noches y dice que es magia. Es la marea.',
      gift: 'Cuando el hoyo te llega a las rodillas, deja de cavar, y el mar sube solito. ¡Tachán!',
      wish: '"¡Un minutito más!", dice quien solo vino a ayudar.',
      askTogether: 'Si caváramos hasta el otro lado del mundo, ¿quién nos saludaría?',
      trick: 'Nada por aquí',
    },

    // ------------------------------------------------------------ the bucket with a hole
    leakaboo: {
      // balde + ¡cucú!
      name: 'Baldecucú',
      moment: 'Nació a medio camino entre el mar y el castillo de arena, cuando de repente el balde ya no pesaba nada.',
      mischief: 'Viene corriendo desde el mar, llega con tres gotas y susurra: "Tarán".',
      gift: 'Deja un hilito de agua en el camino para que siempre sepas volver.',
      wish: 'Tres gotas, tres notas: plin, plon, ¡tarán!',
      askTogether: '¿Qué cosa tiene un agujero y la quieres igual?',
      trick: 'Hola, hoyo',
    },
    pailgrim: {
      // balde + peregrino
      name: 'Baldegrino',
      moment: 'Nació en el viaje número treinta con el balde, porque el hoyo de la arena todavía tenía sed.',
      mischief: 'Sube el mar a la playa, balde por balde. El mar se vuelve a bajar solito.',
      gift: 'Sabe que basta con un balde a la vez, y que ningún viaje es en balde.',
      wish: 'Treinta viajes goteando, y el camino se llenó de flores.',
      askTogether: '¿Qué camino se saben tus pies de memoria?',
      trick: 'Camino de flores',
    },

    // ------------------------------------------------------------ umbrella against wind
    paragusto: {
      moment: 'Nació cuando el viento volteó un paraguas y a todo el mundo le dio risa. Menos a quien iba debajo.',
      mischief: 'Se abre en las tiendas, en los autobuses y, una vez, dentro de un auto muy pequeño.',
      gift: 'Se llena de lluvia e invita a los gorriones a bañarse a gusto.',
      wish: 'Dale la vuelta y llénalo. ¡Los gorriones ya trajeron toalla!',
      askTogether: '¿Qué te ayuda cuando todo el mundo se ríe y tú no?',
      trick: '¡Al revés!',
    },
    umbrellope: {
      // sombrilla + antílope
      name: 'Sombrílope',
      moment: 'Nació el día en que la sombrilla se escapó con el viento, y cinco personas que no se conocían corrieron detrás.',
      mischief: 'Salta por encima de picnics, castillos y una abuela que sigue leyendo.',
      gift: 'Les da sombra a las cinco personas que corrieron detrás.',
      wish: 'La sombrillita del helado no se escapa. Por ahora.',
      askTogether: '¿Detrás de qué correrías a toda velocidad?',
      trick: 'Sombra para toda la playa',
    },

    // ------------------------------------------------------------ carrying everything
    portakid: {
      // cargar + cabrita, the little one of Cargabra
      name: 'Cargabrita',
      moment: 'Nació de un "¡yo llevo la maleta!". Cincuenta pasos después, alguien llevaba la maleta... y a ti.',
      mischief: 'Empaca una ramita, tres piedras y media galleta "para el camino".',
      gift: 'Lleva la cosa más pequeña del mundo como si fuera de oro.',
      wish: '¡Batería llena! Alcanza para cincuenta pasos. Faltan mil.',
      askTogether: '¿Qué es lo más pesado que has cargado en tu vida?',
      trick: '¡Qué fuerza!',
    },
    cargoat: {
      // cargar + cabra
      name: 'Cargabra',
      moment: 'Nació camino a la playa, cuando una sola persona cargó con todo. Hacer dos viajes es de principiantes.',
      mischief: 'Dice "yo cargo, yo cargo" y pierde una toalla cada diez pasos.',
      gift: 'Agarra lo más pesado y nunca dice cuánto pesa.',
      wish: 'En el fondo de la bolsa más pesada: ¡algo bien frío!',
      askTogether: '¿Qué podríamos dejar en casa la próxima vez?',
      trick: 'Todo en un solo viaje',
    },

    // ------------------------------------------------------------ singles: already exactly right
    critigull: {
      // gaviota + opina
      name: 'Gaviopina',
      moment: 'Nació cuando alguien agitó una papa frita en el aire para explicar algo muy importante. Nunca supimos qué.',
      mischief: 'Le pone dos estrellas a tu almuerzo y se lo come igual.',
      gift: 'Grita por todo el puerto lo bueno que hay en ti.',
      wish: 'Al almuerzo, dos estrellas. Al postre, ¡cinco!',
      askTogether: '¿Qué merece cinco estrellas hoy?',
      trick: 'Cinco estrellas',
    },
    stayfish: {
      // ¡me quedo! + estrella
      name: 'Quedestrella',
      moment: 'Nació de un "ya es hora de irnos", cuando una persona pequeña se acostó en la arena y empezó a pesar como un piano.',
      mischief: 'Dice "yo ya vivo aquí" y ya puso su propio buzón.',
      gift: 'Se despide como se debe: de esta ola, y de esta, y de esta otra.',
      wish: '¡Llegó carta al buzón nuevo! La trajo el viento.',
      askTogether: '¿De qué lugar te cuesta más irte?',
      trick: 'Voltereta en cámara lenta',
    },
    foghankie: {
      // trompa + pañuelo
      name: 'Trompañuelo',
      moment: 'Nació el día en que el abuelo se sonó la nariz en el puerto y dos barcos le contestaron.',
      mischief: 'Suena como un barco en el momento más callado, y después se dobla con toda elegancia.',
      gift: 'El mundo es un pañuelo, y te guarda la esquinita seca.',
      wish: 'Una flor... ¡a-a-achís! Dos barcos contestan: "¡Salud!".',
      askTogether: '¿Quién hace el ruido más fuerte de nuestra familia? ¿Y cómo suena?',
      trick: 'Contestan dos barcos',
    },
    wheezebra: {
      // cebra + ¡uf!
      name: 'Cebruf',
      moment: 'Nació después de cuatrocientos soplidos, cuando quien soplaba ya veía estrellas y la cebra todavía no tenía patas.',
      mischief: 'Se quita el tapón y sale volando por el cuarto con un ruido tontísimo.',
      gift: 'Respira contigo, adentro y afuera, hasta que el mundo deja de dar vueltas.',
      wish: '¡Cuatrocientos soplidos, y había un inflador eléctrico!',
      askTogether: '¿Por qué cosa vale la pena quedarse sin aliento?',
      trick: 'Perdón, fue el tapón',
    },
    ringadinghy: {
      // remo + remolino + lindo
      name: 'Remolindo',
      moment: 'Nació en un bote que solo daba vueltas: alguien remaba, alguien cantaba y alguien cuidaba las galletas.',
      mischief: 'Le pregunta el camino a un patito. Siempre es el mismo patito.',
      gift: 'Te da vueltas y más vueltas hasta que llegas justo adonde querías: aquí.',
      wish: '¡Novena vuelta! Y ahora el patito también pide boleto.',
      askTogether: 'En nuestro bote, ¿quién rema, quién lleva el timón y quién canta?',
      // remo (oar) + remolino (whirl)
      trick: 'Remo, remo... ¡remolino!',
    },

    // ------------------------------------------------------------ guardian and legend
    bootswain: {
      // bota + ballena: a boot full to the brim, "bota llena"
      name: 'Botallena',
      moment: 'Nació de una bota vieja que salió del agua en vez de un pez. El cuento crece cada verano: ahora la bota trae una ballena.',
      mischief: 'Cada cinco minutos toca la bocina y grita: "¡Zarpamos!". No zarpa nunca.',
      gift: 'Hace esperar a todo el puerto hasta que la persona más pequeña encuentra sus dos zapatos.',
      wish: 'Nunca zarpa. ¡Claro! Con tantas flores ya echó raíces.',
      askTogether: '¿A quién esperamos siempre, y por qué?',
      trick: 'La fuente del capitán',
    },
    tidelia: {
      moment: 'Nació lejos de cualquier playa, cuando alguien te dio una caracola y dijo: "Escucha". Y ahí estaba el mar entero.',
      mischief: 'Susurra tan bajito que todo el puerto tiene que aguantar la respiración.',
      gift: 'Te pone el mar en la oreja, en plena ciudad, en pleno lunes.',
      wish: 'Caracola en la oreja, pies en un balde: ¡lunes de playa!',
      askTogether: '¿Qué sonido te gustaría guardar para siempre?',
      trick: 'El mar entero',
    },
  },
};
