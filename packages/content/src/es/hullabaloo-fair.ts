/**
 * Globe 5 in Spanish. The rules of the voice are in cozy-hollow.ts.
 *
 * - A queue is "una fila". As soon as it dances it is "un desfile" (a parade): the queue is still inside the word. "¡Siguiente!"
 *   is the Count's word, and in the parade his helpers make a song of it.
 * - Vicente is not a new character. "¿Adónde va Vicente? Adonde va la gente" is what every grandparent says about a queue.
 * - Many jokes are sayings, bent a little: "sin ton ni son", "la tercera es la vencida", "quien mucho abarca, poco aprieta", "lo
 *   cortés no quita lo valiente", "no es tan fiero el león como lo pintan" (this tiger really is painted), "quien espera,
 *   desespera", "nadie me quita lo bailado". Change the sentence and the joke is gone.
 * - Things with another name in every country stay unnamed: no straw in the lemonade, and glitter is "brillitos".
 * - The torch under the colander is a flashlight, so here "linterna" is the right word. Wick still lives in a "farol".
 * - "Globo" is our magic globe, so the balloon always comes with its party.
 * - The middle leg of Threelegant became "el pie de al lado": in Spanish the other one is a rude joke.
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Feria Alboroto',
  tagline: 'La feria que siempre da una vuelta más',
  description: 'Las colinas son carruseles, las nubes son palomitas y la montaña es un tobogán. Y para todo, pero todo, hay que hacer fila.',
  wellName: 'Pozo de la Limonada',
  intro: [
    /* nana */ '¡La Feria Alboroto! Primero la oyes, luego la hueles y, cuando te das cuenta, ya vas corriendo.',
    /* wick */ 'Pero aquí nadie corre. Todo el mundo hace fila. ¡Hasta las palomitas!',
    /* hurry */ '¡Orden, por fin! ¡Fila para subir, fila para bailar y fila para hacer fila! ¡Siguiente!',
    /* nana */ 'De pequeño, mi nieto hizo fila aquí un día entero, por una sola vuelta en un caballito blanco. Ven. Vamos a ver si el caballito también lo esperó a él.',
  ],
  outro: [
    /* carouselle */ '¡Ya me acuerdo! Vueltas y más vueltas, y en cada una alguien me saludaba como si yo volviera de dar la vuelta al mundo.',
    /* hurry */ '¿Una vuelta? ¿Para mí? Tenía siete años y me quedé en esa fila hasta que apagaron las luces. Yo... ¡No hay tiempo! ¡Me voy, me voy, me fui!',
    /* wick */ '¡Antes de irse dio DOS vueltas! ¡Y gritó "yujuuu"! Luego salió corriendo y se le cayó un boleto viejo.',
    /* nana */ 'Dice: "Pasan dos, alguien grande y alguien pequeño". Aquel día nunca llegó nuestro turno. La otra mitad debe de andar por el desván.',
  ],
  stages: {
    'hf-01': {
      title: 'Una fila para todo',
      intro: [/* wick */ 'Pregunté para qué es esta fila. ¡Nadie lo sabe! La gente sigue a Vicente. ¿Y Vicente? ¡Vicente va adonde va la gente!'],
    },
    'hf-02': {
      title: 'El tercer árbol de la izquierda',
      intro: [/* nana */ 'Alguien nos saluda desde allá, con mucho disimulo. Devuelve el saludo. ¡Pero que no se note!'],
    },
    'hf-03': {
      title: 'Limonada para dos',
      outro: [/* wick */ '¡Pedimos limonada para dos y nos dieron un solo vaso! Nana dice que no es un error. Es la receta.'],
    },
    'hf-04': {
      // disco + cocina
      title: 'La discocina',
      match: 'Duelo en la discocina',
      intro: [
        /* hurry */ '¿Bailar con una mopa? ¡Sin número no se baila! ¡Y de uno en uno! ¡Siguiente!',
        /* wick */ '¿De uno en uno? ¿Y entonces quién te da la vueltita? ¡Esto pide un Duelo de Ánimos!',
      ],
      outro: [
        /* hurry */ '¡Mi pie! ¡Se mueve solo! ¿Quién le dio permiso a mi pie para...? ¡No hay tiempo! ¡Me voy, me voy, me fui!',
        /* wick */ 'Corrió a la salida. ¿Y qué hay en la salida? ¡Una fila! ¡La puso él mismo!',
      ],
    },
    'hf-05': {
      title: 'Dos manos en un cucurucho',
      intro: [/* nana */ 'Con la barriga vacía no se canta, no se baila y no se hace fila. Un cucurucho de palomitas, dos manos. Esa es la regla.'],
      outro: [/* wick */ '¡Medio boleto dorado, justo en el fondo! "Alguien grande y alguien pequeño". Algunos amigos necesitan uno para su Gran Brillo.'],
    },
    'hf-06': {
      title: 'Tobogán arriba',
      intro: [/* nana */ 'Un tobogán es una escalera con premio. Sube con calma. El premio no se va a ninguna parte.'],
      outro: [/* wick */ '¡Señoras, señores y palomitas! ¡Con ustedes, la estrella de la gran función!'],
    },
    'hf-07': {
      title: '¡Bum! ¡Perdón!',
      match: 'Duelo de los carritos chocones',
      intro: [
        /* hurry */ '¿Carritos chocones? ¡En fila, uno detrás de otro! ¡Y prohibido chocar! ¡Siguiente, siguiente, siguiente!',
        /* rushling */ '¡Siguiente! ¡Siguiente! Siguien... ¿Puedo chocar? ¿Una vez? ¿Así, suavecito?',
      ],
      outro: [/* wick */ 'Una Prisita chocó con el Conde, dijo "¡perdón!" y chocó otra vez. ¡Del choque se le cayó la P! Ahora es una risita. ¡Y a él casi se le escapa otra!'],
    },
    'hf-08': {
      title: 'Caras nuevas, pintura fresca',
      intro: [/* wick */ 'Ese tigre me dijo hola. ¡Y aquel sombrero estornudó! Le dije "salud". ¡Mira todo dos veces, por favor!'],
    },
    'hf-09': {
      title: 'Veo, veo... una fila',
      intro: [/* nana */ 'Las mejores charlas de mi vida fueron haciendo fila. Ponte al lado de alguien que quieres y empieza así: "Veo, veo...".'],
    },
    'hf-10': {
      title: 'Dos jugadas antes del final',
      match: 'Duelo de mesa',
      intro: [
        /* hurry */ '¿Un juego de mesa? ¿Cuánto dura? ¿Dos horas? ¡Declaro que gané yo! ¡Siguiente!',
        /* nana */ 'Siempre se levantaba dos jugadas antes del final. Creo que no quería ver cómo se terminaba.',
      ],
      outro: [
        /* hurry */ '¿Ya se terminó? Si apenas empezaba a... ¡Tonterías! ¡No hay tiempo! ¡Me voy, me voy, me fui!',
        /* wick */ 'Se llevó la fichita roja. Cree que nadie lo vio.',
      ],
    },
    'hf-11': {
      title: 'Un poquito más fuerte',
      intro: [/* nana */ 'Primero alguien canta en el baño. Después, en la cocina. Y un día aplaude la calle entera.'],
      outro: [
        /* wick */ 'Alguien de la fila tarareó. Alguien bailó. ¡Ahora baila la fila entera! Nana dice que esto ya no es una fila. ¡Es un DESFILE!',
        /* rushling */ '¡Siguiente, siguiente, un, dos, tres! ¡Siguiente, siguiente, y otra vez!',
      ],
    },
    'hf-12': {
      title: 'Un día libre para Carouselle',
      match: 'Carouselle',
      intro: [
        /* hurry */ '¡Ese caballito corre el día entero y no llega a ninguna parte! ¡Así que Bruma! ¡Y la fila más larga de todas! Muy eficiente.',
        /* carouselle */ 'Cuarenta vueltas al día por el mismo lugar... y no recuerdo quién me saludaba ahí.',
        /* wick */ 'Tiene la maleta lista y no sabe adónde ir. ¡Vamos! ¡Con ruido, con cariño y con todo el mundo!',
      ],
      outro: [/* carouselle */ '¡Qué vuelta! Acérquense. No, de uno en uno no. Todo el mundo a la vez. Creo que conozco ese saludo...'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ the first ride without helper wheels
    twobble: {
      // bici + vacilante
      name: 'Bicilante',
      moment: 'Nació el día en que a la bici le quitaron las dos rueditas y el mundo entero se fue de lado.',
      mischief: 'Se cae hasta cuando está quieto. Luego mira a ver quién lo vio.',
      gift: 'Se cae primero, para que veas qué fácil es levantarse.',
      wish: '¿Viento en la nariz? ¡Entonces ya andas sin rueditas!',
      askTogether: '¿Qué te gustaría aprender, aunque al principio te tambalees?',
      trick: 'Bamboleo',
    },
    letgorilla: {
      // "¡no me sueltes!" + gorila
      name: 'Sueltagorila',
      moment: 'Nació de un "¡sí, sí, todavía te tengo!", gritado desde la otra punta de la calle.',
      mischief: 'Jura que no te suelta, y te saluda con las dos manos.',
      gift: 'Corre detrás de ti con los brazos abiertos, aunque hace mucho que no te caes.',
      wish: 'Tanto correr con los brazos abiertos pide un abrazo.',
      askTogether: '¿Qué puedes hacer hoy que el año pasado no podías?',
      trick: 'Te tengo, te tengo',
    },
    pedalican: {
      // pedal + pelícano
      name: 'Pedalícano',
      moment: 'Nació cuando una bici chiquita dobló la esquina y no miró atrás. Alguien grande se quedó diciéndole adiós a la esquina.',
      mischief: 'Les toca el timbre a los autos estacionados, a los patitos y a la gente que ya saltó a un lado.',
      gift: 'Se adelanta, mira lo que viene y vuelve para contártelo.',
      wish: 'Informe de la esquina: un perro, dos patitos y... ¡flores!',
      askTogether: '¿Qué crees que hay a la vuelta de la próxima esquina?',
      trick: '¡Rin, rin, a planear!',
    },

    // ------------------------------------------------------------ the cardboard robot
    cardbeep: {
      // cartón + bip
      name: 'Cartobip',
      moment: 'Nació de una caja de zapatos, una lata de galletas, un rollo entero de cinta adhesiva y la palabra "bip".',
      mischief: 'Le piden que ordene su cuarto, parpadea dos veces y contesta: "Orden desconocida".',
      gift: 'Te entiende perfectamente, hasta los días en que solo quieres decir "bip".',
      wish: '¿Y las galletas de la lata de galletas? Orden desconocida.',
      askTogether: 'Si construyéramos un robot, ¿qué trabajo le daríamos primero?',
      trick: 'Bip, bip, bup',
    },
    robstacle: {
      // robot + obstáculo
      name: 'Robostáculo',
      moment: 'Nació en la puerta de la escuela, cuando el robot quiso un abrazo de despedida y los brazos no se le doblaban.',
      mischief: 'Se planta en el pasillo con los brazos abiertos y cobra peaje: un abrazo, un saludo o una reverencia.',
      gift: 'Te abraza con todo lo que tiene: ocho esquinas.',
      wish: 'Con esos brazos tiesos, nadie baila mejor el robot.',
      askTogether: '¿Cómo abraza un robot? ¿Me enseñas?',
      trick: 'Abrazo cuadrado',
    },
    stayborg: {
      // ¡se queda! + what robots end in
      name: 'Quedatrón',
      moment: 'Nació el día en que el robot viejo salió rumbo al reciclaje. Diez minutos después volvió en brazos. ¡Se queda!',
      mischief: 'De noche se sale del reciclaje, se acuesta en el pasillo y ronca: "Bip... bip...".',
      gift: 'Sabe que lo que hiciste con tus manos nunca es basura.',
      wish: '¡Diez minutos enteros afuera! Una mantita, por favor.',
      askTogether: '¿Qué cosa vuelve siempre, por más que la guardemos?',
      trick: '¡Ya volví!',
    },

    // ------------------------------------------------------------ the school play
    dramatree: {
      // drama + árbol
      name: 'Dramárbol',
      moment: 'Nació en la obra de la escuela, cuando el tercer árbol de la izquierda vio a su abuela y la saludó.',
      // "tener tablas": to have planks, and to be at home on a stage
      mischief: 'Se queda quietísimo y luego susurra: "¿Viste qué quieto estuve? Es que tengo tablas".',
      gift: 'Te encuentra entre mil caras y te saluda con su ramita más chiquita.',
      wish: 'No saludó, no. Fue el viento. ¡Claro que fue el viento!',
      askTogether: 'Si salieras a un escenario, ¿a quién buscarías primero entre el público?',
      trick: 'Saludo de ramita',
    },
    blankespeare: {
      // Shakespeare + espera (waits) + pera (the costume is a pear)
      name: 'Shakespera',
      moment: 'Nació en el larguísimo silencio después de "¡oh, gran rey! Yo...", cuando toda la primera fila movía los labios.',
      // "quedarse en blanco": to forget every word
      mischief: 'Sale a escena, abre la boca... y se queda en blanco. En arroz blanco. Está pensando en el almuerzo.',
      gift: 'Te sopla al oído la palabra que buscas, justo cuando hace falta.',
      wish: '¡Oh, gran rey! Yo... quisiera un pedazo de pastel.',
      askTogether: '¿Qué haces cuando todo el mundo te está mirando?',
      trick: '¡Trágame, tierra!',
    },
    flopera: {
      moment: 'Nació la noche en que se cayó la luna, se coló el gato y todo el mundo dijo que fue la mejor función de la historia.',
      mischief: 'En cada canción se le cae un pedazo de decorado, y saluda como si fuera parte de la obra.',
      gift: 'Convierte lo que salió mal en la historia que se cuenta en cada cumpleaños.',
      wish: 'Una piedra sostiene la luna. Al gato no lo sostiene nadie.',
      askTogether: 'Si hiciéramos una obra de teatro en la sala, ¿de qué trataría?',
      trick: 'Aquí no pasó nada',
    },

    // ------------------------------------------------------------ the drum
    potatatam: {
      // tambor + olla. The first half of "Potatatam" is an unpleasant word in Spain.
      name: 'Tamborolla',
      moment: 'Nació en el suelo de la cocina, de una olla y dos cucharas. Sin ton, pero con muchísimo son.',
      mischief: 'Espera a que alguien conteste el teléfono. Y entonces, ¡el gran solo!',
      gift: 'Le encuentra el ritmo a todo: a la escalera, a la lluvia, a la lavadora.',
      wish: 'Llueve en la olla. ¡Por fin alguien le sigue el ritmo!',
      askTogether: '¿Qué cosa de nuestra cocina suena mejor?',
      trick: 'Solo de olla',
    },
    tantadrum: {
      // tambor + berrinche
      name: 'Tamberrinche',
      moment: 'Nació en un cumpleaños, cuando una tía regaló un tambor enorme, sonrió y se fue a dormir a su casa.',
      mischief: 'Ensaya a las seis de la mañana, cuando el ritmo todavía está fresquito.',
      gift: 'Te deja sacar a tamborazos todo lo que no cabe en palabras.',
      wish: 'Todo el barrio le desea dulces sueños. Hasta las nueve.',
      askTogether: '¿Cuál es el regalo más ruidoso que has dado o recibido?',
      trick: '¡Tantarantán!',
    },
    rumpustra: {
      // orquesta + estruendo
      name: 'Orquestruendo',
      moment: 'Nació cuando del piso de abajo subieron a quejarse del ruido y se quedaron a tocar las tapas de las ollas.',
      mischief: 'Sale a desfilar por la casa y vuelve con más gente que cuando salió.',
      gift: 'Marcha siempre al paso de los pies más pequeños.',
      wish: 'Del piso de abajo subieron otra vez. ¡Ahora con flores!',
      askTogether: 'Si nuestra familia fuera una banda, ¿quién tocaría qué?',
      // "irse con la música a otra parte": to go and make your noise elsewhere
      trick: 'Con la música a todas partes',
    },

    // ------------------------------------------------------------ the board game that always ends in trouble
    rerollo: {
      moment: 'Nació debajo del mueble de la sala, cuando salió un brazo con el dado y una voz dijo: "¡Era un seis!".',
      mischief: 'Se cae de la mesa a propósito. ¡Esa no cuenta! ¡Esa tampoco!',
      gift: 'Te da otra oportunidad y no pregunta por qué. Borrón y cuenta nueva.',
      wish: '¡Luz debajo del mueble! ¿Ves? ¡Sí era un seis!',
      askTogether: '¿Qué te gustaría volver a intentar?',
      trick: '¡Esta sí cuenta!',
    },
    paragraffe: {
      // jirafa + párrafo
      name: 'Jirárrafo',
      moment: 'Nació el día en que por fin alguien leyó las reglas. Llevábamos seis años jugando mal.',
      mischief: 'Antes de empezar lee las reglas en voz alta, párrafo por párrafo. En veintitrés idiomas.',
      gift: 'Se sabe todas las reglas. Y también sabe cuándo es más bonito olvidarse de una.',
      wish: 'El viento pasó veintidós idiomas de golpe. ¡A jugar!',
      askTogether: '¿Qué regla cambiarías por un día?',
      // "al pie de la letra" (to the letter) + "la letra chiquita" (the small print)
      trick: 'Al pie de la letra chiquita',
    },
    boardquake: {
      // tablero + terremoto
      name: 'Tablemoto',
      moment: 'Nació dos jugadas antes del final, cuando el tablero "se cayó solito" de la mesa.',
      mischief: 'Cuando va perdiendo, tiembla y dice: "Seguro que pasó un camión".',
      gift: 'Recoge todas las fichas y pregunta: "¿Otra partida? ¿Mismos colores?".',
      wish: 'En una mesa de piedra no hay camión que valga.',
      askTogether: '¿Qué juego nos encanta, aunque siempre termine en lío?',
      // sobremesa: the long time at the table after a meal
      trick: 'Temblor de sobremesa',
    },

    // ------------------------------------------------------------ the kitchen disco
    mopolka: {
      moment: 'Nació cuando mandaron a alguien a limpiar la cocina, y ese alguien sacó a bailar a la mopa.',
      mischief: 'Baila hasta que el suelo brilla. Y sigue bailando hasta que hay que limpiarlo otra vez.',
      gift: 'Hace que cualquier tarea aburrida dure exactamente tres canciones.',
      wish: 'Tres bailes, y la mopa ya pide agua. ¡Un balde entero!',
      askTogether: '¿Qué canción te mueve los pies, hasta en la cocina?',
      // to polish the dance floor: to dance as if there were no tomorrow
      trick: 'Sacarle brillo a la pista',
    },
    discolander: {
      // disco + colador
      name: 'Discolador',
      moment: 'Nació cuando alguien puso una linterna debajo del colador, la luz se coló por los agujeritos y el techo entero se puso a bailar.',
      mischief: 'Deja esperando a los espaguetis. Con esta luz no se cena: se baila.',
      gift: 'Llena de estrellas todas las paredes, y a la más tristona le tocan más.',
      wish: '¿Jugamos? A ver cuántas estrellas te caben en la mano.',
      askTogether: '¿Cómo baila un espagueti? ¿Y un refrigerador?',
      // "cielo raso" (flat sky) is a ceiling. This one really has stars
      trick: 'Cielo raso estrellado',
    },
    tiptoegether: {
      // baila + abrazo
      name: 'Bailabrazo',
      moment: 'Nació con la canción lenta, cuando dos pies chiquitos bailaron encima de dos pies grandes.',
      mischief: 'Pide otra canción lenta cada vez que alguien dice "a dormir".',
      gift: 'Te guarda un lugar encima de sus pies, aunque ya casi no quepas.',
      wish: 'Otra canción lenta. Y después, la última. Y después, otra.',
      askTogether: '¿Con quién has bailado así, pies sobre pies? ¿Bailamos?',
      trick: 'Baile a cuatro pies',
    },

    // ------------------------------------------------------------ karaoke
    hairoke: {
      // peine + karaoke
      name: 'Peinaoke',
      moment: 'Nació frente al espejo del baño, con un cepillo de micrófono y una toalla de melena.',
      mischief: 'Da un concierto larguísimo mientras la familia entera hace fila en la puerta y salta de un pie al otro.',
      gift: 'Le dice al espejo que eres una maravilla, hasta que el espejo se lo cree. Y tú también.',
      wish: 'El aplauso más largo de la casa es el de la ducha.',
      askTogether: '¿Qué cara le haces al espejo cuando nadie te ve? ¿Me la enseñas?',
      trick: 'Melena al viento',
    },
    fantenor: {
      // ventilador + tenor
      name: 'Ventenor',
      moment: 'Nació una tarde de calor, cuando alguien le cantó al ventilador y le contestó un robot.',
      mischief: 'Gira la cabeza de lado a lado. A cada quien le toca una palabra de la canción.',
      gift: 'Hace que hasta la voz más chiquita suene a robot importantísimo.',
      wish: 'Otras estrellas piden flores. Esta pide baterías.',
      askTogether: '¿Dónde suena más graciosa tu voz: en una olla, en un túnel o en la ducha?',
      trick: 'Aria con mucho aire',
    },
    microphoenix: {
      // micrófono + fénix
      name: 'Microfénix',
      moment: 'Nació cuando la persona que "nunca canta" pidió el micrófono para una sola canción y lo devolvió a medianoche.',
      mischief: 'Dice "ahora sí, esta es la última" y renace. Y vuelve a renacer.',
      gift: 'Te pasa el micrófono y te hace la segunda voz. Quien canta, sus males espanta. Y a dúo, el doble.',
      wish: '¿Que nunca canta? Enciende una luz y cuenta hasta tres.',
      askTogether: '¿Quién dice "yo no sé cantar" y luego canta más fuerte que nadie?',
      trick: 'La última, lo juro',
    },

    // ------------------------------------------------------------ the claw machine
    clawmost: {
      // casi + garra, heard as "casi agarra": it nearly grabs it
      name: 'Casigarra',
      moment: 'Nació en ese segundo enterito en que la garra tuvo al unicornio. Lo tuvo. De verdad lo tuvo.',
      mischief: 'Mucho abarca y poco aprieta: levanta tus llaves, tu gorro y tu sándwich, y todo lo suelta al ladito.',
      gift: 'Sabe cuándo es hora de decir: "A otra cosa, mariposa. ¿Comemos algo?".',
      wish: 'Un unicornio no se agarra con garra: se abraza.',
      askTogether: 'Si la garra alcanzara cualquier cosa del mundo, ¿qué le pediríamos?',
      trick: '¡Uy, casi!',
    },
    conicorn: {
      // cono + unicornio
      name: 'Conicornio',
      moment: 'Nació al noveno intento, porque la tercera no fue la vencida: la garra bajó por el unicornio y subió con un cono de tránsito de peluche.',
      mischief: 'Dice que es un unicornio. Y en un punto tiene razón: en la punta.',
      gift: 'Es el premio que nadie quería. Ahora nadie lo cambiaría por nada.',
      wish: '¡Tres aros en el cuerno! ¿Acaso un cono hace eso?',
      askTogether: '¿Qué cosa rara tuya no regalarías jamás?',
      trick: 'Arcoíris en punta',
    },

    // ------------------------------------------------------------ two people, one costume, too many legs
    threelegant: {
      // tres pies, one letter away from "traspiés": stumbles
      name: 'Trespiés',
      moment: 'Nació en las carreras de la escuela, cuando un papá y otro papá corrieron con tres pies y cuatro opiniones.',
      mischief: 'Da un traspié elegantísimo y le echa la culpa al pie de al lado.',
      gift: 'Cuenta "un, dos, un, dos" hasta que ustedes dos hablan del mismo pie.',
      wish: 'Cuatro opiniones, pero un solo compás: ¡un, dos, un, dos!',
      askTogether: '¿Qué es más difícil entre dos? ¿Y qué es más fácil?',
      trick: 'No hay dos sin tres',
    },
    halfalion: {
      // medio + león
      name: 'Medioleón',
      moment: 'Nació dentro de un león para dos, cuando la mitad de adelante quería bailar y la de atrás quería merendar.',
      mischief: 'Entra, saluda y se sienta. Su parte de atrás todavía viene por el pasillo.',
      gift: 'Siempre le da las gracias primero a la mitad de atrás. Sin ella no hay león.',
      wish: 'Dos mantas, por favor. La mitad de atrás ya viene.',
      askTogether: '¿Qué prefieres ser: la parte de adelante de un león o la de atrás?',
      trick: 'Dos medios leones',
    },

    // ------------------------------------------------------------ magic tricks that nearly work
    nosewhere: {
      // "¿dónde está la nariz?"
      name: 'Dondenariz',
      moment: 'Nació cuando un tío dijo "¡te robé la nariz!" y alguien pequeño corrió al espejo a ver si era verdad.',
      mischief: 'Se va detrás de un olor a pan, mete las narices en tres cocinas y luego no sabe de qué cara es.',
      gift: 'Siempre encuentra el camino de vuelta al centro de tu cara.',
      wish: 'Las flores huelen casi tan rico como el pan. Casi.',
      askTogether: 'Si tu nariz saliera sola a pasear, ¿qué iría a oler primero?',
      trick: '¿Dónde está la nariz?',
    },
    hatishoo: {
      // sombrero + ¡achís!
      name: 'Sombrachís',
      moment: 'Nació cuando el conejo estornudó dentro del sombrero, y todo el público miró al techo con muchísima educación.',
      mischief: 'Estornuda todo lo que lleva dentro: una cuchara, una pantufla, medio almuerzo de ayer.',
      gift: 'Dice "¡ohhh!" cada vez que haces tu truco, aunque ya sabe cómo funciona.',
      wish: '¡Redoble de tambor! Así nadie oye el estornudo.',
      askTogether: '¿Prefieres saber cómo se hace un truco o quedarte con la magia?',
      trick: '¡Salud, sombrero!',
    },

    // ------------------------------------------------------------ the toy with the button
    pushalala: {
      // canta + botón. The first half of "Pushalala" sounds like a mild curse.
      name: 'Cantabotón',
      moment: 'Nació cuando alguien apretó el botón amarillo sesenta veces seguidas, y sesenta veces el carrito cantó: "¡Vamos, la, la, la!".',
      mischief: 'Se sabe una sola canción. Lo bueno: es cortita. Lo malo: vuelve a empezar.',
      gift: 'La vez número cien se alegra igual que la primera.',
      wish: '¡Por fin otra canción! Toda la familia te lo agradece.',
      askTogether: '¿Qué botón te encantaría apretar, solo para ver qué pasa?',
      trick: 'Aprieta otra vez',
    },
    gigglitch: {
      // chisporrotear + risa
      name: 'Chisporrisa',
      moment: 'Nació una noche, cuando un juguete cantó desde el fondo de la caja: "¡Vamos, la, la, la!". Nadie lo había tocado.',
      mischief: 'A oscuras dice "giiire a la izquieeerdaaa", porque ya casi no le queda batería.',
      gift: 'Por la noche va cada vez más despacio, hasta estacionarse contigo en la almohada.',
      wish: 'Giiire a la izquieeerda y estaciónese bajo la manta.',
      askTogether: 'Si uno de tus juguetes hablara de noche, ¿qué diría?',
      trick: 'Batería baja',
    },

    // ------------------------------------------------------------ bumper cars
    bumpardon: {
      // ¡bum! + perdón
      name: 'Bumperdón',
      moment: 'Nació cuando la persona más educada de la familia se subió a un carrito chocón y dijo "¡perdón!" cuarenta y una veces.',
      mischief: 'Te choca, se quita el sombrero, retrocede y te choca otra vez. Lo cortés no quita lo chocón.',
      gift: 'Hace que chocar con alguien sea otra forma de decir hola.',
      wish: '¡Cómo resbala el hielo! ¡Perdón número cuarenta y dos!',
      askTogether: '¿Con quién te encantaría toparte hoy?',
      trick: 'Choque y reverencia',
    },
    jamboreep: {
      // atasco + ¡brrrum!
      name: 'Atascabrum',
      moment: 'Nació cuando apagaron los carritos chocones y seis primos siguieron manejando con la boca: "¡Brrrum! ¡Boing!".',
      mischief: 'Se atraviesa en el pasillo y grita "¡pase usted, pase usted!" hasta que no pasa nadie.',
      gift: 'No necesita batería ni pista. Con un buen "¡brrrum!" ya van en camino.',
      wish: 'Tanto "¡brrrum!" con la boca... Hay que lavar el parabrisas.',
      askTogether: '¿Qué ruidos sabes hacer con la boca? ¿Un motor? ¿Un tambor? ¿Una puerta?',
      trick: 'Bocinazo feliz',
    },

    // ------------------------------------------------------------ the dress-up box
    tutuboot: {
      // tutú + bota
      name: 'Tutubota',
      moment: 'Nació un martes cualquiera, cuando alguien fue al mercado con tutú, botas de lluvia y cola de dragón.',
      mischief: 'Lleva dos semanas con el mismo disfraz. En la cama. En la bañera. En el dentista.',
      gift: 'Te deja ser dragón por fuera mientras por dentro te da un poquito de vergüenza.',
      wish: 'Los cisnes bailan en un lago. Las botas, en un charco.',
      askTogether: '¿Quién te gustaría ser un martes entero?',
      trick: 'Ballet de charco',
    },
    boalero: {
      moment: 'Nació la noche en que el abuelo llegó a cenar con una boa de plumas rosadas y solo dijo: "¿Qué? Es jueves".',
      mischief: 'Deja caer plumas rosadas en la sopa y dice que es decoración.',
      gift: 'Hace que todo el mundo en la mesa se sienta un poquito fabuloso.',
      wish: '¿Qué? Es jueves. Los jueves se cena con flor en la oreja.',
      askTogether: '¿Qué nos ponemos mañana para la cena?',
      trick: 'Bolero con plumas',
    },

    // ------------------------------------------------------------ one of a kind
    waitingale: {
      // ruiseñor + espera
      name: 'Ruisespera',
      moment: 'Nació en el concierto de la escuela, de quien tocaba el triángulo: once minutos de espera y un solo tilín.',
      mischief: 'Cuenta bajito todo el día y salta cuando alguien dice "ya".',
      gift: 'Quien espera a solas, desespera. Por eso espera contigo todo lo que haga falta, y entonces: ¡tilín!',
      wish: 'Cuando nieva, todo calla. ¡Y por fin se oye su tilín!',
      askTogether: 'Si nos quedamos en silencio tú y yo, ¿cuántos sonidos oímos?',
      trick: 'Un solo tilín',
    },
    tallmost: {
      // "¡casi llego!"
      name: 'Casillego',
      moment: 'Nació al pie de la montaña rusa, un dedito por debajo de la raya que dice: "Para subir, hay que llegar hasta aquí".',
      mischief: 'Se acuesta al lado del letrero y dice: "¿Ves? De largo sí llego".',
      gift: 'Te guarda el lugar en la fila hasta el año que viene. Para entonces ya llegan a la raya.',
      wish: 'Con el sol de la tarde, su sombra ya llega a la raya.',
      askTogether: '¿Qué quieres hacer en cuanto crezcas un poquito más?',
      // to measure up
      trick: 'Dar la talla',
    },
    halloon: {
      // globo + ¡bu!
      name: 'Globú',
      moment: 'Nació tres días después de la fiesta, cuando un globo cansado cruzó el pasillo a oscuras, justo a la altura de tus ojos.',
      mischief: 'Se asoma muuuy despacio por la puerta. Solo quiere decir hola. Y buenas noches.',
      gift: 'Cuando se termina la fiesta, se queda contigo y te dice bajito: "Lo bailado no nos lo quita nadie".',
      wish: 'Un soplo de aire, y baila como el día de la fiesta.',
      askTogether: '¿Qué haces cuando se termina un día muy bonito?',
      trick: 'Flotar despacito',
    },
    fizzper: {
      // chispa + despacito
      name: 'Chispacito',
      moment: 'Nació debajo de un abrigo grande, una noche de fuegos artificiales. Eran preciosos. Y sonaban demasiado fuerte.',
      mischief: 'Le pone orejeras a todo lo que hace ruido: al timbre, a la licuadora y a tu tío.',
      gift: 'Se abre en el cielo sin hacer ruido, para que los oídos pequeños también disfruten los colores grandes.',
      wish: 'Una flor es un fuego artificial que no hace ruido.',
      askTogether: '¿Qué ruidos son demasiado fuertes para ti? ¿Y cuáles te encantan?',
      // to spit sparks: to be furious. Here nobody is
      trick: 'Echar chispas bajito',
    },
    tiglitter: {
      // tigre + brillante
      name: 'Tigrillante',
      moment: 'Nació en la bañera, cuando el tigre pintado se fue por el desagüe, pero los brillitos se quedaron hasta el siguiente cumpleaños.',
      mischief: 'No es tan fiero como lo pintan: deja medio tigre en tu almohada y brillitos en la mantequilla.',
      gift: 'Mucho después de la fiesta te guiña un ojo desde el sofá, como diciendo: "¡Qué bien la pasamos!".',
      wish: 'La nieve también brilla. ¡Y no aparece en la mantequilla!',
      askTogether: 'Si te pintaran la cara ahora mismo, ¿qué serías?',
      trick: 'Brillitos para siempre',
    },

    // ------------------------------------------------------------ guardian and legend
    carouselle: {
      // the old nursery song: "Caballito blanco, llévame de aquí". Who does not know it hears a child on a carousel, and that is enough
      moment: 'Nació cuando, después de tanto "caballito blanco, llévame de aquí", alguien le preguntó al oído: "¿Y TÚ adónde quieres ir?".',
      mischief: 'La vida da muchas vueltas, y la suya más: galopa con la maleta lista, y el mar nunca está más cerca.',
      gift: 'Te pasea cuarenta veces frente a la misma persona que te saluda. Y las cuarenta son bonitas.',
      wish: 'Cuando sueña, galopa derechito, derechito, hasta el mar.',
      askTogether: 'Si tuvieras un día libre enterito, ¿adónde iríamos?',
      trick: 'Galope de día libre',
    },
    encora: {
      moment: 'Nació después de la última reverencia, cuando una vocecita gritó "¡otra!" y la siguió todo el mundo.',
      mischief: 'Hace una reverencia, se despide y se asoma por el telón a ver si siguen ahí. Siete veces.',
      gift: 'Se ríe de tu chiste como si fuera nuevo, hasta la novena vez.',
      wish: 'Buenas noches. ¡Buenas noches! Y otra vez: ¡buenas noches!',
      askTogether: '¿Qué quieres hacer siempre "una vez más y ya"?',
      trick: '¡Otra, otra!',
    },
  },
};
