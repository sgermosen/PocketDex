/**
 * Globe 7 in Spanish. The rules of the voice are in cozy-hollow.ts.
 *
 * - Many readers have never seen snow and celebrate December in the heat. The snow stays, but every moment is about people: the shared
 *   gloves, the visit that never leaves, the aunt at the door. A "snow day" is said as what it means: "hoy no hay clases".
 * - "Calle" is a street and "callar" is to hush: when it snows, even the street goes quiet. Hence Calle Callada. The name does not
 *   say snow, but it never stands alone: the line below it begins with "Nevó".
 * - A mitten is a "guante", because the keepsake is the "Guante solitario". The aunt brings "paquetes".
 * - The Count's "In a moment" is "en un ratito", from him a small miracle. Not "ahorita": it means now, later or never, depending on
 *   the country.
 */
import type { GlobeText } from '../translate.ts';

export const globe: GlobeText = {
  name: 'Calle Callada',
  tagline: 'Nevó toda la noche. ¡Hoy no hay clases!',
  description: 'Los ruidos andan en pantuflas, los buzones llevan gorro y, detrás de las ventanas doradas, alguien está haciendo chocolate.',
  wellName: 'Pozo de la Sopa',
  intro: [
    /* nana */ 'Shhh. ¿Oyes eso? Nada de nada. Cuando nieva, hasta la calle se calla.',
    /* wick */ '¿Y la nieve? ¡Barrieron la calle entera! Y el muñeco de nieve... ¡está dobladito!',
    /* hurry */ '¡Todo barrido a las cinco de la mañana! La nieve se derrite, y después da tristeza. Sin nieve, sin lágrimas. Muy eficiente. ¡Siguiente!',
    /* nana */ 'Ay, mi niño. Esto es un globo de NIEVE. Agárrense bien los gorros, que lo voy a agitar.',
  ],
  outro: [
    /* avalaunt */ '¡Ya me acuerdo! ¡Soy la tía de TODO EL MUNDO! ¡Vengan acá! Tú también, el del abrigo gris y las manos frías.',
    /* hurry */ '¿Un abrazo? ¡No hay tiempo! Ya son las... Congelados. Los seis relojes. Entonces... ¿todavía no es tarde?',
    /* wick */ '¡Se le olvidó decir "me voy, me voy, me fui"! Y mira sus huellas: aquí se quedó quieto. Un rato largo, largo.',
    /* nana */ 'Tenía siete años, nevaba, y se le perdió un amigo que solo sabía decir "tock". Vamos. Sus huellas llevan a la biblioteca.',
  ],
  stages: {
    'sl-01': {
      title: 'Shhh, está nevando',
      intro: [/* wick */ 'La nieve se come todos los ruidos. ¡Hasta oigo mi propia llama! Hace fff. Y yo que creía que rugía...'],
    },
    'sl-02': {
      // montón = heap, un montón de = lots of
      title: 'Un montón de holas',
      intro: [/* nana */ 'Aquí se esconden en la nieve hasta que te acercas. Dile hola a cada montón. A veces contesta. A veces es solo un montón.'],
    },
    'sl-03': {
      title: 'El Pozo de la Sopa',
      intro: [
        /* wick */ '¡Un pozo que huele a sopa! ¿Quién cocinó?',
        /* nana */ 'Toda la calle. Quien pasa por aquí echa una zanahoria. El fondo no lo ha visto nadie.',
      ],
    },
    'sl-04': {
      title: 'Nieve en la carpeta',
      match: 'Duelo en la carpeta',
      intro: [
        /* hurry */ '¡Nieve suelta por todas partes! ¡Prisitas, archívenla! ¡En la C, de charco!',
        /* rushling */ '¡Siguiente! ¡Siguiente! Sigui... Señor, la carpeta está goteando.',
      ],
      outro: [
        /* hurry */ '¿Quién puso un muñeco de nieve en mi agenda? ¿Un lunes? ¡Me voy, me voy, me fui!',
        /* wick */ '¡Se le olvidó la pala! Es chiquitita y tiene un patito.',
        /* nana */ 'Era suya, de cuando tenía cinco años. Mira tú. La guardó todo este tiempo.',
      ],
    },
    'sl-05': {
      title: 'Calentito por dentro',
      intro: [
        /* wick */ '¿A una llama se le pueden enfriar los pies? Pregunto por un amigo. El amigo soy yo.',
        /* nana */ 'Guarda bien ese guante solitario, mi cielo. Hay quien necesita justo uno para su Gran Brillo.',
      ],
    },
    'sl-06': {
      title: 'Cuesta arriba',
      intro: [/* nana */ 'De ida, todo el mundo quiere llevar el trineo. De vuelta, todo el mundo quiere que lo lleve el trineo.'],
      outro: [/* wick */ '¡Un traje de nieve! Ponérselo toma diez minutos. ¿Ya fuiste al baño? Pregunto nada más.'],
    },
    'sl-07': {
      title: 'Detrás de las ventanas doradas',
      intro: [/* wick */ 'Cada ventana dorada es la cocina de alguien. En esa hay panqueques. Yo no estoy mirando, ¿eh? Yo solo alumbro.'],
    },
    'sl-08': {
      title: 'El invierno de veinte minutos',
      match: 'Duelo de invierno',
      intro: [
        /* hurry */ '¡Desde hoy, el invierno dura veinte minutos! ¡Diez de nieve, nueve de frío y uno de diversión! ¡Ya, ya, ya!',
        /* wick */ '¿Un minuto? ¡Más tardo yo en encontrar la punta de mi bufanda!',
      ],
      outro: [
        /* rushling */ 'Señor, ya se nos gastó la diversión. ¿Nos da otro minutito? ¿Porfa?',
        /* hurry */ '¡Dos relojes congelados! ¡Solo quedan cuatro! ¡Por suerte todavía sé lo tarde que es! ¡Me voy, me voy, me fui!',
      ],
    },
    'sl-09': {
      title: 'Hasta la rodilla, hasta las orejas',
      intro: [/* nana */ 'Un momentito crece cada vez que alguien lo cuenta. Si no me crees, pregúntale a un abuelo por la nieve de sus tiempos.'],
    },
    'sl-10': {
      title: 'Solo para bajar',
      match: 'Duelo en la cima',
      intro: [
        /* hurry */ '¡Esta colina ahora es de un solo sentido! ¡Solo para bajar! ¡Subir a pie toma demasiado tiempo!',
        /* wick */ '¡Pero si la subida es para contarnos cosas!',
      ],
      outro: [
        /* hurry */ '¡Cuatro relojes congelados! ¡Ya no sé ni lo tarde que es! ¿Saben lo que se siente?',
        /* wick */ '¿Tranquilo? ¿Lindo? ¿Como un día sin clases?',
        /* hurry */ 'Me voy, me voy... En un ratito.',
      ],
    },
    'sl-11': {
      title: 'Un paquete por persona',
      intro: [/* nana */ 'Siempre trae doce paquetes y siempre dice: "Yo puedo sola". No le preguntes. Agarra uno y camina.'],
    },
    'sl-12': {
      title: 'La tía en la puerta',
      match: 'Avalantía',
      intro: [
        /* hurry */ '¡Tres abrazos por persona! ¡Y uno para el perro! ¡Una hora para cruzar una puerta! Tuve que usar Bruma. Mucha Bruma.',
        /* avalaunt */ 'Traigo tantos regalos... y no sé para quién son. Mejor no toco el timbre.',
        /* wick */ 'No se atreve a tocar. ¡ELLA! ¡Vamos a animar más fuerte que mil timbres!',
      ],
      outro: [/* avalaunt */ 'Ay, mis amores, qué manos tan heladas. Vengan. Más cerquita. Creo que yo conozco esa nariz...'],
    },
  },
  creatures: {
    // ------------------------------------------------------------ school is cancelled
    spoonpillo: {
      // almohada + cuchara
      name: 'Almocuchara',
      moment: 'Nació la noche en que alguien durmió con el pijama al revés y una cuchara bajo la almohada. Dicen que así nieva.',
      mischief: 'Se levanta cada diez minutos, mira por la ventana e informa: "Sigue verde".',
      gift: 'Pide el deseo contigo, tan fuerte que las nubes dan media vuelta.',
      wish: '"Sigue verde. Sigue verde. Sigue ver... ¡BLANCO!".',
      askTogether: '¿Qué esperas con tantas ganas que no te deja dormir?',
      // the rain song that everybody knows: "¡Que llueva, que llueva!"
      trick: '¡Que nieve, que nieve!',
    },
    yaybell: {
      // campana + ¡yupi!
      name: 'Campayupi',
      moment: 'Nació en el desayuno, de un "¡hoy no hay clases!". La calle entera gritó: "¡Yupi!". Y alguien, con la corbata a medio poner, dijo: "Uy".',
      mischief: 'Toca para salir al recreo. Después del recreo, toca para salir al recreo.',
      gift: 'Te entrega un día entero, nuevecito, y dice: "Toma. Este es tuyo".',
      wish: '¡Talán! Se acabó el recreo. ¡Talán! Empieza el recreo.',
      askTogether: '¿Qué es lo mejor que podrías oír en el desayuno?',
      trick: 'Recreo larguísimo',
    },
    snowmnibus: {
      // nieve + autobús
      name: 'Nievebús',
      moment: 'Nació el día en que ni el autobús escolar quiso salir de la cama. Tenía el edredón blanco hasta las ventanas.',
      mischief: 'Ronca con los limpiaparabrisas. Ñiiic, plof. Ñiiic, plof.',
      gift: 'Se va por el camino largo, el de las mejores colinas. Y no arranca hasta que aparece la última bota.',
      wish: 'Ñiiic, plof. ¡Por fin algo de agua para los limpiaparabrisas!',
      askTogether: '¿Qué asiento quieres siempre en el autobús, y por qué?',
      trick: 'Sacudida de edredón',
    },

    // ------------------------------------------------------------ one mitten
    mittsing: {
      // guante + solo
      name: 'Guantesolo',
      moment: 'Nació en la punta de un poste, donde alguien de buen corazón puso un guante perdido para que lo encontraran.',
      mischief: 'Le pregunta a cada mano que pasa: "Perdone, ¿no será usted el otro?".',
      gift: 'Calienta una mano de maravilla. A la otra se lo cuenta con lujo de detalles.',
      wish: 'En alguna parte, el otro guante también sueña con este.',
      askTogether: '¿Por dónde crees que anda ahora el otro guante?',
      trick: 'Saludo desde el poste',
    },
    mittamigo: {
      // the name works by itself: mitad + amigo
      moment: 'Nació cuando dos personas se repartieron un par de guantes, mitad y mitad. Las dos manos libres se dieron la mano.',
      mischief: 'Tiene dos pulgares y levanta los dos para todo, hasta para irse a dormir.',
      gift: 'Calienta dos manos a la vez: una grande y una pequeña.',
      wish: 'Sus dos pulgares juegan a la lucha. ¡Y ganan los dos!',
      askTogether: '¿A quién te gusta darle la mano cuando hace frío?',
      trick: 'Dos pulgares arriba',
    },
    lostopus: {
      // pulpo + perdido
      name: 'Pulperdido',
      moment: 'Nació en la canasta de cosas perdidas de la escuela, debajo de veinte guantes izquierdos, un zapato y medio sándwich.',
      mischief: 'Se prueba todo a la vez. Y a ti te toca sostener el zapato.',
      gift: 'Encuentra lo que perdiste y, de paso, algo que ni sabías que te faltaba.',
      wish: '¡Una piedrita en el zapato! Por eso alguien se lo quitó.',
      askTogether: '¿Cómo vuelve alguien a casa con un solo zapato? ¡Cuéntame la historia!',
      trick: 'Ocho guantes al aire',
    },

    // ------------------------------------------------------------ the kitchen tray
    traytor: {
      // bandeja + trineo
      name: 'Bandineo',
      moment: 'Nació de la bandeja de las visitas, que un día se fue cuesta abajo y volvió con una abolladura y una sonrisa enorme.',
      mischief: 'Se escapa de la cocina apenas huele la nieve. Con las tazas todavía encima.',
      gift: 'Por la mañana lleva el desayuno. Por la tarde te lleva a ti.',
      wish: 'Huele a nieve. ¡Todo el mundo a agarrar su taza!',
      askTogether: '¿Qué otra cosa de la cocina podría ser un trineo?',
      trick: 'Trompo cuesta abajo',
    },
    sledward: {
      // trineo + Teodoro
      name: 'Trineodoro',
      moment: 'Nació en la bajada más rápida del día. Primero llegó el trineo, luego quien iba encima y, al ratito, su gorro.',
      mischief: 'Te espera abajo y pregunta, muy elegante: "¿Y usted dónde andaba?".',
      gift: 'Conoce a todos los baches por su nombre y te los presenta en la bajada.',
      wish: 'Y ahí viene su gorro. ¡Qué amable es el viento!',
      askTogether: '¿Qué es lo más rápido a lo que te has subido?',
      trick: 'Salida sin pasajeros',
    },
    tobogganza: {
      // tobogán, with room for the whole street
      name: 'Toboganza',
      moment: 'Nació a la hora del almuerzo, cuando la dentista, el cartero y un señor de corbata bajaron la colina en un solo trineo.',
      mischief: 'Siempre termina en el mismo arbusto. El arbusto ya ni se sorprende.',
      gift: 'Le pone la misma cara a todo el trineo: ojos cerrados y boca abierta.',
      wish: 'En la bajada, todo el trineo canta la misma canción: ¡aaaaah!',
      askTogether: '¿A quién sentarías adelante en nuestro trineo, y por qué?',
      trick: 'Hola otra vez, arbusto',
    },

    // ------------------------------------------------------------ waiting for the kettle
    notyettle: {
      // ya casi + tetera
      name: 'Yacasitera',
      moment: 'Nació mientras un papá, otro papá, un bebé y un gato miraban fijamente una tetera. Y la tetera, muda.',
      mischief: 'Dice "¡ya casi!" y se vuelve a callar. Lleva así desde el desayuno.',
      gift: 'Silba cuando llega su momento, ni un segundo antes. Y espera contigo hasta que llegue el tuyo.',
      wish: 'Las flores tampoco se abren más rápido si las miras fijamente.',
      askTogether: '¿De qué hablamos mientras hierve el agua?',
      trick: 'Ya casi, ya casi... ¡ya!',
    },
    spoutfit: {
      // gorro + tetera
      name: 'Gorretera',
      moment: 'Nació la mañana en que alguien salió a la calle con el gorro de la tetera, y la tetera se quedó con el gorro de alguien.',
      mischief: 'Le pregunta a cada visita si le queda bien el gorro. Solo hay una respuesta correcta.',
      gift: 'Sirve con tanta elegancia que un vaso de agua parece una fiesta.',
      wish: 'Tú con su gorro, y la tetera con el tuyo. ¿Y quién sirve?',
      askTogether: '¿Qué te quedaría mejor en la cabeza: una corona, una olla o un calcetín?',
      trick: 'Servicio de gala',
    },
    samovarm: {
      // samovar + vecino
      name: 'Samovecino',
      moment: 'Nació cuando el té para dos se volvió té para todo el edificio, y para el señor que vino a leer el medidor de la luz.',
      mischief: 'Siempre ofrece otra tacita. El señor del medidor ya vive aquí.',
      gift: 'Tiene una taza para cada persona y una historia para cada taza.',
      wish: 'Ahora también hay pastel. El señor del medidor no se va nunca.',
      askTogether: '¿A quién saludamos mucho y conocemos poquito?',
      trick: '¿Otra tacita?',
    },

    // ------------------------------------------------------------ the long goodbye
    coatinue: {
      // abrigo + "bueno, me voy"
      name: 'Abrigomevoy',
      moment: 'Nació en un sofá, cuando alguien se dio una palmada en las rodillas, dijo "bueno, ya nos vamos" y nadie se levantó.',
      mischief: 'Se abrocha, cuenta otra historia y se desabrocha.',
      gift: 'Siempre está a punto de irse. Y siempre feliz de quedarse.',
      wish: '"Bueno, ya nos vamos". Después de esta canción. Y de la otra.',
      askTogether: '¿Cuánto tarda nuestra familia en despedirse?',
      trick: 'Un ratito más',
    },
    goosebye: {
      // ganso, gansada (something silly) + adiós
      name: 'Gansadiós',
      moment: 'Nació en una puerta, donde siete personas con el abrigo puesto llevaban cuarenta minutos diciendo: "Ahora sí, adiós".',
      mischief: 'Te cuenta una última gansada. Lleva contándola desde las cuatro y media.',
      gift: 'Te guarda en cajitas lo que sobró de la cena. Siempre es más de lo que hubo.',
      wish: '¡Abran la puerta, que siete abrigos necesitan aire!',
      askTogether: '¿Qué decimos en nuestra familia cuando alguien se va?',
      trick: 'Vals de la puerta',
    },
    byelong: {
      // the very, very longest adiós
      name: 'Adiosísimo',
      moment: 'Nació en una ventana, de una mano que dijo adiós hasta que el auto ya no se veía. Y un ratito más.',
      mischief: 'Le dice adiós a cada auto que pasa, por si acaso.',
      gift: 'Te acompaña hasta la esquina, aunque sea con la mirada.',
      wish: 'Con la luz encendida, su adiós se ve hasta la esquina.',
      askTogether: '¿Quién te dice adiós con la mano cuando te vas?',
      trick: 'Adiós con bocina',
    },

    // ------------------------------------------------------------ the snowman
    snowkay: {
      // nieve + okey. It says so itself
      name: 'Nievokey',
      moment: 'Nació el día en que nueve pares de manos hicieron un muñeco con tres puñados de nieve. Salió casi todo de césped. ¡Pero salió!',
      mischief: 'Se desarma, dice "¡todo nievokey!" y se vuelve a armar. Más o menos.',
      gift: 'Con tres puñados de nieve te arma un invierno entero.',
      wish: 'Si eres casi todo césped, los mejores botones son margaritas.',
      askTogether: 'Si no hay zanahoria, ¿qué nariz le ponemos al muñeco de nieve?',
      trick: 'Estornudo verde',
    },
    snowrious: {
      // muñeco (de nieve) + serio
      name: 'Muñeserio',
      moment: 'Nació cuando la familia entera votó por la zanahoria, pero cada quien por su sombrero. El muñeco se puso los cuatro.',
      mischief: 'No se ríe. Ni cuando una paloma se le instala en el sombrero.',
      gift: 'Te toma muy en serio, hasta cuando le hablas de un caballo invisible.',
      wish: 'No, no está bailando. Son solo los cuatro sombreros.',
      askTogether: '¿Cuánto aguantas sin reírte si te hago muecas?',
      trick: 'Sonrisa secreta',
    },
    stubberg: {
      // terco + iceberg
      name: 'Tercoberg',
      moment: 'Nació detrás del supermercado, del último montón de nieve gris. Cuando llegó el carrito de los helados, ahí seguía.',
      mischief: 'Se niega a derretirse. Tiene planes para el verano.',
      gift: 'Sigue ahí cuando ya no queda nadie. Apóyate todo lo que quieras. Con guantes.',
      wish: 'Gotita a gotita se va a la playa. No se derrite: se va.',
      askTogether: '¿A qué cosa le dices siempre "no, no y no"?',
      trick: 'No me derrito',
    },

    // ------------------------------------------------------------ "in my day the snow came up to here"
    smallegend: {
      // a small leyenda. It grows up into Leyendota.
      name: 'Leyendita',
      moment: 'Nació en la cena, cuando el abuelo dijo: "En mis tiempos, la nieve llegaba hasta AQUÍ". Y se señaló la rodilla.',
      mischief: 'Todo lo agranda. Dos granos de arroz en el plato son "una montaña".',
      gift: 'De un día chiquitito saca un cuento grandote.',
      wish: '¿Una piedrita en el camino? "¡Y entonces cruzamos una montaña!".',
      askTogether: '¿Qué cosa tuya es verdad, pero parece inventada?',
      trick: 'Hasta la rodilla',
    },
    yarnstick: {
      // cuento + centímetro
      name: 'Cuentímetro',
      moment: 'Nació un segundo después, cuando el hermano del abuelo dijo: "¿Rodilla? ¡Orejas!", y se subió a una silla para demostrarlo.',
      mischief: 'Si alguien dice "¿en serio?", le teje otro metro al cuento.',
      gift: 'Lo cuenta tan bien que sientes la nieve en los calcetines.',
      wish: 'Lo contó tan bien que ahora hacen falta calcetines secos.',
      askTogether: '¿Cuál es el clima más loco que te ha tocado?',
      trick: 'Hasta las orejas',
    },
    tallegend: {
      // a leyenda as big as the chimney
      name: 'Leyendota',
      moment: 'Nació cuando la hermana mayor de los dos dejó la sopa en la mesa y dijo: "Chimenea. Y los saqué yo, con este cucharón".',
      mischief: 'Se duerme en la mejor parte, se despierta y dice: "Y es la pura verdad".',
      gift: 'Al final te dice qué parte era verdad: que se rieron todo el invierno.',
      wish: '"¿Esto es nieve? En mis tiempos, esto caía en la sopa".',
      askTogether: '¿Me cuentas tu día, pero diez veces más grande?',
      trick: 'Hasta la chimenea',
    },

    // ------------------------------------------------------------ drawing on a cold window
    windoodle: {
      // garabato + vaho
      name: 'Garavaho',
      moment: 'Nació en una ventana fría, de un soplo tibio, un dedo y un gato al que le sobró una pata.',
      mischief: 'Desaparece justo cuando dices "¡mira, mira!". Vuelve cuando ya no mira nadie.',
      gift: 'Reaparece cada vez que hierve la sopa, y siempre con sus cinco patas.',
      wish: 'A un gato con cinco patas nadie le mete un gol.',
      askTogether: '¿Qué me dibujarías con el dedo en una ventana empañada?',
      // "buscarle la quinta pata al gato": to look for trouble where there is none
      trick: 'La quinta pata del gato',
    },
    panepal: {
      // bigote + ventana
      name: 'Bigotana',
      moment: 'Nació al día siguiente, cuando otro dedo, desde afuera, le dibujó un sombrero al gato.',
      mischief: 'Dibuja un bigote en el vidrio y espera a que pase la cara perfecta.',
      gift: 'Hace amigos de ventana a ventana, hasta con el autobús que va para el otro lado.',
      wish: 'Un bigote de chocolate te queda perfecto hasta sin ventana.',
      askTogether: '¿Por qué ventana del mundo te gustaría asomarte ahora mismo?',
      trick: 'Un bigote para ti',
    },

    // ------------------------------------------------------------ ice-cold feet
    toesicle: {
      // helados + dedos
      name: 'Heladedos',
      moment: 'Nació a medianoche, debajo de la misma manta, cuando dos pies de hielo fueron a visitar a unas piernas calentitas.',
      mischief: 'Te sube por la espalda en puntitas y pregunta: "¿Ya te dormiste?". Ya no.',
      gift: 'Se descongela en un minuto, apenas encuentra a su persona.',
      wish: 'Mira, un cuadrito de sol en el suelo. ¡Caben los diez dedos!',
      askTogether: '¿Quién tiene los pies más fríos de la familia? ¿Hacemos la prueba?',
      trick: 'Baile en puntitas',
    },
    slosheep: {
      // oveja + agua
      name: 'Ovejagua',
      moment: 'Nació la noche siguiente, cuando las piernas calentitas llegaron con refuerzos: una bolsa de agua caliente.',
      mischief: 'Cuenta ovejas. Solo hay una. Vuelve a empezar.',
      gift: 'Hace gluglú bajito, para que siempre encuentres el lado calentito de la cama.',
      wish: 'Una oveja... una oveja... una ove... zzz.',
      askTogether: '¿Qué podríamos contar en vez de ovejas?',
      trick: 'Gluglú, beee',
    },

    // ------------------------------------------------------------ dressed for the snow
    zipsqueak: {
      // cremallera + llorar
      name: 'Cremallorín',
      moment: 'Nació cuando por fin el traje de nieve quedó cerrado hasta la barbilla y una vocecita dijo desde adentro: "Me pica la nariz".',
      mischief: 'No se alcanza la nariz. ¿Se la rascas? Más arriba. No, a la izquierda.',
      gift: 'Se abre en dos segundos cuando de verdad urge.',
      wish: '¡Ay, qué vientito! Más arriba. Ahora a la izquierda. Ahhh.',
      askTogether: '¿Dónde te pica siempre que tienes las manos ocupadas?',
      trick: 'Zip, zip, zip',
    },
    woolcano: {
      // volcán + lana
      name: 'Volcalana',
      moment: 'Nació la mañana más fría del año, cuando el suéter grueso no apareció y alguien se puso los siete delgados.',
      mischief: 'Echa humo, le pica en siete lugares y dice: "Estoy bien".',
      gift: 'Siempre le sobra un suéter. Y siempre es de tu talla.',
      wish: '"Estoy bien". Siete suéteres, siete vasos de agua.',
      askTogether: '¿Cuántas camisetas puedes ponerte a la vez? ¿Contamos?',
      trick: 'Siete capas',
    },

    // ------------------------------------------------------------ the tissue in the washing machine
    tissnow: {
      // pañuelo + nieve
      name: 'Pañunieve',
      moment: 'Nació en la lavadora, cuando un pañuelo de papel olvidado hizo nevar sobre todos los pantalones negros.',
      mischief: 'Se rompe en cuatrocientos pedacitos y se sienta en todo lo que sea oscuro.',
      gift: 'Ahí está cuando tu nariz lo necesita, aunque la vida le haya dado muchas vueltas.',
      wish: 'Con cuatrocientos pedacitos se arma un gran rompecabezas.',
      askTogether: '¿Qué cosa terminó en nuestra lavadora sin querer?',
      trick: 'Nevada de bolsillo',
    },
    frousers: {
      // pantalón + frío
      name: 'Pantafrío',
      moment: 'Nació cuando uno de esos pantalones volvió del tendedero, tieso de frío, y se quedó de pie en la cocina, como una visita.',
      mischief: 'No se atreve a sentarse. Dice: "Qué frío, ¿no?". Una hora después dice: "Sí, qué frío".',
      gift: 'Camina delante de ti por la nieve honda y te deja huellas justo de tu tamaño.',
      wish: '¡Flores en el bolsillo! Visita de verdad. Siéntese, por favor.',
      askTogether: '¿Puedes dar diez pasos sin doblar las rodillas?',
      // doblar = to bend, to fold and to turn a corner
      trick: 'Prohibido doblar',
    },

    // ------------------------------------------------------------ boots off
    bootquet: {
      // bota + queso
      name: 'Botaqueso',
      moment: 'Nació dentro de una bota, después de un día entero en la nieve, cuando alguien preguntó: "¿Quién abrió el queso?".',
      mischief: 'Se pone una flor y confía en que nadie haga preguntas.',
      gift: 'Huele a día que valió la pena.',
      wish: 'La ventana está abierta por la vista. No por el queso.',
      askTogether: '¿Qué te gustaría encontrar mañana en tu zapato?',
      trick: 'Nube de queso',
    },
    radiabuela: {
      moment: 'Nació en casa de la abuela, en pleno invierno: toda la familia en camiseta, y ella preguntando: "¿No tienen frío?".',
      mischief: 'Siente un airecito y dice: "Tengo frío. Ponte un suéter".',
      gift: 'Te seca los guantes, te guarda un plato de comida y ya te cortó la fruta.',
      wish: '¡Salió el sol! "Qué bueno. Pero llévate un suéter".',
      askTogether: '¿Qué hace alguien por ti que se siente como un abrazo?',
      trick: 'Calor de abuela',
    },

    // ------------------------------------------------------------ the first snowball
    splatrick: {
      // nieve + inocente
      name: 'Nievinocente',
      moment: 'Nació cuando la primera bola de nieve del invierno llegó por la espalda, y todo el mundo miró a la abuela.',
      mischief: 'Mira al cielo, silba, tiene lista otra bola y señala a la abuela.',
      gift: 'Saca a la casa entera a la calle en un minuto, pantuflas incluidas.',
      wish: '¿Quién fue? El sol derritió todas las pistas.',
      askTogether: '¿Quién de la familia pone cara de "yo no fui" y siempre fue?',
      trick: '¿Quién fue?',
    },
    snowvenir: {
      // nieve + souvenir
      name: 'Nievenir',
      moment: 'Nació medio año después, cuando esa misma bola de nieve apareció en el congelador, detrás de las verduras.',
      mischief: 'Susurra desde la bandeja de los hielos: "¿Ya es invierno?".',
      gift: 'Guarda un puñado de invierno para quien nunca ha visto la nieve.',
      wish: 'Cántale algo de invierno. Las verduras hacen el coro.',
      askTogether: 'Si pudieras guardar un día en el congelador, ¿cuál sería?',
      trick: 'Nieve en verano',
    },

    // ------------------------------------------------------------ singles: already exactly right
    mistacle: {
      // nublado + lentes
      name: 'Nublentes',
      moment: 'Nació cuando alguien entró del frío con los lentes empañados y le dio un gran abrazo... al perchero.',
      mischief: 'Les dice "¡qué grande estás!" a las lámparas, a los abrigos y a una planta altísima.',
      gift: 'Se da una limpiadita y ahí estás otra vez, hasta la última pestaña.',
      wish: '"¡Qué grande estás!", le dice al tulipán. Y esta vez acierta.',
      askTogether: 'Con los ojos cerrados, ¿cómo sabrías que soy yo?',
      trick: '¡Ahora sí te veo!',
    },
    angeloops: {
      // ángel + ¡ups!
      name: 'Angelups',
      moment: 'Nació cuando alguien se acostó en la nieve, movió los brazos y dejó un ángel perfecto. Solo faltaba levantarse. Ups.',
      mischief: 'Se echa en las tiendas, en el ascensor y en la fila. Hacen falta tres personas para que se levante.',
      gift: 'Se queda a tu lado en la nieve y deja que el cielo te haga cosquillas en la nariz.',
      wish: 'Para levantarse necesita tres personas. O un panqueque.',
      askTogether: '¿Qué ves cuando te acuestas boca arriba y miras un buen rato?',
      trick: 'De espaldas, ¡plof!',
    },
    lollipost: {
      // poste + helado
      name: 'Postelado',
      moment: 'Nació de un "¡ni se te ocurra lamer la baranda helada!". Hasta ese momento, no se le había ocurrido a nadie.',
      mischief: 'Parece helado de fresa y sabe lo que estás pensando. La respuesta es no.',
      gift: 'Se queda junto al escalón con hielo, para que tengas de dónde agarrarte.',
      wish: 'Esta sí es una fresa de verdad. Y la respuesta es sí.',
      askTogether: '¿Qué hiciste solo porque alguien te dijo "no lo hagas"?',
      trick: 'Remolino de fresa',
    },
    nopaw: {
      // ¡no! + pata
      name: 'Nopata',
      // "meter la pata": to blunder. This cat really does it, and blames you.
      moment: 'Nació cuando el gato metió la pata en la nieve, la sacó y te miró como si la culpa fuera tuya.',
      mischief: 'Quiere salir. Quiere entrar. Quiere salir.',
      gift: 'Se te sienta en las piernas y decide que de ahí no te mueves.',
      wish: 'Ni adentro ni afuera: en la piedra de la puerta. Perfecto.',
      askTogether: '¿Qué le encanta a todo el mundo, menos a ti?',
      trick: 'Nariz nevada',
    },
    palmitten: {
      // palma + guante
      name: 'Palmiguante',
      moment: 'Nació en un pueblo sin invierno, el día en que nevó una hora y la gente salió con calcetines en las manos.',
      mischief: 'Tirita cada vez que alguien abre el refrigerador.',
      gift: 'Tiene un guante de sobra para quien no vio venir el invierno.',
      wish: 'Aplaude con calcetines en las manos. Así suena la nieve.',
      askTogether: '¿Qué nos pondríamos en las manos si no tuviéramos guantes?',
      // little palm trees, and the clapping song of every baby
      trick: 'Palmas, palmitas',
    },

    // ------------------------------------------------------------ guardian and legend
    avalaunt: {
      // avalancha + tía
      name: 'Avalantía',
      moment: 'Nació cuando sonó el timbre y ahí estaba la tía que vive lejos, con doce paquetes y los brazos abiertos de par en par.',
      mischief: 'Se para frente a tu puerta con una montaña de regalos y no se atreve a tocar.',
      gift: 'Te abraza hasta que los pies se te despegan del suelo. Ah, y te tejió algo.',
      wish: '¡Ding dong! Una chispita, y el timbre sonó sin ayuda.',
      askTogether: '¿Qué te dice la gente que no te ve desde hace un año?',
      trick: 'Abrazote de tía',
    },
    snowsolo: {
      // copo + solo
      name: 'Coposolo',
      moment: 'Nació allá arriba, encima de una escuela, cuando un copito se lanzó solito y una clase entera corrió a la ventana.',
      mischief: 'Cae lo más despacio que puede y mira hacia atrás, a ver si viene alguien.',
      gift: 'Va primero. Luego se da la vuelta y te espera.',
      wish: 'La primera flor del año también se atreve sin compañía.',
      askTogether: '¿Cuándo te atreviste a algo antes que nadie?',
      trick: 'La primera nevada',
    },
  },
};
