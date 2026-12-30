/**
 * Globe 6 in Spanish. The rules of the voice are in cozy-hollow.ts.
 *
 * - "Vaivén" is there and back again, like an echo. Nana explains the name in ea-02: "aquí todo va y viene".
 * - The word on every label is "Luego", the favourite answer of every grown-up, so nothing else here happens "luego": it happens
 *   "después". In ea-08 Wick writes the answer to it: "Ahora". The butterfly says it, too.
 * - Every country picks up the telephone with another word. Count Hurry has no time to choose and says them all: "¿Aló? ¿Bueno? ¿Diga?".
 * - Many jokes are old sayings taken at their word: "largo y tendido", "pendiente de un hilo", "cruzar el charco", "un as en la manga",
 *   "la casa por la ventana". A comment stands beside each of them. Change the words and the joke is gone.
 * - A tape is a "casete", a game controller a "control", a battery a "batería". What lends its battery here is a real "linterna".
 * - The old owl is Memorabelle. "Lechuza" is a witch in Mexican stories and bad luck in others, so she is a "búho".
 * - Many names are even better in Spanish and have to stay: Recordito (recordar), Postalgia (postal), Cablamari (cable and calamar),
 *   Anecdodo (anécdota), Emigrandpa (emigrar), Molarch (molar) and Onoffrey, who sounds like Onofre, a real and very old name.
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Desván Vaivén',
  tagline: 'Nada se perdió. ¿Ya buscaste arriba?',
  // "sacar a bailar": to ask for a dance
  description: 'Caminos de cinta de casete, montañas de maletas y un lago lleno de fotos. Aquí el polvo no se sacude: se saca a bailar.',
  wellName: 'Pozo del Gramófono',
  intro: [
    /* nana */ '¡El desván de todo el barrio! Aquí todo se guarda "por si acaso". Así que la otra mitad del boleto tiene que andar por ahí.',
    /* wick */ '¡Hay etiquetas por todas partes! ¡En las cajas, en la escalera, en MÍ! Y todas dicen: "Luego".',
    /* hurry */ '¿Canciones viejas? ¡Luego! ¿Historias viejas? ¡Luego! ¡Un desván entero en nueve minutos! Muy eficiente. ¡Me voy, me voy, me fui!',
    /* nana */ '"Luego" es lo que se escribe en una caja cuando se quiere decir "nunca". Suban, suban. Y cuidado con la cabeza.',
  ],
  outro: [
    /* memorabelle */ '¡Memorabelle! ¡Así me llamo! Y tú eres Wick. Y tú, el de los seis relojes, tú eres el pequeño...',
    /* hurry */ '¡No lo digas! Nadie me llama así desde que tenía siete años y un pequeño... ¿un pequeño qué? ¡Me voy, me voy, me fui!',
    /* wick */ '¡Tuvo un minuto, Nana! ¡Abrió su caja, y ahí estaba la otra mitad del boleto! ¡Y esta vez no le puso "Luego"!',
    /* nana */ 'Dice "pasan dos". No dice hasta cuándo. Y ahora, a buscar los guantes. El próximo globo es muy, muy callado.',
  ],
  stages: {
    'ea-01': {
      title: 'Cuidado con la cabeza',
      intro: [/* wick */ '¡Pum! Eso era una viga. ¿A las llamitas nos salen moretones? Despacito, por favor. Necesito un momento.'],
    },
    'ea-02': {
      // the echo of "hola" loses a letter each time
      title: 'Hola, ola, la',
      intro: [
        /* wick */ '¡Hola! ...¡Hola! ...¡Hola! ¡Nana, aquí arriba hay tres Wicks! ¡Y qué amables somos!',
        /* nana */ 'Es el eco. Aquí todo va y viene. Ayuda a un amigo de la música y verás cuántos más se acercan a escuchar.',
      ],
    },
    'ea-03': {
      title: '¿Quién juega conmigo?',
      match: 'Duelo para dos',
      intro: [
        /* hurry */ '¿Un juego para DOS? ¡Con uno se termina mucho antes! ¡Prisitas, una caja! ¡Etiqueta: "Luego"!',
        /* rushling */ '¡Siguiente! ¡Siguiente! ...¿Siguiente nivel?',
        /* wick */ '¡Quieren jugar! ¡Rápido, un Duelo de Ánimos, antes de que el Conde se dé cuenta!',
      ],
      outro: [
        /* hurry */ '¿Se TURNAN? ¿Y esperan? ¿Y qué son esas RISITAS? ¡Me voy, me voy, me fui!',
        /* wick */ 'Al salir pisó un botón. ¡Nuevo récord! Nunca lo va a saber.',
      ],
    },
    'ea-04': {
      title: 'El Pozo del Gramófono',
      outro: [/* wick */ 'Dije mi deseo bajito, bajito, y el pozo lo cantó a todo volumen. ¡Con trompetas! Ya se enteró el desván entero.'],
    },
    'ea-05': {
      title: 'La letra inventada',
      intro: [
        /* nana */ 'Aquí arriba ya nadie se sabe la letra. Mejor. La nuestra es más bonita.',
        /* wick */ '¡Y este lazo nuevo es un ocho tumbado! ¡No empieza ni termina! ¿Por dónde lo agarro? Ah. ¡Por donde sea!',
      ],
      outro: [/* wick */ '¡Un diapasón! Se sabe una sola nota, pero se la sabe de memoria. Algunos amigos necesitan uno para su Gran Brillo.'],
    },
    'ea-06': {
      title: 'Por la montaña de maletas',
      intro: [/* nana */ 'Todas estas maletas vieron mundo. Camina despacito y te lo cuentan.'],
      outro: [/* wick */ '¡Esta maletita se quiere ir contigo! Huele a tren, a mar y a sándwich ajeno.'],
    },
    'ea-07': {
      title: 'Talones en el suelo',
      intro: [/* nana */ '¡A medirse, a ver quién creció! La espalda contra la puerta y los talones en el suelo. Wick, te estoy viendo.'],
    },
    'ea-08': {
      title: 'Esa letra me suena',
      match: 'Duelo de lo que no cabe',
      intro: [
        /* hurry */ '¿De quién es esta caja? ¡Ya dice "Luego"! ¡Qué eficiente! ¿Y quién escribió...? Pero si esta es MI letra.',
        /* nana */ 'Tenías ocho años. Dijiste: "La abro cuando tenga un minuto".',
        /* wick */ 'Se puso pálido. Más pálido, digo. ¿Y si lo animamos a él también?',
      ],
      outro: [
        /* hurry */ '¡No tengo un minuto! ¡Nunca en la vida tuve un minuto! ¡Me voy, me voy, me fui!',
        /* wick */ 'Se le olvidó la etiquetadora. Hice una etiqueta para ti y para mí. Dice: "Ahora".',
      ],
    },
    'ea-09': {
      title: 'Caras en el lago',
      intro: [
        /* wick */ '¡El lago está lleno de fotos! ¡Ahí abajo hay alguien que se ríe igualito que tú!',
        /* nana */ 'Y ahí está el señor del ganso. Sale en todos nuestros rollos de fotos. Nadie sabe quién es.',
      ],
    },
    'ea-10': {
      title: 'Soy yo, nada más',
      match: 'Duelo del rin, rin',
      intro: [
        /* hurry */ '¡Una hora sonando ese teléfono! ¿Aló? ¿Bueno? ¿Diga? ¡Rápido! ¿Cuál es el motivo de su llamada?',
        /* nana */ 'Soy yo, nada más. ¿Motivo? Ninguno. ¿Ya te tomaste la sopa?',
        /* wick */ '¡Lo llama desde ahí enfrente! ¡La estoy viendo! ¡Nos saluda con la mano!',
      ],
      outro: [
        /* hurry */ '¡No quería NADA! ¡Solo quería oír mi voz! Yo... Me voy, me voy... me fui.',
        /* wick */ 'Dejó el teléfono mal colgado. ¡Shhh, escucha! ¡El Conde Prisas está tarareando!',
      ],
    },
    'ea-11': {
      title: '¿Llovía o no llovía?',
      intro: [/* nana */ 'Allá arriba, un búho muy viejo colecciona historias. Cuéntense una por el camino. ¿Tiene dos versiones? Mejor. Las buenas siempre tienen dos.'],
    },
    'ea-12': {
      title: 'Todos los nombres menos el suyo',
      match: 'Memorabelle',
      intro: [
        /* hurry */ '¡Tiene una historia para cada foto! ¡Para CADA UNA! Así que: ¡Bruma! Y ahora se le borró hasta su propio nombre. Eso... no era el plan. ¡Me voy, me voy, me fui!',
        /* memorabelle */ 'A ti te conozco. Y a ti. Hasta al ganso lo conozco. Pero esta página está vacía. ¿Quién vivía aquí?',
        /* wick */ '¡Se sabe hasta el nombre del ganso, y el suyo no! Vamos. ¡Un ánimo con cariño por cada página!',
      ],
      outro: [/* memorabelle */ '¿El señor del ganso? Solo quería preguntar una dirección. Pero había pastel. ¡Ah! ¡Ya me acuerdo! ¡Ya me acuerdo!'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ the mixtape
    recordito: {
      moment: 'Nació junto a la radio, con un dedo en "grabar". Nadie se movía. Nadie respiraba. Y entonces cantó el perro.',
      mischief: 'Le hace "¡shhh!" a todo lo que suena. Al refrigerador ya le tocó dos veces.',
      gift: 'Te pone la canción tal como la recuerdas: con perro y todo.',
      wish: 'Con la pelota en la boca, el perro no puede cantar.',
      askTogether: 'Si grabáramos nuestro desayuno, ¿qué se oiría?',
      trick: 'Silencio, grabando',
    },
    mixtapir: {
      // casete + tapir
      name: 'Casetapir',
      moment: 'Nació cuando al casete se le salió la cinta, como una lengua larguísima, y solo un lápiz supo qué hacer.',
      mischief: 'Se come la cinta en la mejor parte y tararea el resto con la boca llena.',
      gift: 'Tiene una canción para cada cosa que no te atreves a decir.',
      wish: '¡Se tragó un estribillo entero! Un vaso de agua, por favor.',
      askTogether: '¿Qué tres canciones me grabarías en un casete?',
      trick: 'Lápiz al rescate',
    },
    wrongalong: {
      // radiola (grandma's radio) + la, la, la. The English name begins with a very rude word in the Caribbean.
      name: 'Radiolalá',
      moment: 'Nació el día en que apareció el viejo casete, y toda la familia se lo sabía enterito... en inglés inventado.',
      mischief: 'Se equivoca con tanto orgullo que hasta el casete empieza a dudar.',
      gift: 'Te demuestra que una canción ya es de la familia cuando la cantan mal, pero en coro.',
      wish: 'Cántasela a las flores. Ellas tampoco se saben la letra.',
      askTogether: '¿Qué canción cantamos siempre mal?',
      trick: 'La, la, no sé qué',
    },

    // ------------------------------------------------------------ one voice, two ends
    tincanto: {
      moment: 'Nació de dos latas y un hilo: "¿Me oyes?". "Claro que te oigo. ¡Estoy aquí al lado!".',
      mischief: 'Dice "cambio" al final de cada frase y sigue hablando una hora más. Cambio.',
      gift: 'Con un hilito le alcanza para convertir "lejos" en "aquí al lado".',
      wish: '¿Una batería para dos latas y un hilo? ¡Qué moderno! Cambio.',
      askTogether: 'Si yo tuviera la otra lata, ¿qué me dirías primero?',
      trick: 'Cambio y fuera',
    },
    dialong: {
      // hablar + largo. "Hablar largo y tendido" is to talk for hours, and this one really is long and lying down.
      name: 'Hablargo',
      moment: 'Nació la noche en que el cable del teléfono cruzó el pasillo, pasó por debajo de la puerta y se metió en el armario a hablar bajito.',
      mischief: '"Cuelga tú". "No, cuelga tú". "No, tú". Y así, largo y tendido, tres horas.',
      gift: 'Se estira justo hasta la persona que te entiende. Aunque sea larga distancia.',
      wish: '"Duérmete tú". "No, duérmete tú". "No, t... zzz".',
      askTogether: '¿Con quién podrías hablar tres horas seguidas?',
      // the cord, long and short again. "¡Corto!" is also what people say before they hang up.
      trick: 'Largo... ¡y corto!',
    },
    answerling: {
      // contestador, a small one
      name: 'Contestín',
      moment: 'Nació del único mensaje que nadie borra: "Soy yo, nada más. No era nada. Bueno, un beso. Adiós. Adiós, adiós".',
      mischief: 'Tocas la puerta y contestan seis voces a la vez: "¡No hay nadie en casa! Oye, ¿ya está grabando?".',
      gift: 'Guarda una voz que quieres mucho y te la pone todas las veces que haga falta.',
      wish: 'La lucecita parpadea. Alguien se acordó de ti.',
      askTogether: '¿Qué voz reconocerías entre mil?',
      trick: 'Después del bip',
    },

    // ------------------------------------------------------------ player two
    pufftridge: {
      // soplo + cartucho
      name: 'Soplucho',
      moment: 'Nació cuando un videojuego no arrancaba y alguien sopló el cartucho como una armónica. Nadie sabe por qué, pero funcionó.',
      mischief: 'Sopla todo lo que no funciona: el control remoto, el ascensor, tu tarea.',
      gift: 'Respira hondo contigo. Y después lo intentan otra vez.',
      wish: 'Soplas una armónica y suena a la primera. ¡Por fin!',
      askTogether: '¿Qué haces primero cuando algo no funciona?',
      trick: 'Un buen soplido',
    },
    unpluggle: {
      // desenchufado
      name: 'Desenchufín',
      moment: 'Nació cuando la voz más bajita de la sala preguntó: "¿Y yo?". Le dieron un control. No estaba conectado. Nadie dijo nada.',
      mischief: 'Salta, grita y gana todas las partidas que no está jugando.',
      gift: 'Siempre encuentra otro control. Y este sí está conectado.',
      wish: 'Este juego no lleva cable. ¡Y ahora sí te toca!',
      askTogether: '¿Qué juego me podrías enseñar hoy?',
      trick: '¡Todos los botones!',
    },
    highscorpion: {
      // récord + escorpión
      name: 'Recorpión',
      moment: 'Nació el día en que el control sí estaba conectado, y la persona más pequeña le ganó a todo el mundo, hasta al tío que practica.',
      mischief: 'Nunca pierde. Fue culpa del control. O del sol. O de que respiraste.',
      gift: 'Te da el control bueno y se queda con el pegajoso.',
      wish: 'Está bien. Esta vez sí fue culpa del sol.',
      askTogether: '¿A qué me ganarías hoy?',
      trick: 'Nuevo récord',
    },

    // ------------------------------------------------------------ packing
    satchling: {
      // mochila, still a baby
      name: 'Mochilín',
      moment: 'Nació de la primera mochila que alguien hizo sin ayuda, para dormir en casa del abuelo: cinco peluches y cero cepillos de dientes.',
      mischief: 'Lleva desde el martes junto a la puerta. El viaje es el sábado.',
      gift: 'Huele a tu casa, duermas donde duermas.',
      wish: 'Cinco peluches junto a la puerta ya son un equipo de fútbol.',
      askTogether: '¿Qué va primero en tu mochila cuando duermes en otra casa?',
      trick: 'Peluche número seis',
    },
    packodile: {
      // empacar + cocodrilo
      name: 'Empacodrilo',
      moment: 'Nació debajo de tres personas sentadas en una maleta que no quería cerrar. Una manga de pijama todavía dice adiós.',
      mischief: 'Primero se traga los pasaportes. Después pregunta: "¿Quién tiene los pasaportes?".',
      gift: 'Vuelve con una piedrita, un boleto usado y una historia por persona.',
      wish: 'Sopla un vientito, y la manga del pijama ya no dice adiós: dice hola.',
      askTogether: '¿Qué me traerías del otro lado del mundo?',
      trick: '¡Siéntate encima!',
    },
    emigrandpa: {
      moment: 'Nació en el baúl que cruzó el mar con dos camisas, una dirección y todas las recetas de la familia.',
      mischief: 'Mezcla dos idiomas y se ríe antes de terminar el chiste.',
      gift: 'Te enseña que un corazón puede tener dos casas.',
      wish: '¿En qué idioma sueña? En los dos.',
      askTogether: '¿Qué lugares del mapa son un poquito nuestros?',
      // to jump the puddle: to cross the ocean
      trick: 'Cruzar el charco',
    },

    // ------------------------------------------------------------ the wobbly tooth
    danglodon: {
      // (diente) flojo + mastodonte
      name: 'Flojodonte',
      moment: 'Nació de un diente flojo que bailó nueve días. Lo vio todo el mundo, hasta el señor del gas.',
      mischief: 'Si alguien dice "¡ay, no puedo mirar!", se descuelga un poquito más.',
      gift: 'Se va cuando le toca y le deja el lugar a algo más grande.',
      wish: '¡Fiu! Otra vez está bailando. "¡Ay, no puedo mirar!". Pero miras.',
      askTogether: '¿Cómo se saca un diente flojo: con una manzana, con un hilo o con paciencia?',
      // hanging by a thread, and there is a "diente" inside the word
      trick: 'Pendiente de un hilo',
    },
    spaghettooth: {
      // espagueti + diente
      name: 'Espaguediente',
      moment: 'Nació en el almuerzo, cuando la ventanita nueva entre los dientes resultó medir exactamente un espagueti.',
      mischief: 'Sorbe fideos con la boca cerrada y silba en todasss las essses.',
      gift: 'Te hace reír con la boca abierta de par en par, ventanita incluida.',
      wish: 'Por la ventanita de esa sonrisa se asoma hasta el sol.',
      askTogether: '¿Cómo es tu sonrisa más loca? ¡Empiezo yo!',
      trick: 'Fideo entre dientes',
    },
    molarch: {
      moment: 'Nació la noche en que el hada y el ratón de los dientes llegaron a la misma almohada y lo decidieron con una moneda.',
      mischief: 'Revisa todas las almohadas de la casa. Algunas todavía tienen una cabeza encima.',
      gift: 'Guarda cada dientecito en una caja diminuta y sabe de qué sonrisa salió.',
      wish: 'Shhh, esta almohada está ocupada. Tiene un sueño adentro.',
      askTogether: '¿Para qué querrán tantos dientes el hada y el ratón?',
      trick: 'Enjuague real',
    },

    // ------------------------------------------------------------ letters
    inkvisible: {
      // invisible + tinta
      name: 'Invisitinta',
      moment: 'Nació de una carta invisible, escrita con jugo de limón. Al día siguiente llegó la respuesta: "Se te olvidó escribir algo".',
      mischief: 'Te enseña una hoja en blanco y pregunta si necesitas lentes.',
      gift: 'Cuando alguien le da un poco de calor, le salen todas las palabras.',
      wish: 'Jugo de limón y un poquito de miel: ya es una carta de amor.',
      askTogether: '¿Qué existe de verdad, aunque no se vea?',
      trick: 'A contraluz',
    },
    postalgia: {
      moment: 'Nació en una caja de zapatos llena de cartas. La encontró alguien que solo buscaba sus zapatos.',
      mischief: 'Lee postales viejas en voz alta y llora en la parte de "aquí hace buen tiempo".',
      gift: 'Siempre contesta. Aunque la carta tenga cuarenta años.',
      wish: '"Aquí hace buen tiempo". ¡Mira, la postal tenía razón!',
      askTogether: '¿Quién se alegraría de recibir una carta tuya?',
      trick: 'Por avión',
    },
    locketale: {
      // relicario + cuento
      name: 'Relicuento',
      moment: 'Nació de la historia de cómo se conocieron. Hay dos versiones, y las dos se cuentan al mismo tiempo.',
      mischief: 'Sus dos mitades se interrumpen: "Llovía". "No llovía". "¿Y el paraguas?". "¿Qué paraguas?".',
      gift: 'En el final siempre están de acuerdo: "Y entonces llegaste tú".',
      wish: '"¿Ves? ¡Agua! Sí llovía". "Eso fue la regadera".',
      askTogether: '¿Cómo nos conocimos tú y yo?',
      trick: '¡Así no fue!',
    },

    // ------------------------------------------------------------ pencil marks on the door frame
    tiptoad: {
      // (de) puntitas + sapo
      name: 'Puntisapo',
      moment: 'Nació en el marco de la puerta, mientras medían a alguien. Dos talones, qué casualidad, no tocaban el suelo.',
      mischief: 'Se mide con sombrero, con peinado alto y con un saltito.',
      gift: 'Se da cuenta de que creciste, aunque nadie más lo note.',
      wish: 'Al lado de un girasol, nadie te mira los talones.',
      askTogether: '¿Qué alcanzas hoy que antes te quedaba altísimo?',
      trick: '¡Talones arriba!',
    },
    overgran: {
      // alta + abuela
      name: 'Altabuela',
      moment: 'Nació el día en que la rayita nueva quedó más alta que la de la abuela, y la abuela se lo contó a toda la calle.',
      mischief: 'Les tiene miedo a las alturas. Sobre todo a la suya.',
      gift: 'Le baja las cosas del estante de arriba a quien antes te las bajaba a ti.',
      wish: 'Las montañas también tienen nieve arriba y nunca se marean.',
      askTogether: '¿Qué harías si midieras tres metros?',
      trick: '¡Hola, allá abajo!',
    },
    carrydoor: {
      // puerta + ambulante
      name: 'Puertambulante',
      moment: 'Nació el día de la mudanza. El sofá se quedó. El marco de la puerta vino en el camión, por las rayitas de lápiz.',
      mischief: 'Se para en medio del campo y exige que toques antes de pasar.',
      gift: 'Te muestra lo poquito que medías y lo mucho que ya eras tú.',
      wish: 'De todas las visitas, solo el viento se acuerda de tocar.',
      askTogether: '¿Qué pedacito de nuestra casa te llevarías?',
      trick: 'Puerta giratoria',
    },

    // ------------------------------------------------------------ the box that says "later"
    laterpillar: {
      // luego + oruga
      name: 'Luegoruga',
      moment: 'Nació en una caja que pasó por cuatro mudanzas y siempre oyó lo mismo: "Luego la abrimos".',
      mischief: 'Quiere ser mariposa. Luego.',
      gift: 'Nunca se enoja por esperar. Tiene una caja llena de tiempo.',
      wish: '"Luego". "Hay pastel". "¡Ahora!".',
      askTogether: '¿Qué dejamos siempre para luego?',
      trick: 'Mañana sin falta',
    },
    eventufly: {
      // mariposa + por fin: the caterpillar that said "later" has arrived
      name: 'Mariporfín',
      moment: 'Nació la tarde de lluvia en que por fin alguien abrió la caja. Nadie se levantó del suelo hasta la cena.',
      mischief: 'Saca cosa por cosa y dice: "¡Ay, mira esto!". Así, todo el día.',
      gift: 'En el fondo de la caja siempre te encuentra una tarde libre.',
      wish: '¡Ay, mira esto! Hasta el polvo salió a bailar al sol.',
      askTogether: '¿Qué te encantaría encontrar en una caja vieja?',
      trick: '¡Ahora sí!',
    },

    // ------------------------------------------------------------ we will need it one day
    cablamari: {
      moment: 'Nació del nudo de cuarenta cables viejos: "¡Ese guárdalo! Algún día nos va a hacer falta".',
      mischief: 'Tiene un enchufe para cada país del mundo, menos para este.',
      gift: 'Te abraza con todos sus cables. Y no "por si acaso": porque sí.',
      wish: 'No es un nudo. Es un abrazo con demasiados brazos.',
      askTogether: '¿Qué guardamos en casa para "algún día"?',
      trick: '¿Y este de qué es?',
    },
    toldyousocket: {
      // te lo dije + enchufe. The longest name we have, 14 letters: too good to shorten
      name: 'Telodijenchufe',
      moment: 'Nació el día en que llegó "algún día". Era miércoles, y hacía falta justo ese cable.',
      mischief: 'Tiene todos sus enchufes bien tapados y no dice nada. Solo te mira. Un rato muy, muy largo.',
      gift: 'Tiene la pieza que falta y te la da sin un solo "te lo dije".',
      wish: 'Decir "te lo dije", no. Tararearlo, sí.',
      askTogether: '¿Cuándo tuviste razón y nadie te creyó?',
      trick: 'Encaja, por supuesto',
    },

    // ------------------------------------------------------------ the clay present
    claybe: {
      // quizás + barro
      name: 'Quizabarro',
      moment: 'Nació de un regalo de barro. Tiene tres patas, un agujero y ningún nombre. Adentro viven las llaves.',
      mischief: 'No es un hipopótamo. No es una tetera. Y le duele que tengas que preguntar.',
      gift: 'Es lo que te haga falta hoy: un platito para las llaves, un barco o, está bien, un hipopótamo.',
      wish: 'Dos manos chiquitas y calentitas le dieron forma. No las olvida.',
      askTogether: '¿Qué hiciste con tus manos que todavía guardamos?',
      trick: '¿Así o al revés?',
    },
    vasterpiece: {
      // obra + -ísima
      name: 'Obrísima',
      moment: 'Nació veinte años después, cuando el artista volvió de visita, ya con barba, y la cosa de barro seguía en el mejor estante.',
      mischief: 'Se rodea de un cordón de terciopelo y susurra: "Por favor, no tocar".',
      gift: 'Se hace a un ladito, para que quepa lo próximo que hagas.',
      wish: 'Solo el viento le quita el polvo. El viento no toca.',
      askTogether: '¿Qué pondrías en el museo de nuestra familia?',
      trick: 'No está en venta',
    },

    // ------------------------------------------------------------ batteries not included
    zappyjama: {
      // eléctrico + pijama
      name: 'Electrijama',
      moment: 'Nació en un cumpleaños, mucho antes del desayuno, cuando el robot pedía cuatro baterías y en casa había una. Quizás.',
      mischief: 'Pasa la tarde sin batería. A la hora de dormir está al cien por ciento.',
      gift: 'Te encuentra un último saltito, justo cuando creías que ya no te quedaban.',
      wish: 'Debajo de la manta, un robot se recarga el doble de rápido.',
      askTogether: '¿Qué te recarga cuando se te gasta la batería?',
      // "back to bed!" and "once round the bed", in the same four words
      trick: '¡Vuelta a la cama!',
    },
    borrowatt: {
      // prestar + vatio
      name: 'Prestavatio',
      moment: 'Nació cuando el reloj, la linterna y el timbre prestaron una batería cada uno, y fueron las diez y diez toda la semana.',
      mischief: 'Todavía le debe la batería al timbre. Las visitas tienen que hacer "¡ding dong!" con la boca.',
      gift: 'Te presta su última chispita y nunca te la pide de vuelta.',
      wish: 'Si toda la semana son las diez y diez, toda la semana hay merienda.',
      askTogether: '¿Qué le podrías prestar hoy a alguien?',
      trick: 'Las diez y diez',
    },

    // ------------------------------------------------------------ the jumper
    outgrowl: {
      // encogió (shrank, as it will never admit) + gruñón
      name: 'Encogruñón',
      moment: 'Nació dentro del suéter favorito, que ayer quedaba perfecto y hoy no pasa de las orejas.',
      mischief: 'Gruñe que no encogió. Ni un punto. Quien creció fuiste TÚ.',
      gift: 'Te abraza tan fuerte que hacen falta dos personas para sacarte.',
      wish: '¡Agua fría, por favor! Y que nadie diga que encogió.',
      askTogether: '¿Qué te queda pequeño, aunque te siga encantando?',
      trick: '¿Y mi cabeza?',
    },
    heirloomy: {
      // herencia (inheritance), and it sounds like the name of a great-uncle
      name: 'Herencio',
      moment: 'Nació cuando el suéter le llegó a la prima número cinco, con cinco nombres en el cuello y cuatro pañuelos viejos en la manga.',
      mischief: 'Comenta, como quien no quiere la cosa, que el primo número dos nunca se manchaba.',
      gift: 'Todavía guarda un poquito de calor de cada persona que lo usó antes que tú.',
      wish: 'En el bolsillo hay una piedrita. ¡Saludos de la prima número tres!',
      askTogether: '¿Qué tienes que antes fue de otra persona?',
      // un as en la manga (an ace up the sleeve) + ¡achís!
      trick: 'Un achís en la manga',
    },

    // ------------------------------------------------------------ the empty living room
    hellolo: {
      // "hola", and what the wall answers
      name: 'Holaola',
      moment: 'Nació en una casa nueva sin muebles, cuando alguien gritó "¡hola!" y la sala contestó.',
      mischief: 'Repite tu última palabra. Labra. Abra.',
      gift: 'Te contesta cuando todavía no hay nadie en casa. Casa. Asa.',
      wish: 'Pon una manta en el suelo, y el eco se sienta. Sienta. Enta.',
      askTogether: '¿Dónde podríamos encontrar un eco por aquí cerca?',
      trick: '¡Eco, eco, co!',
    },
    housewarble: {
      // canta + casa
      name: 'Cantacasa',
      moment: 'Nació la noche en que la casa nueva se llenó de tanta gente que el eco no pudo decir ni pío.',
      mischief: 'Invita a cenar a todo el vecindario y te avisa cuando ya suena el timbre.',
      gift: 'Llena un cuarto vacío hasta que suena a tu casa.',
      wish: '¿Tanta gente y solo tres sillas? ¡Al juego de las sillas!',
      askTogether: '¿Qué le falta a un cuarto nuevo para ser tuyo?',
      // echar la casa por la ventana: to throw the house out of the window, to give a party without counting
      trick: 'La casa por la ventana',
    },

    // ------------------------------------------------------------ singles: already exactly right
    modemoiselle: {
      // módem + damisela
      name: 'Modemisela',
      moment: 'Nació de la canción que cantaba la computadora para entrar a internet: pshhh, krrr, bidubidú. ¡Y que nadie levante el teléfono!',
      mischief: 'Te enseña la foto de un gato, rayita por rayita. Por ahora, dos orejas.',
      gift: 'Vuelve bonita la espera: primero las orejas, después los ojos y, al final, el gato entero.',
      wish: 'Una chispita más, ¡y el gato ya tiene bigotes!',
      askTogether: '¿Qué foto le mostrarías al mundo entero?',
      trick: 'Krrr, bidubidú',
    },
    anecdodo: {
      moment: 'Nació en la sobremesa, cuando volvió la historia de siempre y toda la mesa gritó el final: "¡Y ni siquiera era nuestro perro!".',
      mischief: 'Pregunta "¿esta ya se la conté?", le dicen que sí y la cuenta otra vez.',
      gift: 'La vuelve a contar, y ahora tú también sales.',
      wish: 'En los sueños nadie dice: "¡Esa ya la contaste!".',
      askTogether: '¿Qué historia de la familia quieres volver a oír?',
      trick: 'Ni era nuestro perro',
    },
    onoffrey: {
      moment: 'Nació del único arreglo que sabe hacer toda la familia: apagar, contar hasta diez y volver a encender.',
      mischief: 'Se apaga en mitad de una fra...',
      gift: 'También sirve para el mal humor: apagar, contar hasta diez y volver a empezar.',
      wish: 'Ya contó hasta diez, ¡y todavía nadie se escondió!',
      askTogether: 'Si pudieras apagar una sola cosa durante una hora, ¿cuál sería?',
      trick: 'Clic... ¡y clic!',
    },
    capsoon: {
      // cápsula + "¿ya?"
      name: 'Capsuyá',
      moment: 'Nació de una cápsula del tiempo: "¡No abrir en cien años!". La abrieron el viernes, por culpa del sándwich de atún.',
      mischief: 'Entierra las tijeras buenas para las generaciones futuras.',
      gift: 'Guarda una cosita de hoy hasta que se vuelve un tesoro.',
      wish: 'Con hielo, un sándwich de atún dura cien años. O hasta el viernes.',
      askTogether: '¿Qué guardarías de hoy para dentro de cien años?',
      trick: '¿Ya se puede abrir?',
    },
    waithare: {
      // liebre + espera
      name: 'Liebrespera',
      moment: 'Nació cuando alguien dijo: "Tú escóndete, que yo te busco". Eso fue en 1994. Va ganando.',
      mischief: 'Cuando pasas junto a su escondite, susurra: "Frío... frío... congelado...".',
      gift: 'Tiene todo el tiempo del mundo, y detrás de la cortina cabe alguien más.',
      wish: 'Frío... frío... ¡nieve! Sigue ganando.',
      askTogether: '¿Quién se esconde mejor en casa? ¿Y a quién siempre le gana la risa?',
      // what the winner of hide-and-seek shouts
      trick: '¡Un, dos, tres por mí!',
    },

    // ------------------------------------------------------------ guardian and legend
    memorabelle: {
      moment: 'Nació en el sofá, sobre un viejo álbum de fotos: "¿Y yo dónde estoy?". "Todavía no llegabas. Te estábamos esperando".',
      mischief: 'Saluda a todo el mundo por su nombre, se mira al espejo y pregunta: "¿Y usted es...?".',
      gift: 'Conoce a toda la gente de las fotos viejas, hasta al señor del ganso.',
      wish: '¡Flash! Ahora tú también sales en la foto. Junto al ganso.',
      askTogether: '¿Quién eligió tu nombre, y por qué ese?',
      trick: 'Desde la primera página',
    },
    rewindle: {
      // rebobinar + linda
      name: 'Rebobinda',
      moment: 'Nació de doce segundos de video movido: los tres primeros pasos de alguien, y toda la familia gritando detrás de la cámara.',
      mischief: 'Pone el día hacia atrás, y la sopa vuelve volando a la olla.',
      gift: 'Rebobina tu día hasta la parte buena y la pone de nuevo.',
      wish: 'Tres primeros pasos y ¡a los brazos! Otra vez. ¡Otra vez!',
      askTogether: '¿Qué parte de hoy te gustaría ver otra vez?',
      trick: 'La parte buena',
    },
  },
};
