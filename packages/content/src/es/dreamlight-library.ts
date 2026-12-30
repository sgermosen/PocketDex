/**
 * Globe 8 in Spanish, the last one. The rules of the voice are in cozy-hollow.ts.
 *
 * - "Duermevela" is the half-sleep of everybody who reads one more page. A child hears "duerme" (sleeps) and "vela" (candle).
 * - Poquitock says only "tock", in many moods. He waits for a "tic", and in the last scene somebody says it.
 * - "¡Siguiente!" is the Count's word until the stories take it away from him: "el capítulo siguiente".
 * - His exit line breaks at the foot of the tower: "Me voy, me voy... a caminar un poco". In the end he knows why he was
 *   always leaving: "solo me quedó la prisa".
 * - Nadiecito, Alguiencito and Todomundito are what a child calls them. "Nadie" with a capital letter is the oldest joke of all: it is a name.
 * - The torch under the covers is a flashlight, so here "linterna" is the right word. Wick still lives in a "farol".
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Biblioteca Duermevela',
  tagline: 'Miles de libros y ningún techo',
  description: 'Las montañas son libros, los puentes son marcapáginas y la luna pasa como una página cuando alguien pide una más.',
  wellName: 'Pozo del Tintero',
  intro: [
    /* nana */ 'La Biblioteca Duermevela. No le puse techo: los buenos cuentos siempre se salen por arriba.',
    /* wick */ '¡La luna tiene una esquina doblada, como una página! Pero mira los libros... ¿por qué están tan delgaditos?',
    /* hurry */ '¡Descongelados! ¡Los seis relojes! Y acorté todos los cuentos: "Había una vez, colorín colorado". ¡Nueve minutos menos por noche! Muy eficiente.',
    /* nana */ 'Qué curioso. A los siete años pedía otro capítulo todas las noches. Él y su relojito.',
  ],
  outro: [
    /* tock */ 'Tock.',
    /* hurry */ '...¿Tic? ¡Eres tú! Salí corriendo a buscarte. Luego se me olvidó por qué, y solo me quedó la prisa.',
    /* nana */ 'Quítate los relojes, mi niño. La sopa está calentita, y tu silla sigue siendo tu silla.',
    /* wick */ '¡Fuera los seis relojes! Y entonces pidió un segundo... ¡un segundo plato de SOPA! Ahora pasea con Poquitock. Despacito. Si te los encuentras, ¡salúdalos!',
    /* nana */ 'El domingo usamos por fin aquel boleto. "Pasan dos, alguien grande y alguien pequeño". Dimos tres vueltas, y todavía discutimos quién era quién.',
  ],
  stages: {
    'dl-01': {
      title: 'Había una vez un paseo',
      intro: [/* wick */ 'Todos los cuentos empiezan con un primer paso. Yo pongo la luz y tú pones los pies.'],
    },
    'dl-02': {
      title: '¡Falta la cabra!',
      intro: [/* nana */ 'Alguien se saltó dos páginas. ¿Oyes eso? Es una cabra muy ofendida.'],
    },
    'dl-03': {
      title: 'En el fondo del tintero',
      outro: [
        /* narrator */ 'Desde el fondo del pozo, algo dice muy bajito: "Tock".',
        /* wick */ '¿El pozo dijo "tock"? Los pozos no dicen "tock". Los pozos dicen "plop".',
      ],
    },
    'dl-04': {
      title: 'La hora del cuento en diez segundos',
      match: 'Duelo a la hora del cuento',
      intro: [
        /* hurry */ '¡Siéntense, escuchen, fin! La hora del cuento ahora dura diez segundos. ¡Prisitas, repartan los finales!',
        /* rushling */ '¡Siguiente! ¡Siguiente! Sigui... Un momento. ¿Qué pasó con la cabra?',
        /* wick */ '¡Vamos a animar hasta que pidan a gritos otro capítulo!',
      ],
      outro: [
        /* hurry */ '¿Que quieren oír el capítulo SIGUIENTE? ¡Esa palabra es MÍA! ¡Me voy, me voy, me fui!',
        /* wick */ 'Se le olvidó un libro de la biblioteca. ¡Había que devolverlo hace cuarenta años! ¡Eso sí que es llegar tarde!',
      ],
    },
    'dl-05': {
      title: 'Una página para guardar',
      intro: [/* nana */ 'Mira, un dibujo en su viejo libro: un niño pequeño y un reloj con un corazón. Esta página la guardamos.'],
      outro: [/* wick */ '¡Un marcapáginas de estrella! Marca la mejor página. Algunos amigos necesitan uno para su Gran Brillo.'],
    },
    'dl-06': {
      title: 'El puente marcapáginas',
      intro: [/* wick */ '¡Una cinta sobre un precipicio de libros! Quiero cerrar los ojos, pero entonces nos quedamos a oscuras tú y yo.'],
      outro: [/* nana */ 'Qué bien te queda esa bata. Tiene veinte bolsillos, todos para guardar preguntas.'],
    },
    'dl-07': {
      title: 'El capítulo siguiente',
      intro: [/* nana */ 'Cuando un amigo tiene su Gran Brillo, no te preocupes. El chiquito sigue ahí, en la página uno.'],
    },
    'dl-08': {
      title: 'Récord mundial de pasar páginas',
      match: 'Duelo en la sala de lectura',
      intro: [
        /* hurry */ '¿Quién lee más rápido? ¡Página, página, página! ¡Lo que dice no importa!',
        /* nana */ 'Una vez él se quedó mirando la misma página una tarde entera. Había un caracol.',
      ],
      outro: [
        /* rushling */ '¡Leímos una página! ¡Dos veces! ¡Despacito! ¡Tenía un caracol!',
        /* hurry */ '¿Dos veces? ¿A PROPÓSITO? Yo antes... ¡No! ¡No hay tiempo! ¡Me voy, me voy, me fui!',
        /* wick */ 'Se le olvidó una Prisita. Se queda hasta el final del capítulo. Sin ninguna prisa.',
      ],
    },
    'dl-09': {
      title: 'Un estante lleno de amigos',
      outro: [
        /* narrator */ 'Detrás del estante más alto, algo hace: "Tock. Tock".',
        /* wick */ '¡Yo no fui! Yo hago fff.',
      ],
    },
    'dl-10': {
      title: 'Al pie de la torre',
      match: 'Duelo del tictac',
      intro: [
        /* hurry */ '¡A la torre no! ¡Allá arriba no hay nada! Solo un reloj viejo y... ¡y nada más!',
        /* wick */ 'Le tembló la voz. Yo de temblar sé mucho. Soy una llama.',
      ],
      outro: [
        /* hurry */ 'Una vez perdí algo. No recuerdo qué. Me voy, me voy... a caminar un poco.',
        /* nana */ '¿Viste? Se fue caminando. No lo veía caminar desde que tenía siete años.',
      ],
    },
    'dl-11': {
      title: 'Cuando era chiquito',
      intro: [
        /* nana */ 'Tenía siete años y un reloj bajo el brazo. El reloj estaba roto, y nunca llegaron tarde. Ni una sola vez.',
        /* narrator */ 'Allá arriba, por encima de los estantes, algo contesta: "¿Tock?".',
        /* wick */ '¡Eso vino de lo más alto de la torre!',
      ],
    },
    'dl-12': {
      title: 'La hora que no quería terminar',
      match: 'Chronocle',
      intro: [
        /* hurry */ '¡Un Conde, tres Prisitas y un reloj enorme! ¡Terminemos con esto! ¡Rapidito!',
        /* rushling */ '¡Presente! ¡Presente! Pres... Shhh, un momentito. Ya casi llegamos al final del capítulo.',
        /* chronocle */ 'Tarde. Tarde. Tarde. ¿Hubo alguna vez una hora buena? No recuerdo ninguna.',
        /* wick */ 'Este es el último Duelo de Ánimos. No estoy tiritando. Estoy titilando.',
      ],
      outro: [
        /* chronocle */ 'Acércate. Ya me acuerdo. Mis mejores horas fueron aquellas en que nadie me miraba.',
        /* hurry */ '¡Se me doblan las rodillas! ¡El suelo se acerca! ¿Qué me está pasando?',
        /* wick */ 'Eso se llama sentarse. ¡Tienes un talento natural!',
        /* narrator */ 'Detrás de la rueda más grande del reloj, algo pequeñito lleva años esperando. Le tiendes la mano.',
      ],
    },
  },
  creatures: {
    // ------------------------------------------------------------ one more chapter
    readish: {
      // leerá (will read) + rábano
      name: 'Leerábano',
      moment: 'Nació de un trato en la cena: tres bocados más de rábano por tres páginas más de cuento.',
      mischief: 'Dice que las páginas con dibujo grande no cuentan. Y las de dibujo chiquito, tampoco.',
      gift: 'Te da hambre de otra página y, un poquito, hasta de rábano.',
      wish: 'Los libros tienen hojas. Este, además, tiene flores.',
      askTogether: '¿Qué darías por un capítulo más?',
      trick: 'Porfa, porfa',
    },
    pageturnip: {
      moment: 'Nació de un "bueno, otro capítulo". Quien lo dijo ya había contado las páginas a escondidas.',
      mischief: 'Cada vez que miras el reloj, le crece otra página.',
      gift: 'Siempre tiene escondida una página más, para cuando de verdad, de verdad la necesitas.',
      wish: 'Otro capítulo. Y un vaso de agua. Y otro capítulo...',
      askTogether: '¿Qué historia se te hizo cortísima?',
      trick: 'Capítulo extralargo',
    },
    artichapter: {
      // alcachofa + capítulo
      name: 'Alcapítulo',
      moment: 'Nació a las once y media de la noche, porque un libro no se cierra a diez páginas del final. Es casi una ley.',
      mischief: 'Dice "solo diez páginas más". Lo viene diciendo desde las nueve.',
      gift: 'Se abre hoja por hoja hasta llegar al corazón. Esa parte es para dos.',
      wish: 'La página la pasó el viento. ¡Había que seguir leyendo!',
      askTogether: '¿Qué cuento le regalarías a alguien que quieres?',
      trick: 'Hoja por hoja',
    },

    // ------------------------------------------------------------ reading under the covers
    covertorch: {
      // manta + linterna
      name: 'Mantinterna',
      moment: 'Nació debajo de una manta, un minuto después del "¡a dormir!", con una linterna y el capítulo nueve.',
      mischief: 'Oye pantuflas en el pasillo. Clic. "¿Linterna? ¿Qué linterna?".',
      gift: 'Hace un día chiquito y redondo en medio de la noche.',
      wish: 'Nueve capítulos debajo de una manta. ¡Aire, por favor!',
      askTogether: '¿Qué te encanta hacer cuando ya deberías estar durmiendo?',
      trick: 'Rayito secreto',
    },
    shineanigan: {
      // travieso + luz
      name: 'Travieluz',
      moment: 'Nació cuando se abrió la puerta. La luz estaba apagada, y los ojos, cerrados. Demasiado cerrados.',
      mischief: 'Ronca fuerte para demostrar que duerme. Entre ronquido y ronquido, pasa la página.',
      gift: 'Te levanta una esquinita de la manta, aunque solo hayas venido a decir "¡a dormir!".',
      wish: 'Si de verdad duermes, ¿por qué tarareas la canción?',
      askTogether: '¿Cuál es el mejor escondite de la casa?',
      trick: 'Ya me dormí',
    },
    wattaknight: {
      // valiente + linterna
      name: 'Valienterna',
      moment: 'Nació la noche en que la linterna alumbró más que nunca. Alguien que siempre lo supo le había puesto baterías nuevas.',
      mischief: 'Vigila el pasillo en pantuflas de metal. Clanc. Clanc. Shhh. Clanc.',
      gift: 'Lo sabe todo, no dice nada y deja la puerta un poquito abierta.',
      wish: 'Sobre la nieve, ni las pantuflas de metal hacen clanc.',
      askTogether: '¿Qué crees que ya noté de ti, sin decir nada?',
      trick: 'Batería llena',
    },

    // ------------------------------------------------------------ imaginary friends
    nobodear: {
      // nadie, but a very dear one
      name: 'Nadiecito',
      moment: 'Nació de una pregunta: "¿Con quién hablas?". "¡Con nadie!". Y Nadie saludó con el sombrero.',
      mischief: 'Está justo detrás de ti. No, del otro lado. No, del OTRO otro lado.',
      gift: 'Siempre quiere jugar a lo mismo que tú. ¡Qué casualidad!',
      wish: '¿Quién quiere la última galleta? ¡Nadie! Toma, Nadie.',
      askTogether: '¿Con quién hablas cuando no hay nadie?',
      trick: 'Aquí no hay nadie',
    },
    somebodear: {
      // alguien, no longer nobody
      name: 'Alguiencito',
      moment: 'Nació en el autobús, cuando quien manejaba miró el asiento vacío y dijo: "Y buenos días a usted también".',
      mischief: 'Siempre elige la silla donde tu tío se está sentando.',
      gift: 'Cuando te toca ir a un lugar nuevo, camina a tu otro lado.',
      wish: 'El asiento vacío está calentito. ¡Claro, ahí va Alguien!',
      askTogether: '¿Cómo se llamaría tu amigo imaginario?',
      trick: 'Aquí hay alguien',
    },
    everybodear: {
      // todo el mundo, in small
      name: 'Todomundito',
      moment: 'Nació la noche en que la abuela dijo: "El mío se llamaba Capitán Sopa". Y dos amigos imaginarios se dieron la mano.',
      mischief: 'Suben al autobús tres sombreros. Piden diecisiete boletos.',
      gift: 'Se sienta al lado de quien no tiene a nadie al lado.',
      wish: 'Autobús vacío. ¡Y todo el mundo canta a coro!',
      askTogether: '¿Qué dices tú para hacer amigos nuevos?',
      trick: 'Aquí está todo el mundo',
    },

    // ------------------------------------------------------------ the first word
    alphacrobat: {
      // alfabeto + acróbata
      name: 'Alfacróbata',
      moment: 'Nació de un libro entero, leído en voz alta por alguien que todavía no sabe leer. El libro estaba al revés.',
      mischief: 'Voltea todos los libros y dice que TÚ los tienes al revés.',
      gift: 'Te cuenta lo que dicen los dibujos. ¡Y hablan hasta por los codos!',
      wish: 'Un libro boca abajo es un techo. ¡A jugar a la casita!',
      askTogether: '¿Qué contarían tus zapatos del día de hoy?',
      trick: 'Cuento patas arriba',
    },
    syllabug: {
      // sílaba + ciempiés
      name: 'Silampiés',
      moment: 'Nació en un puesto de fideos, cuando un dedito siguió el letrero y una vocecita leyó: "Fi... fide... ¡FIDEOS!".',
      mischief: 'Lee en voz alta todos los letreros camino a la escuela. También la palabrota de la pared.',
      gift: 'Parte las palabras largas a palmadas, cho-co-la-te, hasta que te caben en la boca.',
      wish: 'Los fi... fide... fideos necesitan a... a... ¡AGUA!',
      askTogether: '¿Qué palabra te gusta solo por cómo suena?',
      trick: 'Pal-ma-da',
    },
    libroar: {
      // libro + rugido
      name: 'Librugido',
      moment: 'Nació la noche en que el libro cambió de manos: quien siempre escuchaba leyó, y quien siempre leía escuchó.',
      mischief: 'Ruge las palabras emocionantes. También la "y". La "y" es su gran orgullo.',
      gift: 'Te presta su vozarrón mientras tu voz todavía es vocecita.',
      wish: 'Una manta Y un regazo Y un cuento. ¡La Y es lo mejor!',
      askTogether: '¿A quién te gustaría leerle un cuento?',
      trick: 'Rugido de orgullo',
    },

    // ------------------------------------------------------------ wishes
    staroplane: {
      // avión + estrella
      name: 'Avistrella',
      moment: 'Nació de un deseo pedido a una estrella fugaz que en realidad era un avión. Se cumplió de todos modos.',
      mischief: 'Parpadea: rojo, verde, rojo. Y cruza las alas para que nadie mire muy de cerca.',
      gift: 'Sube tu deseo a bordo, le abrocha el cinturón y aterriza suavecito.',
      wish: 'Una estrella no necesita viento. Shhh, tú sopla igual.',
      askTogether: '¿Qué deseo pequeñito podemos cumplir hoy?',
      trick: 'Casi estrella',
    },
    gimmestar: {
      // dame + estrella
      name: 'Damestrella',
      moment: 'Nació del deseo más astuto del mundo: "Deseo tener cien deseos más".',
      mischief: 'Tiene una lista. La lista tiene una lista.',
      gift: 'Te ayuda a descubrir cuál de tus cien deseos es el de verdad.',
      wish: '¡Pon una piedra en la lista! Ya se voló el deseo setenta.',
      askTogether: 'Si tuvieras tres deseos, ¿qué harías con el último?',
      trick: 'Cien deseos más',
    },
    generostar: {
      // regalar + estrella
      name: 'Regalestrella',
      moment: 'Nació cuando alguien gastó su único deseo en el gato perdido de los vecinos. El gato volvió para desayunar.',
      mischief: 'Lo regala todo: su bufanda, su almuerzo, tu paraguas.',
      gift: 'Te da una punta de su estrella y dice que con cuatro le sobra.',
      wish: 'Estas flores son para TI. No, ¡no las regales!',
      askTogether: '¿Qué puedes regalar y seguir teniendo?',
      trick: 'Una para ti',
    },

    // ------------------------------------------------------------ why?
    whyvern: {
      // pregunta + dragón (and tragón: it is never full)
      name: 'Preguntragón',
      moment: 'Nació del "¿por qué?" número treinta y uno, dos segundos después de la respuesta al número treinta.',
      mischief: 'Echa preguntas en vez de fuego. "¿Y por qué no fuego?", pregunta.',
      gift: 'Espera la respuesta contigo, aunque llegue el día en que cumplas cuarenta.',
      wish: '"¿Por qué una manta?". "Hace frío". "¿Por qué?". "Ven acá".',
      askTogether: '¿Qué es lo que siempre quisiste saber?',
      trick: '¿Y por qué? ¿Y por qué?',
    },
    whatiffin: {
      // "¿y si vuela?"
      name: 'Ysivuela',
      moment: 'Nació en un semáforo en rojo: "¿Y si los gatos pudieran manejar? ¿Y si ya manejan?".',
      mischief: 'Le pone alas a todo, a ver qué pasa. La tostadora sigue allá arriba.',
      gift: 'Convierte un "eso nunca va a funcionar" en un "¿y si funciona?".',
      wish: '¿Y si un día baja la tostadora? ¡Ten lista la mermelada!',
      askTogether: 'Si los animales hablaran por un día, ¿con quién hablarías primero?',
      trick: '¿Y si...?',
    },
    idunnocorn: {
      // no sé + unicornio
      name: 'Nosecornio',
      moment: 'Nació el día en que la hermana mayor que lo sabe todo dijo: "No sé. Vamos a averiguarlo".',
      mischief: 'Se encoge de hombros con cada pregunta. Ya tiene unos hombros fortísimos.',
      gift: 'Sale contigo a buscar la respuesta. Buscarla es la mejor parte.',
      wish: 'Con la luz encendida se ve mejor todo lo que no sabemos.',
      askTogether: '¿Qué sabes tú que yo no sepa?',
      trick: 'Ni idea',
    },

    // ------------------------------------------------------------ reading aloud
    skipgoat: {
      // salta + cabra: it skips pages, and jumps like a goat
      name: 'Saltacabra',
      moment: 'Nació cuando una voz cansada se saltó dos páginas y una vocecita dijo: "Falta la cabra".',
      mischief: 'Se come las páginas que te querías saltar. Así nadie puede probar nada.',
      gift: 'Se encarga de que en el cuento todo el mundo llegue bien a casa. La cabra también.',
      wish: 'Por un ramo de flores devuelve la página siete. Casi entera.',
      askTogether: '¿Qué parte de un cuento no se puede saltar nunca?',
      trick: 'Estornudo de papel',
    },
    lullawolf: {
      // arrullo + lobo
      name: 'Arrullobo',
      moment: 'Nació de un "¡haz las voces!", la noche en que el lobo feroz sonó igualito al abuelo.',
      mischief: 'Sopla y sopla, y a la casa... le pide perdón.',
      gift: 'Tiene una voz para cada personaje, y una muy suavecita solo para ti.',
      wish: 'Lobo feroz, ¿por qué llevas las pantuflas del abuelo?',
      askTogether: '¿Qué voz imitas mejor? ¡A ver, a ver!',
      trick: 'Todas las voces',
    },
    siestory: {
      // siesta + historia
      name: 'Siestoria',
      moment: 'Nació cuando a quien leía le ganó el sueño. Siguió hablando, y de pronto el dragón tuvo que pagar el estacionamiento.',
      mischief: 'En la página tres se te cae en la nariz. Siempre de punta.',
      gift: 'Te sigue contando el cuento en sueños, desde la misma página.',
      wish: '¡Sigue durmiendo! ¿Dónde se estacionó el dragón?',
      askTogether: 'Cuando leemos tú y yo, ¿quién se duerme primero?',
      // caerse de sueño: to be so sleepy that one falls over
      trick: 'Hojas que caen de sueño',
    },

    // ------------------------------------------------------------ carried to bed
    winkatato: {
      // papa + guiño, and nearly a papagayo
      name: 'Papaguiño',
      moment: 'Nació en el asiento de atrás: alguien venía cantando y de pronto, justo al llegar a casa, tenía demasiado sueño para caminar.',
      mischief: 'Ronca con un ojo cerrado. Con el otro mira si te lo crees.',
      gift: 'Pesa cada vez más, hasta que tienes que abrazarlo con los dos brazos.',
      wish: '"¿Quieren helado?". ¡Mira, ya abrió los dos ojos!',
      askTogether: '¿Cuándo fue la última vez que hiciste como que dormías?',
      trick: 'Un ojo abierto',
    },
    sackatato: {
      // papa + saco
      name: 'Papasaco',
      moment: 'Nació a mitad de la escalera, al hombro, como un saco de papas. El saco no paraba de reírse.',
      mischief: 'En cuanto lo levantas, se vuelve de trapo. Y pesa como un sofá.',
      gift: 'Por una vez, te carga a ti. Puedes cerrar los ojos.',
      wish: 'Cuidado, ¡un saco de piedras! Qué raro: se están riendo.',
      askTogether: '¿Adónde te gustaría que te llevaran en brazos?',
      trick: 'Saco de risas',
    },

    // ------------------------------------------------------------ family words
    hoppitopter: {
      // hipo (hiccup) + helicóptero: the word has to be one that a small child really says
      name: 'Hipocóptero',
      moment: 'Nació el día en que el hermanito dijo "hipocóptero". Desde entonces, nadie en la familia lo dice bien.',
      mischief: 'Despega, ¡hip!, ¡hip!, y aterriza en la mantequilla.',
      gift: 'Colecciona palabras mal dichas. Son mucho mejores que las bien dichas.',
      wish: 'Un vasito de agua para el hip... ¡hip!... cóptero.',
      askTogether: '¿Qué palabra decías mal a los tres años?',
      trick: 'Despegue con hipo',
    },
    vocabulorry: {
      // vocabulario + camión
      name: 'Vocamión',
      moment: 'Nació en una cena, cuando la visita necesitó traducción porque toda la familia hablaba en familiañol.',
      mischief: 'Entrega el "cosito" en el "cómo se llama" y se estaciona en el "ya sabes".',
      gift: 'Te trae las palabras que te quedaron chicas. Y mira: todavía te quedan bien.',
      wish: 'Pásame el cosito del cómo se llama. ¡Eso, la batería!',
      askTogether: '¿Qué palabra entendemos solo tú y yo?',
      trick: 'Palabras a domicilio',
    },

    // ------------------------------------------------------------ shadow puppets
    shadoggy: {
      // perro + sombra
      name: 'Perrombra',
      moment: 'Nació en la pared del cuarto, cuando dos manos se convirtieron en un perro. Iba a ser un elefante.',
      mischief: 'También hace de conejo, de cisne y de cocodrilo. Siempre le sale el perro.',
      gift: 'Convierte esa cosa rara de la pared en alguien que mueve la cola.',
      wish: 'Dos manos hacen de perro. ¿Quién pone otras dos de pelota?',
      askTogether: '¿En qué se pueden convertir tus dos manos?',
      trick: 'Paseo por la pared',
    },
    elephands: {
      // mano + elefante
      name: 'Manofante',
      moment: 'Nació después de todo un invierno de práctica, cuando la familia por fin gritó: "¡Un elefante!".',
      mischief: 'Se acerca y se acerca a la lámpara, hasta que el cuarto entero es elefante.',
      gift: 'Te enseña lo grande que eres cuando la luz está de tu lado.',
      wish: 'Las sombras no suenan. La trompa la haces tú: ¡turuuú!',
      askTogether: '¿Qué tuviste que practicar muchísimo hasta que te salió?',
      trick: 'Del tamaño de la pared',
    },

    // ------------------------------------------------------------ space in the bath
    prunaut: {
      // arruga + astronauta
      name: 'Arruganauta',
      moment: 'Nació en la bañera, con el agua ya fría, porque alguien se quedó pensando dónde termina el espacio.',
      mischief: 'Dice que sus arrugas son por la velocidad de la luz. Son por el baño.',
      gift: 'Te explica el universo entero con una esponja y mucha espuma.',
      wish: 'Atención, aterrizamos... ¡en la toalla calentita!',
      askTogether: '¿Qué crees que hay detrás de la última estrella?',
      trick: 'Gravedad cero',
    },
    soapiter: {
      // jabón + Júpiter
      name: 'Jabúpiter',
      moment: 'Nació en el borde de la bañera, cuando alguien con las mangas mojadas escuchó: "¿Y detrás de ESO qué hay?".',
      mischief: 'Deja un anillo en la bañera. Dice que todos los planetas importantes tienen uno.',
      gift: 'Te sopla un planeta entero para ti. Es pequeño, pero el nombre se lo pones tú.',
      wish: 'Al sol, una burbuja es un planeta con nubes de colores.',
      askTogether: '¿Cómo se llamaría tu planeta?',
      trick: 'Planeta recién soplado',
    },

    // ------------------------------------------------------------ just a minute
    justaminnow: {
      // minuti(to) + tiburón: the smallest shark, and the longest minute
      name: 'Minutiburón',
      moment: 'Nació de un "¡un minutito!" que alguien dijo a las tres. Ya casi es hora de dormir.',
      mischief: 'Le da la vuelta al reloj de arena justo antes del final. Siempre.',
      gift: 'Te regala un minuto de verdad. Es más largo de lo que crees.',
      wish: 'Este minutito nació a las tres. ¡Ya necesita un mar entero!',
      askTogether: '¿Qué podemos hacer tú y yo en un minuto exacto?',
      trick: 'Un minuto de verdad',
    },
    nowhal: {
      // ¡ya! + narval
      name: 'Yarval',
      moment: 'Nació cuando alguien puso el teléfono boca abajo en la mesa y dijo: "Ya. Cuéntamelo todo".',
      mischief: 'Les da toquecitos a los relojes hasta que marcan la única hora que le gusta: ya.',
      gift: 'Sale en cuanto lo llamas. No en un minutito. Ya.',
      wish: '¡Está nevando! No en un minutito. ¡YA! ¡Ven a ver!',
      askTogether: '¿Qué me quieres contar ahora mismo?',
      trick: '¡Ya, pero ya!',
    },

    // ------------------------------------------------------------ maybe and promised
    promaybe: {
      // promete + tal vez
      name: 'Prometalvez',
      moment: 'Nació de un "ya veremos". Quien preguntó entendió que sí. Quien contestó quería decir que no.',
      mischief: 'Dice que sí y que no con la cabeza, todo a la vez, hasta que se marea.',
      gift: 'Convierte un "quizás" en un día con nombre. Domingo, por ejemplo.',
      wish: 'Consúltalo con la almohada. A veces contesta que sí.',
      askTogether: '¿Qué "ya veremos" sigues esperando?',
      trick: 'Sí, no, quizás',
    },
    promisunday: {
      // promesa + domingo
      name: 'Promingo',
      moment: 'Nació un domingo de lluvia y viento. En todo el parque había solo dos personas. Lo prometido es deuda.',
      mischief: 'A las seis de la mañana ya está junto a tu cama, con botas de lluvia: "Dijiste que el domingo".',
      gift: 'Es la única veleta que no cambia de idea: señala el parque hasta que llegan.',
      wish: 'Las seis, lluvia y una promesa. ¡A ponerse las botas!',
      askTogether: '¿Qué hacemos tú y yo aunque llueva?',
      trick: 'Llueva o no llueva',
    },

    // ------------------------------------------------------------ singles: already exactly right
    squintillion: {
      // "de lejos leo": from far away I can read, and Leo is a name
      name: 'Lejosleo',
      moment: 'Nació en un restaurante, cuando alguien alejó el menú, y lo alejó más, y más, hasta que le faltó brazo.',
      // sopa (soup), sapo (toad)
      mischief: 'Donde dice "sopa del día" lee "sapo del día". Pide dos platos.',
      gift: 'Te sostiene el mundo justo a la distancia que necesitas.',
      wish: 'Qué raro: la palabra "postre" la lee sin estirar el brazo.',
      askTogether: '¿Qué ves tú mejor que yo?',
      trick: 'Más lejos, más lejos',
    },
    windnocent: {
      // viento + inocente
      name: 'Vientocente',
      moment: 'Nació de un portazo y de cuatro personas que dijeron a la vez: "¡Fue el viento!".',
      mischief: 'Va de cuarto en cuarto a exigir una disculpa. Y detrás, portazo, portazo, portazo.',
      gift: 'Cierra las puertas tan suavecito que el bebé ni se entera.',
      wish: 'La puerta ya no da portazos. Ahora lleva el ritmo: toc, toc.',
      askTogether: '¿Cuándo te echaron la culpa de algo que no hiciste?',
      trick: '¿Quién, yo?',
    },
    monotome: {
      // monótono + tomo
      name: 'Monotomo',
      moment: 'Nació la noche en que el bebé no se dormía con nada, y papá y papi, cansadísimos, le leyeron por turnos el manual de la lavadora.',
      mischief: 'Capítulo cuatro: el filtro de pelusa. Capítulo cinco: más sobre el filtro de pelusa.',
      gift: 'Aburre tan bien que se duermen hasta las preocupaciones de mañana.',
      wish: 'Capítulo seis: ya se durmió todo el mundo. Fin.',
      askTogether: '¿Qué es lo más aburrido que se te ocurre?',
      trick: 'Una sola nota',
    },
    babushkoala: {
      // matrioska + koala
      name: 'Matriokoala',
      moment: 'Nació así: "Cuéntame de cuando yo era bebé". "Pero si eres mi bebé". "No. BEBÉ bebé".',
      mischief: 'Busca por todos lados su tamaño más chiquito. ¡Si ayer mismo estaba aquí!',
      gift: 'Guarda todos los tamaños que tuviste, uno dentro de otro, y los abraza a todos a la vez.',
      wish: 'Cuando nieva, se pone todas sus tallas a la vez.',
      askTogether: '¿Qué es lo primero que recuerdas de toda tu vida?',
      trick: 'Bebé bebé',
    },
    goudanight: {
      // queso + sueño: what everybody says with a yawn, "¡qué sueño!"
      name: 'Quesueño',
      moment: 'Nació cuando nadie encontraba un marcapáginas y hubo que improvisar. "¿Qué es eso?". "Queso".',
      mischief: 'Huele un poquito más con cada capítulo. En el nueve ya hay que abrir la ventana.',
      gift: 'Te guarda la página. La encuentras a oscuras, con la nariz.',
      wish: 'Cada cosa en su lugar: este marcapáginas, al refrigerador.',
      askTogether: '¿Qué podríamos usar ahora mismo de marcapáginas?',
      trick: 'Marcapáginas apestoso',
    },

    // ------------------------------------------------------------ guardian and legend
    chronocle: {
      moment: 'Nació en lo alto de la torre, de todas las horas que alguien deseó que no terminaran nunca.',
      mischief: 'Da las veintisiete en pleno desayuno y dice que llegas tarde a todas.',
      gift: 'Por ti se detiene justo el ratito que hace falta.',
      wish: 'El sol dice que es temprano, y el sol llegó primero.',
      askTogether: '¿Qué momento de hoy no querías que terminara?',
      trick: 'La hora sin fin',
    },
    tock: {
      // poquito + tock: he is small, he says little, and with him there is a little more time
      name: 'Poquitock',
      moment: 'Nació el día en que un niño de siete años le pintó un corazón a un reloj roto y dijo: "Ahora siempre es hora de jugar".',
      mischief: 'Dice "tock" y espera a que alguien diga "tic".',
      gift: 'Se sienta en tus rodillas y, de pronto, sí hay tiempo.',
      wish: '¿Qué hora es? Hora de jugar. ¡Este reloj nunca falla!',
      askTogether: '¿Qué hacemos hoy sin mirar el reloj?',
      trick: '¿Tic? ¡Tock!',
    },
  },
};
