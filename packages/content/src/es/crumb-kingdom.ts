/**
 * Globe 4 in Spanish. The rules of the voice are in cozy-hollow.ts.
 *
 * - "Hacer buenas migas" (to make good crumbs) means to become friends: the whole globe in one name.
 * - "Sobremesa" is the time when the plates are empty and nobody gets up. The Count was its king when he was small, and
 *   that is all this globe is about.
 * - It is the globe of bread, so it speaks in the sayings of every grandparent, most of them bent a little. The comment beside
 *   a joke names its saying. Change the sentence and the joke is gone. A child must enjoy the sentence without the saying.
 * - Food has another name in every country. We write pan, miel, helado, pastel, papa, banana, refrigerador. Only the peas
 *   keep all three of their names, because that is the joke.
 *   Two foods follow the picture, not the English word: the river is amber, so it is honey (few of us grew up with maple syrup), and
 *   the golden triangle that Cambiwich got for his sandwich is an empanada.
 * - Some innocent kitchen sentences make grown-ups laugh for the wrong reason. Read a new one twice before it stays.
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Reino de las Buenas Migas',
  tagline: 'La cocina a las siete de la mañana',
  description: 'Los castillos son de pan, el volcán es una tostadora y el río es de miel. Por eso los barcos siempre llegan un poquito tarde.',
  wellName: 'Pozo del Galletero',
  intro: [
    /* nana */ '¡El Reino de las Buenas Migas! Aquí siempre son las siete de la mañana, y siempre huele a algo rico.',
    /* wick */ '¡Un castillo de pan! Pero... ¿por qué todo el mundo mastica corriendo?',
    /* hurry */ '¿Sillas? ¡Prohibidas! ¡Inventé comer de pie! Así se ahorra... se ahorra... ¡una silla! Muy eficiente. ¡Me voy, me voy, me fui!',
    /* nana */ 'Y pensar que de chiquito era el rey de la sobremesa. Siempre le quedaba una pregunta más. Ven, busquemos con quién sentarnos.',
  ],
  outro: [
    // certeza (certainty) + corteza (crust)
    /* loafenstein */ '¡Se sentaron! Lo sé con toda corteza. Y tú, el de los relojes: ¿cómo te fue hoy?',
    /* hurry */ '¿A mí? Eso no me lo pregunta nadie desde... ¡Ja! ¡No me senté! ¡Solo me ataba el zapato izquierdo! ¡Me voy, me voy, me fui!',
    /* wick */ '¡Pero si su zapato izquierdo lo tiene el río! Y toca esta silla. ¡Está CALENTITA!',
    // every baby is said to arrive with a loaf under its arm
    /* nana */ 'Un segundo entero en una silla. Por algo se empieza. Llévense un pan debajo del brazo, ustedes dos. Creo que oigo un carrusel.',
  ],
  stages: {
    'ck-01': {
      title: 'La nariz sabe el camino',
      intro: [/* wick */ '¡Ese río es de miel! ¿Ves al patito? Empezó a aterrizar el martes.'],
    },
    'ck-02': {
      title: 'Buenos días, más o menos',
      intro: [/* nana */ 'Algunos siguen sin desayunar. Tú da los buenos días y no esperes respuesta.'],
    },
    'ck-03': {
      title: 'El Pozo del Galletero',
      outro: [/* wick */ '¡Este sí tiene galletas de verdad! Ya revisé. Dos veces. Mejor reviso otra vez, por si acaso.'],
    },
    'ck-04': {
      title: 'Desayuno a la carrera',
      match: 'Duelo del desayuno',
      intro: [
        // "pan comido" (eaten bread): child's play
        /* hurry */ '¡Zapatos nuevos! ¡No hay tiempo! ¡Pan en una mano, zapato en la otra! ¡Desayunar es pan comido! ¡Mastiquen más rápido!',
        // "quien tiene boca se equivoca": whoever has a mouth makes mistakes
        /* wick */ 'Ay. Quien tiene boca se equivoca. Mordió el zapato.',
      ],
      outro: [
        // salgo (I am leaving) begins with sal (salt)
        /* hurry */ 'Se están sentando. ¡Con platos! ¡Y con SERVILLETAS! ¡Yo sal... sal... salgo corriendo! ¡Me voy, me voy, me fui!',
        /* wick */ '¿Sal? ¿Quería sal? ¡Pero si está en la mesa!',
      ],
    },
    'ck-05': {
      title: '¿Quién comió de mi plato?',
      // probar (to taste) + pruebas (evidence)
      intro: [/* stirlock */ '¡Aquí comió alguien! Calma. Ya probé todas las pruebas. Estaban riquísimas.'],
      outro: [/* wick */ '¡Una velita de cumpleaños! Te sonríen, te cantan y luego te SOPLAN. ¿A quién se le ocurre?'],
    },
    'ck-06': {
      title: 'Despacito por el río de miel',
      intro: [/* nana */ 'En este río nadie corre. Mi nieto lo intentó esta mañana. Ahora el río tiene su zapato izquierdo.'],
    },
    'ck-07': {
      title: 'Un asunto pegajoso',
      match: 'Duelo con mermelada',
      intro: [/* rushling */ '¡Siguiente bocado! ¡Siguiente bocado! Sigui... Mmm. ¿Eso es mermelada?'],
      outro: [/* wick */ '¡Las Prisitas se quedaron pegadas a la mesa! ¡Y la P, a la mermelada! Dicen las risitas que es la mejor reunión de su vida.'],
    },
    'ck-08': {
      title: '¿Se apaga la luz?',
      intro: [/* wick */ 'Cuando se cierra el refrigerador, ¿la luz sigue encendida? Necesito saberlo. Puede ser prima mía.'],
    },
    'ck-09': {
      title: 'Dejar reposar en lugar tibio',
      intro: [/* nana */ 'La masa crece igual que tú: con calorcito, con algo rico y sin nadie que grite "¿ya está?".'],
      outro: [/* wick */ '¿Más velitas? Bueno. Algunos amigos necesitan una para su Gran Brillo. ¡Pero aquí nadie sopla! ¿Prometido?'],
    },
    'ck-10': {
      title: 'Treinta segundos enteros',
      match: 'Duelo del microondas',
      intro: [/* hurry */ '¿Treinta segundos en el microondas? ¿TREINTA? ¡En treinta segundos puedo llegar tarde tres veces!'],
      outro: [
        // "vísteme despacio, que tengo prisa": dress me slowly, I am in a hurry
        /* wick */ '¡Se le olvidó el sándwich! Trae una notita: "Come despacio, que tienes prisa. Te quiere, Nana".',
        /* nana */ 'Le preparo uno todas las mañanas. Un día de estos va a leer la nota sentado.',
      ],
    },
    'ck-11': {
      title: 'Trae tu silla',
      intro: [
        // "un pedazo de pan" (a piece of bread): the kindest soul
        /* nana */ 'El guardián es enorme, pero es un pedazo de pan. No crece con un cronómetro: crece con compañía. Así que trae a alguien, y trae una silla.',
        /* wick */ '¡Yo traje la mía! Es un dedal.',
      ],
    },
    'ck-12': {
      // like the boy in the old story who would not grow up
      title: 'El pan que no quería crecer',
      match: 'Pankenstein',
      intro: [
        /* hurry */ '¡El pan tarda un DÍA entero en crecer! ¿Y quién tiene un día? Así que... ¡Bruma! ¡Ni sillas, ni mesa, ni esperas! Muy eficiente.',
        /* loafenstein */ 'Yo antes era más alto. Antes la gente se sentaba.',
        /* wick */ '¡Está plano como una pizza! ¡Rápido, a sentarse! No, perdón. ¡DESPACITO, a sentarse!',
      ],
      outro: [/* loafenstein */ 'Ah. Alguien se sentó. ¿Les molesta si crezco un poquito?'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ toast
    hoptoast: {
      // salto + tostada
      name: 'Saltostada',
      moment: 'Nació cuando el pan saltó de la tostadora. ¡Tin! Y la familia entera, medio dormida, saltó también.',
      mischief: 'Espera en la tostadora, sin hacer ruido, hasta que ya nadie está mirando.',
      // "las penas con pan son menos": sorrows are smaller with bread
      gift: 'Se levanta contigo, porque los lunes con pan son menos lunes.',
      wish: '¡Tin! Salta... y derechito otra vez bajo la manta.',
      askTogether: '¿Qué te hace saltar del susto, aunque sepas que ya viene?',
      trick: '¡Tin!',
    },
    scorchibald: {
      // chamuscado + Ricardo
      name: 'Chamuscardo',
      moment: 'Nació de un pan quemado, mientras alguien lo raspaba y decía: "Listo. Como nuevo".',
      // "al pan, pan": to call things by their name
      mischief: 'Al pan le dice pan. Al pan quemado le dice "muy doradito".',
      gift: 'Te enseña a raspar un mal comienzo: debajo siempre queda algo bueno.',
      wish: 'Míralo bien, a la luz del sol. ¿Ves? Muy doradito.',
      askTogether: '¿Qué salió mal hoy? ¿Y qué salió bien de todos modos?',
      trick: 'Señal de humo',
    },
    toastuvius: {
      // tostar + Vesubio
      name: 'Tostubio',
      moment: 'Nació la mañana en que trece primos pidieron pan tostado y en la tostadora solo cabían dos. Dos panes, no dos primos.',
      mischief: 'Entra en erupción cada tres minutos. Se ruega traer plato.',
      gift: 'Tiene tan buena puntería que el desayuno te llega volando hasta la cama.',
      wish: 'Faltan once primos. ¿Quién se sabe un juego?',
      askTogether: '¿Cuánta gente cabe en nuestra cocina?',
      trick: 'Erupción de migas',
    },

    // ------------------------------------------------------------ licking the spoon
    stirlock: {
      // cuchara + lupa, what every detective carries
      name: 'Cucharlupa',
      moment: 'Nació en una cuchara de madera, entre "solo una probadita" y la probadita número siete.',
      // "con las manos en la masa" (hands in the dough): red-handed. Here it is the tongue.
      mischief: 'Lo encuentras con la lengua en la masa y dice que está investigando.',
      gift: 'Siempre encuentra el último poquito de chocolate. Está en tu nariz.',
      wish: 'El viento trajo una pista: chocolate. ¡Está en tu nariz!',
      askTogether: '¿Qué te comes a cucharadas, directo del frasco?',
      trick: 'Caso cerrado',
    },
    beaterix: {
      // batir + Beatriz
      name: 'Batitriz',
      moment: 'Nació cuando dos personas se repartieron las varillas de la batidora, y cada una juraba que la otra tenía más masa.',
      mischief: 'Tiene dos cabezas, y las dos gritan al mismo tiempo: "¡No es justo!".',
      gift: 'Reparte por los dos lados a la vez, hasta que dos narices se encuentran en el medio.',
      wish: 'Dos cabezas, dos flores. Las medimos: son iguales.',
      askTogether: '¿Qué queremos siempre tú y yo al mismo tiempo?',
      trick: 'Nariz con nariz',
    },
    bowliver: {
      // tazón + Óliver, who asked for more
      name: 'Tazóliver',
      moment: 'Nació el día en que un tazón quedó tan bien lamido que alguien lo guardó sin lavarlo.',
      mischief: 'Grita "¿hay más?" dentro de su tazón, y el eco le da la razón: "Más, más, más".',
      gift: 'Donde tú ves un tazón vacío, encuentra una última cucharada.',
      wish: 'Bien lamido, sí. Lavado es otra cosa.',
      askTogether: '¿De qué quieres siempre más y más?',
      trick: 'Eco de tazón',
    },

    // ------------------------------------------------------------ from "noodles with nothing" to "just a little more"
    nothinoodle: {
      // fideo + nada
      name: 'Fideonada',
      moment: 'Nació de estas palabras: "Fideos sin nada, por favor. No, eso tampoco".',
      mischief: 'Saca todo lo verde de la comida, puntito por puntito. Hasta de la ensalada.',
      gift: 'Con nada es feliz. Los domingos, con un poco de mantequilla.',
      wish: 'Lo verde le encanta. En el florero, no en los fideos.',
      askTogether: '¿Qué comerías todos los días sin cansarte?',
      trick: 'Sin salsa, por favor',
    },
    undercarrot: {
      // zanahoria + espía
      name: 'Zanaespía',
      moment: 'Nació en la salsa de tomate: una zanahoria chiquita, de incógnito. Nadie se dio cuenta. Yo no te dije nada.',
      mischief: 'Se pone un fideo de bigote y pregunta: "¿Zanahoria? ¿Qué zanahoria?".',
      gift: 'Con el último bocado se quita el bigote. ¡Sorpresa! Te gusta la zanahoria.',
      wish: '¿Jugamos a las escondidas? Ya trae puesto el bigote.',
      askTogether: '¿Qué te gusta ahora que antes no te gustaba?',
      trick: 'Soy un tomate',
    },
    refillippa: {
      // rellenar + Jennifer
      name: 'Rellenifer',
      moment: 'Nació cuando alguien dijo "gracias, ya no puedo más" y en su plato aparecieron otras tres cucharadas.',
      mischief: 'Dice: "¡Mira, un colibrí!". Cuando vuelves a mirar, tu plato está lleno otra vez.',
      gift: 'Sabe que "¿ya comiste?" es otra forma de decir "te quiero".',
      wish: 'Esta vez el colibrí es de verdad. ¡Escucha cómo canta!',
      askTogether: '¿Quién cocina algo que a nadie más le sale igual?',
      trick: 'Un poquito más',
    },

    // ------------------------------------------------------------ the fridge
    skidget: {
      moment: 'Nació de un cubito de hielo que se cayó y de un pie que lo mandó debajo del refrigerador. Silbando.',
      mischief: 'Se derrite justo donde vas a pisar en calcetines.',
      gift: 'Te presta su frío cuando se te calienta la cabeza.',
      wish: '¡Directo debajo del refrigerador! Eso fue un golazo.',
      askTogether: '¿Qué hiciste una vez y luego silbaste como si nada?',
      trick: 'Calcetín mojado',
    },
    unlabella: {
      moment: 'Nació en el congelador, en la caja sin etiqueta. Es sopa. O es salsa. O es el pastel de cumpleaños de alguien.',
      // the saying about tastes: "nothing has been written". Now it is true.
      mischief: 'Les quita la etiqueta a las demás cajas y dice: "Sobre gustos no hay nada escrito".',
      gift: 'Es una caja de sorpresas: de un martes cualquiera saca una cena de fiesta.',
      wish: 'Que sea el pastel. Por favor, por favor, ¡que sea el pastel!',
      askTogether: '¿Qué sorpresa no vas a olvidar nunca?',
      trick: 'Brisa polar',
    },
    fridgerald: {
      // refrigerador + Geraldo
      name: 'Refrigeraldo',
      moment: 'Nació cuando el refrigerador tenía tantos dibujos que ya nadie se acordaba de su color.',
      mischief: 'No te deja ni acercarte a la leche hasta explicarte todos los dibujos, uno por uno.',
      gift: 'Guarda tu primer garabato en el mejor lugar: bien arriba.',
      wish: 'En el mejor dibujo, la flor es más grande que la casa.',
      askTogether: '¿Qué dibujo ponemos hoy en nuestro refrigerador?',
      trick: 'Puertas abiertas',
    },

    // ------------------------------------------------------------ the packed lunch
    sandwish: {
      // sándwich + beso
      name: 'Sandbeso',
      moment: 'Nació en la cajita del almuerzo, de una nota debajo del sándwich: un corazón, un beso y una huella de mantequilla.',
      mischief: 'Lee tu notita antes que tú y se la cuenta a la manzana.',
      gift: 'Viaja en tu mochila, para que al mediodía tengas un pedacito de casa.',
      wish: 'Otra notita, por favor. Esta vez, una que se cante.',
      askTogether: '¿Qué me escribirías en una notita para el almuerzo?',
      trick: 'Huella de mantequilla',
    },
    swapwich: {
      // cambiar + sándwich
      name: 'Cambiwich',
      moment: 'Nació en un picnic con los vecinos, cuando un sándwich de queso se cambió por dos empanadas. De los dos lados pensaron lo mismo: "¡Gané!".',
      mischief: 'Cambia gorros, sillas y, los viernes, la izquierda por la derecha.',
      gift: 'Con un solo bocado te lleva de visita a otra casa.',
      wish: 'Mi piedra redonda por tu piedra plana. ¡Gané! ¿Tú también?',
      askTogether: '¿En casa de quién te gustaría cenar, y qué llevarías tú?',
      trick: 'Mitad y mitad',
    },
    picnicolas: {
      // The same name, with the accent of San Nicolás.
      name: 'Picnicolás',
      moment: 'Nació cuando la comida para todo el viaje se terminó antes de llegar a la esquina.',
      mischief: 'Pregunta "¿ya comemos?" antes de que el cinturón haga clic.',
      gift: 'A su lado, un estacionamiento bajo la lluvia es el mejor lugar del mundo para un picnic.',
      wish: 'Cierras los ojos, los abres... ¡y ya son las ñam en punto!',
      askTogether: '¿Qué cosa rica viaja siempre con nosotros?',
      // "la hora en punto" (o'clock) + ñam
      trick: 'Las ñam en punto',
    },

    // ------------------------------------------------------------ something cold on a hot day
    oopsorbet: {
      // ¡ups! + sorbete
      name: 'Upsorbete',
      // "del plato a la boca se cae la sopa": between the plate and the mouth the soup falls
      moment: 'Nació en el viaje de la mano a la boca. Era el último bocado de helado. No llegó.',
      mischief: 'Se agarra fuerte con los dos brazos, dice "esta vez no me caigo" y se resbala igual.',
      gift: 'Te da su último bocado cuando el tuyo está en el suelo.',
      wish: 'En los sueños, el helado no tiene último bocado.',
      askTogether: '¿Qué es lo más triste que se te cayó alguna vez?',
      trick: 'Resbalón y plof',
    },
    drippopotamus: {
      // hipopótamo + gota
      name: 'Hipogótamo',
      moment: 'Nació el día de más calor, cuando el helado llegó antes al codo que a la boca.',
      mischief: 'Te reta a lamerte el codo. Nadie puede. Anda, haz la prueba.',
      gift: 'Deja un charco fresquito donde caben los pies de toda la familia.',
      wish: 'Para ese codo hace falta una manguera, no una servilleta.',
      askTogether: '¿Cómo te refrescas cuando hace demasiado calor?',
      trick: 'Panzazo al charco',
    },
    scoopberg: {
      // helado + iceberg
      name: 'Heladoberg',
      moment: 'Nació la noche de más calor, cuando toda la familia se sentó en el suelo de la cocina con un solo helado y cinco cucharas.',
      mischief: 'Se come todo el chocolate y le echa la culpa a la vainilla.',
      gift: 'Guarda una cuchara para quien no pueda dormir.',
      wish: '¡A tocar el tarro vacío! Con cinco cucharas hay orquesta.',
      askTogether: 'Si inventaras un sabor de helado, ¿cuál sería?',
      trick: 'A cucharada limpia',
    },

    // ------------------------------------------------------------ the table
    napkindly: {
      // servilleta + leal
      name: 'Servilleal',
      moment: 'Nació debajo de la pata corta de la mesa: una servilleta doblada, solo por esa noche. De eso hace nueve años.',
      mischief: 'Se toma el día libre, y toda la sopa se va para un lado.',
      // to know "de qué pata cojea" somebody (which leg is lame): to know their weak spot
      gift: 'Sabe de qué pata cojea la mesa, y la sostiene sin pedir aplausos.',
      wish: '¡Día libre! Hoy la mesa se apoya en una piedra plana.',
      askTogether: '¿Qué arreglamos en casa "solo por hoy" y así se quedó?',
      trick: 'Estornudo de nueve años',
    },
    tablittle: {
      // chiquita + mesa
      name: 'Chiquimesa',
      moment: 'Nació en la mesa chiquita, porque en la grande ya no cabía nadie. Era más baja, más ruidosa y mucho más divertida.',
      mischief: 'Cuenta su mejor chiste justo cuando estás tomando leche.',
      gift: 'Guarda una sillita para cualquier adulto que prefiera sentarse aquí.',
      wish: 'Las flores siempre van a la mesa grande. ¡Hoy no!',
      askTogether: '¿Qué chiste te hace reír siempre, aunque ya te lo sepas?',
      trick: '¡No me hagas reír!',
    },
    sitadel: {
      // sentada + ciudadela
      name: 'Sentadela',
      moment: 'Nació cuando doce personas se sentaron a una mesa para seis: en sillas de jardín, en un banquito y en una maleta.',
      mischief: 'Juega a las sillas musicales sin nadie más. Y pierde.',
      // more guests than soup? Add water.
      gift: 'Si llega más gente, le echa más agua a la sopa. Codo con codo, y nadie se queja.',
      wish: '¿Doce personas en una mesa para seis? ¡Que corra el aire!',
      askTogether: 'Si vinieran veinte personas a cenar, ¿en qué se sentarían?',
      trick: '¡Siéntense, que caben!',
    },

    // ------------------------------------------------------------ before and after the first coffee
    grumpresso: {
      // gruñir + expreso
      name: 'Gruñexpreso',
      moment: 'Nació a las 6:58, de alguien que antes del café solo sabía decir "mmf".',
      mischief: 'Contesta "mmf" a todo. Hasta a "¿cómo te llamas?".',
      gift: 'Por la mañana se queda a tu lado y no te pregunta absolutamente nada.',
      wish: 'Con una galleta, el "mmf" se convierte en "mmm".',
      askTogether: '¿En qué se nota que todavía no te despiertas del todo?',
      trick: 'Mmf',
    },
    cappucheery: {
      // capuchino + chispa
      name: 'Capuchispa',
      moment: 'Nació con el segundo sorbo de café, cuando alguien levantó la vista de la taza y dijo: "¡Buenos días! ¿Hace mucho que me hablas?".',
      mischief: 'Habla tan rápido que ya contestó tu próxima pregunta.',
      gift: 'Le dibuja un corazón en la espuma a quien tiene más cara de sueño.',
      wish: 'Toma aire. Eran nueve preguntas sin una sola coma.',
      askTogether: '¿Cuál fue la primera cosa bonita de hoy?',
      trick: 'Corazón de espuma',
    },

    // ------------------------------------------------------------ the birthday cake
    slicely: {
      // nobody dares to take "el de la vergüenza", the piece of shame
      moment: 'Nació del último pedazo de pastel, el de la vergüenza: "Cómetelo tú". "No, tú". "No, no, tú".',
      // "quien parte y reparte se queda con la mejor parte": who cuts the cake keeps the best piece. Not this one.
      mischief: 'Se parte y se reparte, para no ser nunca el último pedazo.',
      gift: 'Te da un empujoncito y susurra: "Anda, es para ti".',
      wish: '"No, no, cómetelo tú" es un abrazo con crema encima.',
      askTogether: '¿Para quién es el último pedazo, y por qué?',
      trick: 'Cada vez más chiquito',
    },
    tiltoria: {
      moment: 'Nació a medianoche, antes de un cumpleaños, cuando a un pastel torcido le pusieron otra estrella para disimular.',
      mischief: 'Se va de lado y dice que la torcida es la mesa.',
      gift: 'Te recuerda que alguien se desveló, solo por ti.',
      wish: 'La torre más famosa también se inclina. ¡Y es de piedra!',
      askTogether: '¿Quién te hizo una vez algo torcido y maravilloso?',
      // "la cereza del pastel": the icing on the cake
      trick: 'La estrella del pastel',
    },

    // ------------------------------------------------------------ the brown banana
    bananope: {
      // banana + "no, no"
      name: 'Bananono',
      moment: 'Nació en el frutero, de una banana. El lunes todo el mundo dijo: "Todavía no". El martes todo el mundo dijo: "Ya no".',
      mischief: 'Le sale otra peca cada vez que alguien dice "mañana".',
      gift: 'Se pone más dulce cada día, y solo de descansar.',
      wish: 'No se está pasando. ¡Se está endulzando mientras duerme!',
      askTogether: '¿Cuándo está más rica una banana: verde, amarilla o con pecas?',
      trick: 'Siesta en el frutero',
    },
    bananagain: {
      // re- (again) + banana, and nearly a rebanada (a slice)
      name: 'Rebanana',
      moment: 'Nació un domingo, cuando tres bananas que ya eran pura peca se convirtieron en el mejor pastel del año.',
      mischief: 'Dice que ese era el plan desde el principio.',
      gift: 'A lo que casi termina en la basura le inventa una segunda parte, mejor que la primera.',
      wish: '¿Una chispa de genio? Dice que ese siempre fue el plan.',
      askTogether: '¿Qué horneamos tú y yo el próximo domingo?',
      trick: 'Banana, el regreso',
    },

    // ------------------------------------------------------------ the smoke alarm at three in the morning
    insomnibat: {
      moment: 'Nació en el techo, en plena noche, de un "bip" chiquitito. Luego, nada. Luego, "bip".',
      mischief: 'Hace "bip" una sola vez y aguanta la respiración, para que nadie sepa de qué techo salió.',
      gift: 'Pasa toda la noche en vela para que tú puedas dormir.',
      wish: 'Bip... frío. Bip... tibio. ¡Bip! ¡Caliente, caliente!',
      askTogether: '¿Qué ruidito no te deja dormir? ¿Lo puedes imitar?',
      trick: '¿Qué techo fue?',
    },
    falsalarma: {
      moment: 'Nació en un desayuno, cuando el pan hizo sonar la alarma y el esposo de mamá, una bisabuela y un perro bailaron debajo con trapos de cocina.',
      mischief: 'Les grita "¡FUEGO!" al pan tostado, a las velitas y a un tomate muy rojo.',
      gift: 'Prefiere equivocarse cien veces antes que callarse la única vez que importa.',
      wish: 'La nieve no se quema. Ya lo comprobó tres veces.',
      askTogether: '¿Qué te dio un susto enorme y al final no era nada?',
      trick: 'Flamenco con trapos',
    },

    // ------------------------------------------------------------ leftovers
    wasagna: {
      // ex + lasaña
      name: 'Exlasaña',
      moment: 'Nació al fondo del refrigerador, en esa cajita que abrimos, olemos y volvemos a guardar. Alguna vez fue lasaña.',
      mischief: 'Jura que está fresca como una lechuga. Fresca, no. Verde, sí.',
      gift: 'Nunca se queja si alguien más huele un poco raro.',
      wish: 'Con una flor encima, tanto verde ya es primavera.',
      askTogether: '¿Qué huele horrible y aun así te encanta?',
      trick: 'Consumir antes de ayer',
    },
    leftoverlord: {
      // sobras + soberano
      name: 'Sobrano',
      // "juntos pero no revueltos": together, but not scrambled
      moment: 'Nació la noche en que seis sobras chiquitas se sentaron a la mesa, juntas pero no revueltas. ¡Qué banquete!',
      mischief: 'Invita a una papa, a dos aceitunas y al arroz de ayer a una cena de gala.',
      gift: 'Demuestra que un poquito de todo es muchísimo.',
      wish: '¡Trompetas, por favor! Va a entrar el arroz de ayer.',
      askTogether: 'Si mezclaras dos cenas en un solo plato, ¿cuáles serían?',
      trick: '¡Buen provecho!',
    },

    // ------------------------------------------------------------ the drawer full of sachets
    ketchuproar: {
      // kétchup + ¡pum!
      name: 'Ketchupum',
      moment: 'Nació cuando el kétchup no salía, no salía, no salía... y salió. Todo. En una camisa blanca recién lavada.',
      mischief: 'Dice "abrir aquí". Dónde queda "aquí", eso ya no lo dice.',
      gift: 'Le pinta una sonrisa a cada papa aburrida.',
      wish: 'Desde el tendedero saluda la camisa blanca. ¡Sin rencores!',
      askTogether: '¿Cuál fue tu desastre más grande?',
      trick: 'Abre fácil',
    },
    drawlrus: {
      // morsa + cajón
      name: 'Morsajón',
      moment: 'Nació el día en que el cajón de la cocina ya no cerró: cuarenta sobrecitos de kétchup, nueve elásticos y una llave que no abre nada.',
      mischief: 'Le pides las tijeras. Te da un silbato, dos corchos y una vela.',
      gift: 'Si nadie se acordó de comprar velitas, todavía le queda una.',
      wish: '¡Mira, con luz se ve todo! El cajón sí tenía fondo.',
      askTogether: '¿Qué cosa de nuestra cocina no tiene nombre? ¿Cómo le ponemos?',
      trick: 'Por aquí lo tenía',
    },

    // ------------------------------------------------------------ singles: already exactly right
    tortillow: {
      // tortilla + manta
      name: 'Tortimanta',
      moment: 'Nació entre las tortillas de maíz, en su servilleta tibia, cuando una mano entró por una y salió con tres.',
      mischief: 'Envuelve todo lo que tiene cerca: queso, arroz, un primo pequeño.',
      // "a falta de pan, tortillas": when there is no bread
      gift: 'A falta de pan, tortilla: es plato, cuchara y manta a la vez.',
      wish: '¡Shhh! El primo pequeño se durmió dentro de la tortilla.',
      askTogether: '¿En qué te envolverías ahora mismo?',
      trick: 'Tortilla voladora',
    },
    jamuscle: {
      // mermelada + músculo, and it sounds like "minúsculo": the smallest one opened it
      name: 'Mermúsculo',
      moment: 'Nació de un frasco de mermelada que nadie podía abrir. La persona más pequeña pudo. Y todo el mundo: "Es que yo ya lo había aflojado".',
      mischief: 'Se agarra la tapa con las dos manos y se pone color fresa.',
      gift: 'Se abre solito en cuanto alguien se lo pide por favor.',
      wish: 'Dos manos tibias, un "por favor"... ¡y pop!',
      askTogether: '¿Dónde tienes tu músculo más fuerte? ¡A ver!',
      trick: '¡Pop! Adiós, tapa',
    },
    kneezer: {
      // rodilla + hielo
      name: 'Rodihielo',
      // three names for one pea, from Argentina to Spain to Mexico
      moment: 'Nació de un paquete congelado de arvejas. O guisantes. O chícharos. Da igual: nadie lo cocina, porque vive curando rodillas.',
      mischief: 'Dice "¡ay!" antes que tú.',
      gift: 'Se sienta en el golpe hasta que el golpe se aburre.',
      wish: 'El golpe ya se aburrió. ¡A jugar otra vez!',
      askTogether: '¿Cuál de tus raspones tiene la mejor historia?',
      // the rhyme for every bump: "Sana, sana, colita de rana"
      trick: 'Sana, sana',
    },
    kimcheeky: {
      // kimchi + chillón
      name: 'Kimchillón',
      moment: 'Nació un segundo después de un "no pica nada", cuando tres personas corrieron por la leche.',
      mischief: 'Promete que casi no pica. Le sale humo por las orejas.',
      gift: 'Te da calorcito por dentro, hasta el meñique del pie.',
      wish: 'Si no pica nada, ¿quién se terminó la jarra de agua?',
      askTogether: '¿Qué comida te hizo poner la cara más graciosa?',
      trick: 'Casi no pica',
    },
    zesterday: {
      // limón + ayer
      name: 'Limonayer',
      moment: 'Nació en la puerta del refrigerador, del medio limón que alguien iba a usar ayer. Y la semana pasada. Y en mayo.',
      // "¿y yo qué soy?": what everybody says who was overlooked. Here the answer is easy.
      mischief: 'Cada vez que alguien corta un limón nuevo, suspira: "¿Y yo qué soy? ¿Medio limón?". Bueno, sí.',
      gift: 'Con unas gotitas suyas, el mango sabe más a mango y la sopa, más a sopa.',
      wish: 'Medio limón y un vaso de agua: ¡una limonada entera!',
      askTogether: '¿Cuándo te gusta estar a solas, y cuándo no?',
      trick: 'Guiño ácido',
    },

    // ------------------------------------------------------------ guardian and legend
    loafenstein: {
      // pan (bread), and the rest of the name stays
      name: 'Pankenstein',
      moment: 'Nació de un frasquito de masa madre. Le dieron de comer todos los días, hasta que necesitó su propia silla.',
      mischief: 'Si alguien come de pie, suspira y se hunde un poco.',
      gift: 'Crece un poco más por cada persona que se sienta a la mesa.',
      wish: 'Sube el sol, sube la masa. ¡Y ahora, siéntense a la mesa!',
      askTogether: '¿Quién se sienta dónde en nuestra mesa, y por qué?',
      trick: 'De la masa a la mesa',
    },
    wishember: {
      // deseo + vela, and it stays awake (se desvela)
      name: 'Desevela',
      moment: 'Nació del primer deseo de cumpleaños del mundo. Se apagaron todas las velitas, menos una. Esa se quedó a escuchar.',
      mischief: 'Sabe lo que pediste y casi, casi lo dice en voz alta.',
      gift: 'Te guarda el deseo calentito hasta que esté en su punto.',
      wish: 'Habla en sueños: "Tú pediste un... pediste un... zzz".',
      askTogether: '¿Qué es lo mejor de los cumpleaños, además del pastel?',
      trick: 'Sigue encendida',
    },
  },
};
