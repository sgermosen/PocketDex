/**
 * Globe 2 in Spanish. The voice and its rules are explained in cozy-hollow.ts.
 *
 * - Words that every country understands: "barro", "cometa" (kite), "pinza" (peg), "cremallera" (zip), "calabacín".
 *   "Hierba" is tall and wild, "césped" is short and proud.
 * - Where Spanish has its own joke about the same moment, it replaces the English one. The comment beside it says which.
 * - The ladybird has seven dots but no name: every country calls it something else, and the best known name is also an insult.
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Patio Salvaje',
  tagline: 'El jardín, según una hormiga',
  description: 'La hierba es un bosque, una regadera es una catarata y la cuerda de la ropa es el puente más largo del mundo.',
  wellName: 'Pozo del Barril',
  intro: [
    /* nana */ 'Así ve el jardín una hormiga. Cuidado con la cabeza. Eso es una margarita.',
    /* wick */ '¿Viento? ¿Aquí adentro? ¡A mí nadie me avisó! ¡Agarra el farol con las dos manos!',
    /* hurry */ '¡Cemento! ¡Todo liso, todo gris, todo recto! Nada que mirar. Nada que esperar. Muy eficiente. ¡Me voy, me voy, me fui!',
    /* nana */ 'Mi nieto. Una vez quiso planchar el césped. Ven, vamos a ver qué crece en las grietas.',
  ],
  outro: [
    /* mossquire */ '¡Ahora me acuerdo! Un diente de león no se guarda. Se sopla, y entonces hay cien. ¡Uno para todos!',
    /* hurry */ '¿Flores? ¿En cada grieta? ¿Tendría que... rodearlas? ¿De puntitas? ¡Voy a tardar todo el día!',
    /* wick */ '¡Lo hizo! ¡Las rodeó una por una, de puntitas! ¡Y yo me quedé en el viento y no me apagué!',
    /* nana */ 'Esa huellita en la piedra vieja es suya. Una vez se quedó quieto, solo para mí. Escucha... ¡gaviotas!',
  ],
  stages: {
    'bw-01': {
      title: 'Entre la hierba alta',
      intro: [/* wick */ '¡Aquí la hierba es más alta que un autobús! Ya conté una hoja. Solo me faltan las demás.'],
    },
    'bw-02': {
      title: 'Lo que la brisa se llevó',
      intro: [/* nana */ 'Aquí la brisa se lleva a los amigos, pero solo unos pasitos. Si alguien ya no está, vuelve a mirar en un rato.'],
    },
    'bw-03': {
      title: 'El barril de la lluvia',
      outro: [/* wick */ '¡Me asomé y había otra llamita adentro! ¡La saludé y me saludó al mismo tiempo! ¡Qué educada!'],
    },
    'bw-04': {
      title: 'Ropa al viento',
      match: 'Duelo en el tendedero',
      intro: [
        /* hurry */ '¡Camisas que saludan! ¿Sabes cuánto se tarda en devolverle el saludo a un tendedero entero? ¡Prisitas!',
        /* wick */ 'Trajo todavía más viento. Yo animo desde aquí. Desde adentro de tu manga.',
      ],
      outro: [
        /* wick */ '¡Las Prisitas se columpian en la cuerda! ¡Colgaron la P a secar y ahora son risitas! Y el Conde olvidó la corbata. ¡Nos está saludando!',
      ],
    },
    'bw-05': {
      title: 'Menú del día: barro',
      intro: [/* nana */ 'Alguien cocinó para nosotros. Parece chocolate, pero se mueve. La respuesta correcta es: "¡Mmm!".'],
      outro: [/* wick */ '¡Una corona de bellotas! ¡Mando yo hasta la hora de comer! Después, a lo mejor alguien la necesita para su Gran Brillo.'],
    },
    'bw-06': {
      title: 'La vuelta larga al estanque',
      outro: [
        /* wick */ '¡Mira, una piedra vieja debajo de las nuevas! Y tiene una huella muy, muy chiquita. ¿De quién será?',
        /* nana */ 'De alguien que una vez tuvo tiempo de quedarse quieto. Ven, el estanque es por aquí.',
      ],
    },
    'bw-07': {
      title: 'La gran carrera de caracoles',
      match: 'Duelo a paso de caracol',
      intro: [
        /* hurry */ '¡Una carrera! ¡Por fin algo sensato! ¡Preparados, listos, ya!... ¿Por qué no sale nadie?',
        /* rushling */ '¡Siguiente! ¡Siguiente! Sigui... oh. Tiene los ojitos en las antenas.',
      ],
      outro: [
        /* hurry */ '¡Cuatro horas para un metro! Yo tuve un caracol. Llegó en último lugar, y yo aplaudí hasta que... ¡No hay tiempo! ¡Me voy, me voy, me fui!',
        /* wick */ '¿Oíste eso? ¿El Conde... tuvo un caracol?',
      ],
    },
    'bw-08': {
      // hoja: a sheet of paper and a leaf
      title: 'Una hoja llena de hojas',
      intro: [/* nana */ 'Las hojas van en el libro más gordo. Las flores sin tallo, en la tacita del café. Así se guarda un verano.'],
    },
    'bw-09': {
      title: '¡Pero cuánto creciste!',
      intro: [/* nana */ 'Nunca se ve cuándo pasa. Miras un momento para otro lado, y el pantalón ya quedó corto.'],
    },
    'bw-10': {
      title: 'Exactamente un diente de león',
      match: 'Duelo de lunares',
      intro: [
        /* hurry */ '¡Un diente de león! ¡En MI camino! Queda exactamente uno, y mañana le echo cemento también. Muy eficiente.',
        /* rushling */ '¡Siguiente! ¡Siguiente! Perdón, florecita. ¡Siguiente!',
      ],
      outro: [
        /* rushling */ '¡Contamos los lunares de un escarabajito rojo! ¡Siete! ¿Podemos contar los de otro?',
        /* hurry */ '¿Contando lunares? ¿Con la barriga en la HIERBA? ¿Y mi cinta métrica? ¡No hay tiempo! ¡Me voy, me voy, me fui!',
      ],
    },
    'bw-11': {
      title: 'Respiramos hondo',
      intro: [/* nana */ 'Toma mucho aire. Suéltalo despacito. Así se sopla un diente de león. Y así se le habla a un caballero.'],
    },
    'bw-12': {
      title: 'El último diente de león',
      match: 'Musguetero',
      intro: [
        /* hurry */ '¡Ese caballero! ¡Todo el día cuidando una flor! ¡Una! Ya lo envolví en Bruma. ¡Me voy, me voy, me fui!',
        /* mossquire */ '¡Alto ahí! ¡Por aquí no pasa nadie! Estoy cuidando... estoy cuidando... ¿algo pequeñito?',
        /* wick */ 'Hace viento, y yo me quedo. Respiramos hondo: a la una, a las dos y a las... ¡tres!',
      ],
      outro: [/* mossquire */ 'Aire adentro... y afuera. Oh. Esto lo conozco. Acérquense, ustedes dos.'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ skipping stones
    pebblob: {
      moment: 'Nació a la orilla de un estanque, de la primera piedra que iba a dar saltitos en el agua. Dijo: "Plop".',
      mischief: 'No hace nada en todo el día, y lo hace justo donde te querías sentar.',
      gift: 'Se sienta a tu lado. Es todo lo que hace, y hay días en que eso lo es todo.',
      wish: 'Está justo donde te querías sentar. Con un cojín encima, ¡perfecto!',
      askTogether: '¿Cuál es tu lugar favorito para no hacer nada?',
      trick: 'Plop',
    },
    triplop: {
      moment: 'Nació cuando una piedra dio tres saltos en el agua. O siete, si los cuenta el abuelo.',
      mischief: 'Da sus mejores saltos cuando nadie mira, y luego pregunta quién los contó.',
      gift: 'Da un salto por cada cosa buena de tu día. Necesita un estanque larguísimo.',
      wish: '¡A ver quién salta más! Cuenta el abuelo: uno, dos, ¡siete!',
      askTogether: '¿Quién aguanta más saltando en un pie, tú o yo?',
      trick: 'Triple salto',
    },
    keepstone: {
      // piedra + recuerdo
      name: 'Piedrecuerdo',
      moment: 'Nació de la piedra perfecta para lanzar al agua. Tan perfecta que se fue a casa en un bolsillo.',
      mischief: 'Se esconde en un bolsillo el día de lavar la ropa, y la lavadora suena a helicóptero.',
      gift: 'Vive en el bolsillo de tu abrigo. Cuando metes la mano, ya está calentito.',
      wish: 'Cuando hace frío, siempre llega una mano de visita al bolsillo.',
      askTogether: '¿Qué ves en el suelo y siempre tienes que recoger?',
      trick: 'Calor de bolsillo',
    },

    // ------------------------------------------------------------ laundry in the wind
    quacklip: {
      // pinza + ¡cuac!
      name: 'Pinzacuac',
      moment: 'Nació cuando el cartero tocó el timbre y le abrió alguien con una pinza de la ropa en cada oreja y otra en la nariz.',
      mischief: 'Se te sienta en la nariz hasta que hablas como un patito.',
      gift: 'Aprieta fuerte, para que el viento no se lleve nada de lo que quieres.',
      wish: '¿Hablas como un patito? Entonces te hace falta un charco.',
      askTogether: '¿Cómo suenas si te tapas la nariz? ¡A ver!',
      trick: 'Cuac y clac',
    },
    shirtwheel: {
      // camisa + salto (mortal)
      name: 'Camisalto',
      moment: 'Nació un día de mucho viento, cuando una camisa mojada dio una voltereta en la cuerda y terminó abrazando a la vecina.',
      mischief: 'Saluda con las dos mangas a quien pasa, hasta que alguien le contesta.',
      gift: 'Te seca las lágrimas con la manga limpia. Con la otra, jamás.',
      wish: 'Primero el sol y después el abrazo. La vecina da las gracias.',
      askTogether: '¿Quién de nuestra calle siempre devuelve el saludo?',
      trick: 'Vuelta al tendedero',
    },
    linenoceros: {
      // sábana, sabana + rinoceronte
      name: 'Sabanoceronte',
      moment: 'Nació cuando dos personas intentaron doblar una sábana con elástico. Ganó la sábana. Las encontraron adentro, riéndose.',
      // sabana (savannah) and sábana (bed sheet)
      mischief: 'Cruza el jardín como un rinoceronte de la sabana y te cae encima como lo que es: una sábana.',
      gift: 'Te arropa de noche, y toda la cama huele a viento y a sol.',
      wish: 'Por más que corra por la sabana, toda sábana termina en la cama.',
      askTogether: '¿Qué cosas solo salen bien entre dos?',
      trick: 'A toda vela',
    },

    // ------------------------------------------------------------ the first strawberry
    shyberry: {
      // sonrojarse + fresa. The three of the family end in -fresa
      name: 'Sonrofresa',
      moment: 'Nació de una fresa pálida. Toda la familia la miró tanto, pero tanto, que se puso roja.',
      mischief: 'Se tapa con una hojita y cree que lo demás no se le ve.',
      gift: 'Cuando te sonrojas, se sonroja contigo. Así ya son dos.',
      wish: 'La hojita le tapa la nariz. La piedra, todo lo demás.',
      askTogether: '¿Cuándo te pones como un tomate?',
      trick: 'Mejillas de fresa',
    },
    earlyberry: {
      // madrugar + fresa
      name: 'Madrufresa',
      moment: 'Nació la mañana en que por fin maduró la primera fresa. Alguien con plumas madrugó más.',
      mischief: 'Se levanta a las cinco y le cuenta a todo el mundo lo temprano que es.',
      gift: 'Te despierta para ese minuto calladito en que el jardín entero es tuyo.',
      wish: 'A quien madruga, la siesta le ayuda.',
      askTogether: '¿Qué es lo primero que oyes al despertarte?',
      trick: 'Concierto de las cinco',
    },
    strawbelly: {
      // barriga + fresa
      name: 'Barrifresa',
      moment: 'Nació cuando cuatro personas recogieron fresas toda la mañana y la canasta llegó a casa vacía.',
      mischief: 'Dice que fue el pájaro. Su babero dice otra cosa.',
      gift: 'Te guardó la última fresa detrás de la espalda. Está mordida, pero poquito.',
      wish: 'Le preguntamos al pájaro, y cantó: "¡Yo no fui, yo no fui!".',
      askTogether: '¿Qué comida nunca llega entera a nuestra casa?',
      trick: 'Malabares con fresas',
    },

    // ------------------------------------------------------------ watering day
    knozzle: {
      // manguera + rumba
      name: 'Manguerumba',
      moment: 'Nació dentro de la manguera, justo cuando alguien se asomó a ver por qué no salía agua.',
      mischief: 'En cuanto llega el agua, baila como una serpiente con cosquillas. Y entonces baila todo el mundo.',
      gift: 'Te regala un arcoíris pequeñito. ¡Pero no te muevas!',
      wish: 'Sin música no hay rumba. Solo hay una manguera.',
      askTogether: '¿Cuánto aguantas sin moverte? ¿Probamos?',
      trick: 'Ducha sorpresa',
    },
    wateringo: {
      // regar + flamenco. The first half of "Wateringo" is a toilet in Spain.
      name: 'Regamenco',
      moment: 'Nació el día en que la persona más pequeña de la casa regó los tomates, sus dos zapatos y a un tío que dormía la siesta.',
      mischief: 'Te riega los pies y cada mañana revisa si ya creciste.',
      gift: 'Sabe quién necesita una gotita y quién la regadera entera.',
      wish: '¡Olé! Con una flor en el pelo se riega mucho mejor.',
      askTogether: '¿Qué crees que hace crecer a las personas?',
      // flamenco: the pink bird and the dance
      trick: 'Flamenco en una pata',
    },
    pouradox: {
      moment: 'Nació cuando alguien terminó de regar a mano la maceta número cuarenta... y empezó a llover.',
      mischief: 'Espera a que el auto esté limpio, la ropa tendida y el picnic servido. Entonces, plic.',
      gift: 'Hoy riega por ti. Ya puedes acostarte en la hierba. Está un poquito mojada, nada más.',
      wish: '¿Llueve en el picnic? ¡Pues estiramos la mantita en la sala!',
      askTogether: 'Si pudieras pedir el clima de mañana, ¿qué pedirías?',
      trick: 'Perdón con arcoíris',
    },

    // ------------------------------------------------------------ the plant that everyone forgot
    thirstle: {
      // seco + cardo, and it sounds like a Ricardo with no water
      name: 'Secardo',
      moment: 'Nació en un balcón, en la maceta que nadie regó, porque todo el mundo pensó: "Seguro que ya la regó alguien".',
      mischief: 'Está tan seco que cruje cuando se enoja. Cruje todo el día.',
      gift: 'Te recuerda que un día con espinas también puede terminar en flor.',
      wish: 'Anoche soñó que todo el mundo llegaba con una regadera.',
      askTogether: '¿Quién se acuerda de lo que a todo el mundo se le olvida?',
      trick: 'Tos de desierto',
    },
    swoonflower: {
      // flor + soponcio: the fainting fit of every grandmother and every telenovela
      name: 'Floponcio',
      moment: 'Nació cuando una planta con sed se desmayó como en las telenovelas, bebió un vaso de agua y se levantó como si nada.',
      mischief: 'Le da un soponcio. Abre un ojo para ver si estás mirando. Le da otro soponcio.',
      gift: 'Siempre se vuelve a levantar. Y de paso te levanta a ti.',
      wish: '¿Listo el cojín? Así el soponcio le sale mucho más bonito.',
      askTogether: '¿Quién hace más teatro en nuestra familia?',
      trick: '¡Ay, me desmayo!',
    },
    geraniumph: {
      // geranio + triunfo
      name: 'Geraniunfo',
      moment: 'Nació del geranio que sobrevivió a dos mudanzas, tres gatos y un pelotazo.',
      mischief: 'Les enseña sus cicatrices a las plantas nuevas. La historia del segundo gato dura toda la tarde.',
      gift: 'Dice "de esta también salimos", y le crees: ya salió de tres gatos y un pelotazo.',
      wish: 'Volvió la pelota. Quiere pedir perdón.',
      askTogether: '¿Quién o qué aguanta de todo en nuestra casa?',
      trick: 'Aquí sigo',
    },

    // ------------------------------------------------------------ the paddling pool that leaks
    floppool: {
      // piscina + ¡flop!
      name: 'Pisciflop',
      moment: 'Nació la noche en que la piscina inflable se desinfló. El césped amaneció hecho un lago. Y el lago ya tenía rana.',
      mischief: 'Se desinfla mientras le hablas. Pffff. Dice que sí, que te está escuchando.',
      gift: 'Se echa a tu lado en la hierba, y ahí se quedan hasta que les vuelve el aire.',
      wish: 'Pffff no es un agujero. Pffff es una siesta de las buenas.',
      askTogether: '¿Qué desaparece siempre en nuestra casa, y nadie sabe cómo?',
      trick: 'Me desinflo',
    },
    patchlantic: {
      // parche + Atlántico
      name: 'Parchelántico',
      moment: 'Nació debajo del parche número once, cuando la piscina ya era más parche que piscina.',
      mischief: 'Quiere tapar los once parches con las manos. Tiene dos manos.',
      gift: 'Te enseña sus parches, uno por uno. Todos dicen lo mismo: "No te cambiamos por nada".',
      wish: 'El parche número doce es una flor. Está ahí solo por bonita.',
      askTogether: 'Si una piscina inflable fuera un océano, ¿quién viviría ahí?',
      // hola (hello) and ola (wave) sound the same
      trick: '¡Hola, ola!',
    },
    poolligator: {
      // piscina + cocodrilo
      name: 'Piscidrilo',
      moment: 'Nació cuando dos mamás, un abuelo, tres primos y un cocodrilo inflable se metieron en la piscina, y el agua salió corriendo.',
      mischief: 'Se muerde la cola para que no se salga el agua. Un solo bostezo, y adiós piscina.',
      gift: 'Te lleva en el lomo de orilla a orilla, despacito, como un barco muy importante.',
      wish: 'Que esta piedra le sujete la cola. Así ya puede bostezar en paz.',
      askTogether: '¿Qué cosa no cabe en nuestra casa, pero la quieres igual?',
      trick: 'Remojo eterno',
    },

    // ------------------------------------------------------------ the kite in the tree
    stuckite: {
      // atasco + cometa
      name: 'Atascometa',
      moment: 'Nació en lo más alto del árbol más alto, donde hay una cometa sentada desde el domingo.',
      mischief: 'Dice que no necesita ayuda, que está mirando el paisaje. Con los ojos cerrados.',
      gift: 'Vuela todo lo alto que puede... sin soltarte la mano.',
      wish: '¡En el árbol desde el domingo! Hay pastel para quien se baje.',
      askTogether: '¿Cuál es el lugar más alto donde has estado?',
      trick: 'Vuelo bajito',
    },
    ladderador: {
      // The name stays: in Spanish it sounds like "ladrador", a dog that likes to bark.
      moment: 'Nació debajo del árbol, cuando una vecina subió a rescatar la cometa, un vecino sostuvo la escalera y otros nueve opinaron.',
      mischief: 'En cuanto pones un pie, mueve la cola con todo el cuerpo. Nadie puede subir por una escalera contenta.',
      gift: 'Por ti no mueve ni un escalón. En una escalera tan contenta, eso es amor.',
      wish: 'Opinar da muchísima sed. ¡Nueve vasos de agua, por favor!',
      askTogether: '¿A quién llamas cuando algo se atasca de verdad?',
      trick: 'Un escalón más',
    },
    branchive: {
      // rama + archivo
      name: 'Ramarchivo',
      moment: 'Nació después de una tormenta, cuando del viejo árbol cayeron tres veranos: una pelota, una cometa y un zapato izquierdo.',
      mischief: 'No suelta nada, por si acaso. Desde marzo tiene la gorra del cartero.',
      gift: 'Te guarda una rama libre, justo a tu altura.',
      wish: '¡Brrr! El cartero pregunta otra vez por su gorra.',
      askTogether: '¿Qué perdimos por ahí que todavía nos está esperando?',
      trick: 'Lluvia de tesoros',
    },

    // ------------------------------------------------------------ the mud kitchen
    mudumpling: {
      // barro + buñuelo
      name: 'Barroñuelo',
      moment: 'Nació en la cocina de barro, cuando alguien probó la sopa por educación, dijo "¡mmm!" y le sirvieron otro plato.',
      mischief: 'Sale limpito del baño. Le dura cuatro segundos.',
      gift: 'Cocina para ti en los días grises. Solo tienes que decir: "¡Mmm!".',
      wish: '¡Mmm! Esta vez la sopa sí es de chocolate.',
      askTogether: '¿Qué te comiste una vez solo por cariño?',
      trick: '¡Plaf de barro!',
    },
    mudame: {
      // The name stays: it reads like "múdame" (change my clothes), just right for a cook covered in mud.
      moment: 'Nació cuando alguien pidió una pizza en la cocina de barro y le contestaron: "Hay barro".',
      mischief: 'Recita el menú: sopa de barro, mascarilla de barro y la sorpresa. La sorpresa es barro.',
      gift: 'Siempre tiene mesa para ti. Es un tronco. Es la mejor mesa de la ciudad.',
      wish: '¿La mejor mesa de la ciudad, y sin estrella? ¡Aquí la tienes!',
      askTogether: '¿Qué habría en el menú de tu restaurante?',
      trick: 'Sopa del día',
    },

    // ------------------------------------------------------------ dandelion wishes
    wishoosh: {
      // soplido + deseo
      name: 'Soplideseo',
      moment: 'Nació de un soplido demasiado fuerte. Todos los deseos cayeron en el café de la tía.',
      mischief: 'Se agarra el pelo con las dos manos y te pide que respires para otro lado.',
      gift: 'Lleva tu deseo a la casa de al lado, por si ahí les falta uno.',
      wish: 'Ya tiene gorrito de lana. Puedes volver a respirar.',
      askTogether: '¿Cuál de tus deseos ya se cumplió?',
      trick: 'Estornudo de deseos',
    },
    dandelawn: {
      // césped + (diente de) león
      name: 'Cespeleón',
      moment: 'Nació un año después, cuando el césped perfecto del vecino amaneció con cien puntitos amarillos. Nadie vio nada.',
      mischief: 'Cada mañana se recorta con tijeritas de uñas y cuenta los puntitos amarillos. Siempre hay uno más.',
      gift: 'Deja un rincón salvaje, para las abejas y para los pies descalzos.',
      wish: 'Cuenta puntitos como ovejas: noventa y ocho, noventa y... zzz.',
      askTogether: '¿Qué desorden te parece bonito?',
      trick: 'Cien solecitos',
    },

    // ------------------------------------------------------------ zucchini season
    zucchinini: {
      moment: 'Nació el día en que al primer calabacín lo pesaron, lo midieron y le tomaron fotos, como a un bebé.',
      mischief: 'Le cuenta a toda la calle que creció solito. Se le olvida decir quién lo regó.',
      gift: 'Aplaude todo lo que haces por primera vez, aunque sea algo chiquito.',
      wish: 'Su primera foto de bebé: di "queso"... ¡y flash!',
      askTogether: '¿Qué hiciste esta semana sin ayuda de nadie?',
      trick: 'Foto de bebé',
    },
    zuccolosso: {
      moment: 'Nació después de la sopa de calabacín, el pastel de calabacín y el helado de calabacín, cuando los vecinos se escondieron detrás del sofá.',
      mischief: 'Se pone un lazo, toca el timbre y se hace pasar por regalo.',
      gift: 'Alcanza para toda la calle. Y para la calle de al lado también.',
      wish: '¡Basta de sopa! Con este calabacín armamos un barco pirata.',
      askTogether: '¿Qué tenemos de sobra, y a quién le gustaría un poco?',
      trick: '¡Llévate otro!',
    },

    // ------------------------------------------------------------ the snail race
    escargogo: {
      moment: 'Nació en la salida de una carrera de caracoles, cuando alguien gritó "¡ya!" y no pasó nada.',
      mischief: 'A los diez centímetros da la vuelta, porque se le olvidó despedirse.',
      gift: 'Te enseña todo lo que solo se ve despacito.',
      wish: 'Ya que vuelve a despedirse, que lleve flores.',
      askTogether: '¿Qué es lo más chiquito que viste hoy?',
      trick: '¡Agárrate fuerte!',
    },
    slimousine: {
      moment: 'Nació a la hora de dormir, cuando el caracol ganador cruzó por fin la meta y todo el mundo aplaudió en pijama.',
      mischief: 'Desenrolla su propia alfombra plateada y saluda al público. No hay público.',
      gift: 'Cabe todo el mundo, y nadie tiene que correr.',
      wish: '¡Mira para arriba! Vinieron todas las estrellas. ¡Eso sí es público!',
      askTogether: '¿Cuál es el camino más largo y más lindo para volver a casa?',
      trick: 'Final de foto',
    },

    // ------------------------------------------------------------ the tent in the garden
    tentimid: {
      // acampar + pánico
      name: 'Acampánico',
      moment: 'Nació la noche en que la familia acampó en el jardín. A las once, la tienda de campaña ya dormía sola.',
      mischief: 'Con cada ruido pregunta: "¿Qué fue eso?". Casi siempre fue su propia cremallera.',
      gift: 'Se cierra bien, para que la oscuridad se quede afuera y los cuentos, adentro.',
      wish: '¿Qué fue eso? Un grillo. ¿Y eso? La segunda estrofa.',
      askTogether: '¿Dónde te gustaría pasar una noche entera bajo las estrellas?',
      trick: 'Farolito de tela',
    },
    tentrum: {
      // berrinche + carpa
      name: 'Berrincarpa',
      moment: 'Nació la mañana en que hubo que meter la tienda de campaña en la fundita de donde, según dicen, salió.',
      mischief: 'Deja que le metas tres esquinas y se sale por la cuarta.',
      gift: 'Cuando llueve, no se moja nadie. Eso sí: ni una palabra sobre la funda.',
      wish: 'Primero, enfriar los ánimos. De la funda hablamos después.',
      askTogether: '¿Qué te ayuda cuando estás a punto de explotar?',
      trick: '¡Zas, abierta!',
    },

    // ------------------------------------------------------------ the cherry stone
    pitooey: {
      // cereza + -azo, the ending of every great shot. The English name begins with a rude word in several countries.
      name: 'Cerezazo',
      moment: 'Nació el día en que la abuela ganó el concurso de escupir semillas de cereza. La suya llegó una mesa más lejos.',
      mischief: 'Infla los cachetes, te mira y espera a que te rías primero.',
      gift: 'Se acuerda exactamente de dónde cayó. Ahí va a crecer algo.',
      wish: 'Con viento a favor, la abuela gana por dos mesas.',
      askTogether: '¿Qué concurso de tonterías ganarías tú?',
      trick: 'Récord mundial',
    },
    cherishade: {
      // cerezo + sombra
      name: 'Cerezombra',
      moment: 'Nació diez veranos después. Justo donde cayó la semilla ganadora había un árbol.',
      mischief: 'Le suelta una cereza en la nariz a quien solo quería una siesta cortita.',
      gift: 'Guarda una sombra redonda y fresquita para toda la gente que alguna vez fue chiquita.',
      wish: 'Un columpio en la rama, y toda la gente vuelve a ser chiquita.',
      askTogether: '¿Qué podríamos plantar hoy para quien viva aquí en diez años?',
      trick: 'Nieve de cerezo',
    },

    // ------------------------------------------------------------ singles: already exactly right
    carrotango: {
      // zanahoria + tango. In "Carrotango" a child hears a car that dances.
      name: 'Zanatango',
      moment: 'Nació cuando salió de la tierra una zanahoria con dos piernas. Le pusieron nombre, y ya nadie se la pudo comer.',
      mischief: 'Se escapa de la ensalada bailando, un minuto antes de la cena.',
      gift: 'Baila contigo aunque tengas dos pies izquierdos. Los suyos son los dos anaranjados.',
      wish: 'Dos pies anaranjados y una piedra plana: ¡ya hay pista de baile!',
      askTogether: '¿Qué comida era tan linda o tan graciosa que no te la pudiste comer?',
      trick: 'Tango de zanahoria',
    },
    compozart: {
      moment: 'Nació debajo de la tapa del compost, esa que solo levanta la persona más valiente de la familia.',
      mischief: 'Dirige sus olores como una orquesta. El repollo viejo tiene un solo.',
      gift: 'Toma las sobras de un mal día y las convierte en tierra buena y calentita.',
      wish: 'Cuando sopla el viento, toda la calle disfruta el solo de repollo.',
      askTogether: 'Si un repollo viejo tocara en una banda, ¿cómo sonaría?',
      trick: 'Sinfonía de olores',
    },
    gnomotion: {
      // gnomo + "no me muevo" (I am not moving). The g is silent.
      name: 'Gnomemuevo',
      moment: 'Nació cuando el gnomo del jardín empezó a amanecer cada día en otro lugar, siempre con cara de no haber roto un plato.',
      mischief: 'Solo se mueve cuando parpadeas. Cada vez está más cerca del pastel.',
      gift: 'Cuida tu jardín toda la noche, aunque tu jardín sea una sola maceta.',
      wish: 'Con un pedacito de pastel al lado, ahora sí que no se mueve.',
      askTogether: '¿Qué crees que hacen nuestras cosas cuando nadie las mira?',
      trick: '¿Se movió?',
    },
    wormbulance: {
      // lombriz + ambulancia
      name: 'Lombulancia',
      moment: 'Nació de una nota para la escuela: "Perdón por llegar tarde. Había demasiadas lombrices que salvar".',
      mischief: 'Va a cada emergencia a toda velocidad: un metro por hora, con sirena y todo.',
      gift: 'Atiende todas las emergencias pequeñas, porque son justo de su tamaño.',
      wish: '¡Energía al máximo! Ahora va a dos metros por hora.',
      askTogether: '¿Qué o a quién hemos rescatado tú y yo?',
      trick: '¡Abran paso!',
    },
    mushrumour: {
      // champiñón + chisme (gossip)
      name: 'Champichisme',
      moment: 'Nació bajo un arbusto, la noche en que alguien susurró: "Pero no se lo cuentes a nadie".',
      mischief: 'Les cuenta a los tulipanes lo que dijeron las rosas. Las rosas no dijeron nada.',
      gift: 'De todo lo que oye de ti, solo repite lo bonito.',
      wish: 'Lo bonito no se susurra. ¡Se cuenta a pleno sol!',
      askTogether: '¿Qué cosa linda puedes decir de alguien que no está aquí?',
      trick: 'Que corra la voz',
    },

    // ------------------------------------------------------------ guardian and legend
    mossquire: {
      // musgo + mosquetero, and so his trick is "one for all": one dandelion, and then a hundred
      name: 'Musguetero',
      moment: 'Nació cuando alguien, con una rama por espada, dijo: "Este diente de león no lo pisa nadie".',
      mischief: 'Les grita "¡alto ahí!" a las abejas, a las nubes y a su propio caracol.',
      gift: 'Cabalga despacito a tu lado y protege todo lo pequeño. A veces, lo pequeño eres tú.',
      wish: 'Un soplo, y ya hay cien dientes de león que cuidar.',
      askTogether: '¿Qué cosa pequeña defenderías con una espada de madera?',
      trick: 'Uno para todos',
    },
    firstdrop: {
      // primera + gota
      name: 'Primigota',
      moment: 'Nació después de un verano larguísimo y seco, cuando alguien estiró la mano y preguntó: "¿Eso fue una gota?".',
      mischief: 'Cae en una sola nariz y deja a todo el cielo esperando.',
      gift: 'Trae el olor a tierra mojada, y la calle entera sale corriendo a mojarse.',
      wish: '¿A qué huele la lluvia? A piedra calentita. ¡Toda la calle lo sabe!',
      askTogether: '¿Qué sientes en la cara ahora mismo?',
      trick: 'La primera lluvia',
    },
  },
};
