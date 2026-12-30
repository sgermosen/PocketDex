/**
 * Items, looks, offers, quests and seed pools in Spanish. The words for bag, shop and quests are decided here:
 * treat = golosina, lantern = farol, ride = viaje (paseo is the outing), "together" = con alguien que quieres.
 * Elements, moods and rings have the names of packages/i18n/src/es/common.ts.
 */
import type { SharedText } from '../translate.ts';

/** What hangs on it, what it sounds like and whose ears it is for. */
const chime = (material: string, sound: string, element: string): SharedText['items'][string] => ({
  name: `Campanilla de ${material}`,
  plural: `Campanillas de ${material}`,
  description: `Suena a ${sound}. Les encanta a los Brumigos de ${element}. Dura media hora, mientras caminas.`,
});

const items: SharedText['items'] = {
  // Treats
  marshmallow: { name: 'Malvavisco', plural: 'Malvaviscos', description: 'Blanco, blandito y... ¡adiós!' },
  'honey-toast': { name: 'Pan con miel', plural: 'Panes con miel', description: 'Se cae del lado de la miel. Siempre.' },
  blueberry: { name: 'Arándano', plural: 'Arándanos', description: 'Pinta la lengua de azul. ¡A ver la tuya!' },
  popcorn: { name: 'Palomitas de maíz', plural: 'Palomitas de maíz', description: 'Imposibles de comer en silencio.' },
  'warm-milk': { name: 'Leche tibia', plural: 'Tazas de leche tibia', description: 'Sabe mejor si abrazas la taza.' },
  'lemon-drop': { name: 'Limoncito', plural: 'Limoncitos', description: 'Nadie se lo come con cara seria.' },
  'apple-slice': { name: 'Barquito de manzana', plural: 'Barquitos de manzana', description: 'Del plato a la boca, viento en popa.' },
  'cinnamon-star': { name: 'Estrella de canela', plural: 'Estrellas de canela', description: 'Huele a que hay alguien en casa.' },
  'mint-leaf': { name: 'Hoja de menta', plural: 'Hojas de menta', description: 'Respira hondo. ¡Brrr!' },
  'jam-sandwich': { name: 'Sándwich de mermelada', plural: 'Sándwiches de mermelada', description: 'Sin bordes. Adivina quién se los comió.' },
  'rice-ball': { name: 'Bolita de arroz', plural: 'Bolitas de arroz', description: 'Tibia, casi redonda y hecha a mano. Se nota.' },
  'mango-cube': { name: 'Cubito de mango', plural: 'Cubitos de mango', description: 'Sol que se mastica. Gotea hasta el codo.' },
  strawberry: { name: 'Fresa', plural: 'Fresas', description: 'La primera del año se come con los ojos cerrados.' },
  'cheese-moon': { name: 'Luna de queso', plural: 'Lunas de queso', description: 'Alguien ya le dio un mordisco.' },
  'corn-cake': { name: 'Tortita de maíz', plural: 'Tortitas de maíz', description: 'Doradita, como en casa de la abuela. Siempre cabe otra.' },
  'cocoa-drop': { name: 'Chocolatito', plural: 'Chocolatitos', description: 'Solo para emergencias. Hoy ya van tres.' },

  // Light
  'firefly-jar': { name: 'Frasco de luciérnagas', plural: 'Frascos de luciérnagas', description: 'Cinco luciérnagas simpáticas se mudan a tu farol. +5 de Luz.' },
  'sun-bottle': { name: 'Sol embotellado', plural: 'Soles embotellados', description: 'Cosecha del verano pasado. +12 de Luz.' },

  // Chimes
  'wind-chime': { name: 'Campanilla de viento', plural: 'Campanillas de viento', description: 'Suena media hora y cada 90 metros la oye alguien nuevo. ¡A caminar!' },
  'chime-cozy': chime('lana', 'abrazo', 'Calorcito'),
  'chime-splash': chime('caracolas', 'mar', 'Chapuzón'),
  'chime-bloom': chime('bellotas', 'ardilla contenta', 'Flor'),
  'chime-breeze': chime('plumas', 'cosquillas', 'Brisa'),
  'chime-pebble': chime('piedritas', 'bolsillo lleno', 'Piedrita'),
  'chime-frost': chime('hielo', 'limonada fría', 'Escarcha'),
  'chime-zap': chime('cobre', 'buena idea', 'Chispa'),
  'chime-tune': chime('cucharitas', 'café con visita', 'Melodía'),
  'chime-sweet': chime('azúcar', 'postre', 'Dulce'),
  'chime-dream': chime('luna', 'shhh', 'Sueño'),
  'chime-shine': chime('espejitos', 'guiño', 'Destello'),
  'chime-play': chime('tapitas', 'cumpleaños', 'Juego'),

  // Mystery seeds
  'seed-small': { name: 'Semilla de sueñito', plural: 'Semillas de sueñito', description: 'Plántala, camina 800 metros y di hola.' },
  'seed-bright': { name: 'Semilla de sueño brillante', plural: 'Semillas de sueño brillante', description: 'Tararea bajito. Se abre al kilómetro y medio.' },
  'seed-grand': { name: 'Gran semilla de sueño', plural: 'Grandes semillas de sueño', description: 'Tibia, como recién soñada. Se abre a los dos kilómetros y medio.' },

  // Boosts
  'picnic-blanket': { name: 'Mantel de picnic', plural: 'Manteles de picnic', description: 'Aquí se hacen buenas migas: la amistad crece el doble durante 30 minutos.' },
  'story-lamp': { name: 'Lámpara de cuentos', plural: 'Lámparas de cuentos', description: '¿Un cuento más? Aprendes el doble durante 30 minutos.' },
  'silver-thimble': { name: 'Dedal de plata', plural: 'Dedales de plata', description: 'Dedo a salvo y el doble de hilo durante 30 minutos.' },

  // Keepsakes
  'moon-button': { name: 'Botón de luna', plural: 'Botones de luna', description: 'De un abrigo que ha dado miles de buenas noches.' },
  'acorn-crown': { name: 'Corona de bellotas', plural: 'Coronas de bellotas', description: 'Quien se la pone, manda. Hasta la hora de comer.' },
  'river-pearl': { name: 'Perla de río', plural: 'Perlas de río', description: 'Una gota de lluvia que decidió quedarse.' },
  'birthday-candle': { name: 'Velita de cumpleaños', plural: 'Velitas de cumpleaños', description: 'Todavía huele a deseo recién pedido.' },
  'paper-ticket': { name: 'Medio boleto dorado', plural: 'Medios boletos dorados', description: 'Es medio, pero pasan dos: alguien grande y alguien pequeño.' },
  'tuning-fork': { name: 'Diapasón', plural: 'Diapasones', description: 'Todavía se acuerda de la primera nota.' },
  'lone-mitten': { name: 'Guante solitario', plural: 'Guantes solitarios', description: 'Su gemelo anda de aventuras.' },
  'star-bookmark': { name: 'Marcapáginas de estrella', plural: 'Marcapáginas de estrella', description: 'Siempre se duerme en la mejor página.' },

  // Helpers
  'looking-glass': { name: 'Lupa de ver lejos', plural: 'Lupas de ver lejos', description: 'Durante 15 minutos ves Brumigos que están lejísimos.' },
  'memory-lantern': { name: 'Farol de los recuerdos', plural: 'Faroles de los recuerdos', description: 'Llama a un Brumigo de festival que todavía no conoces, aunque hoy no haya festival.' },
  'cloud-ride': { name: 'Viaje en nube', plural: 'Viajes en nube', description: 'Un Brumigo del borde del globo viene flotando a visitarte.' },
  'lantern-key': { name: 'Llave del farol', plural: 'Llaves del farol', description: 'Abre la meta de caminar de tu etapa. Para semanas de lluvia.' },
};

const cosmetics: SharedText['cosmetics'] = {
  // Everybody starts with these
  'lantern-classic': { name: 'Farol de Nana', description: 'De latón, algo abollado y siempre calentito.' },
  'ribbon-silver': { name: 'Lazo plateado', description: 'Salió del costurero de Nana.' },
  'globe-classic': { name: 'Cristal transparente', description: 'Sencillo, redondo y sin marcas de dedos. Por ahora.' },

  // Hats
  'hat-sun': { name: 'Sombrerote de sol', description: 'Sombra para dos. ¿A quién invitas?' },
  'hat-rain': { name: 'Sombrero de lluvia', description: 'Amarillo, porque la lluvia también merece su sol.' },
  'hat-party': { name: 'Gorro de fiesta', description: 'Siempre es el cumpleaños de alguien.' },
  'hat-flower': { name: 'Corona de margaritas', description: 'Hecha sin prisa y con las rodillas verdes.' },
  'hat-frog': { name: 'Gorro de rana', description: 'Trae dos ojos de repuesto.' },
  'hat-paper-crown': { name: 'Corona de papel', description: 'La corona es de papel. La dignidad, no.' },
  'hat-bobble': { name: 'Gorro sin fin', description: 'Tejido con el final de la bufanda larga. ¡Sí tenía final!' },
  'hat-acorn': { name: 'Gorro de bellota', description: 'Ninguna bellota sale sin el suyo.' },
  'hat-captain': { name: 'Gorra de capitanear charcos', description: 'Ya puedes darles órdenes a los patitos. A ver si obedecen.' },
  'hat-chef': { name: 'Gorro alto de chef', description: 'Con harina encima, como debe ser.' },
  'hat-ringmaster': { name: 'Sombrero de la gran función', description: '¡Señoras, señores y demás familia!' },
  'hat-sprout': { name: 'Gorro con retoño', description: 'Riégalo de vez en cuando.' },
  'hat-space-helmet': { name: 'Casco espacial de cartón', description: 'Probado con éxito en la sala.' },
  'hat-leaf-wreath': { name: 'Corona de la cosecha', description: 'Trigo, moras y un gracias.' },
  'hat-kind-mask': { name: 'Máscara amable', description: 'Todo el mundo sabe que eres tú, pero disimula.' },
  'hat-supporter': { name: 'Gorro tejido con gracias', description: 'Para quienes mantienen abierto el proyecto.' },

  // Outfits
  'outfit-raincoat': { name: 'Impermeable amarillo', description: '¿Charcos? ¡Sí, por favor!' },
  'outfit-dungarees': { name: 'Overol de jardín', description: 'Doce bolsillos: once con piedras y uno que se mueve.' },
  'outfit-star-pyjamas': { name: 'Pijama de estrellas', description: 'Elegancia total para no salir de la cama.' },
  'outfit-apron': { name: 'Delantal de panadería', description: 'Las manchas son recetas.' },
  'outfit-sailor': { name: 'Camiseta marinera', description: 'Para océanos que caben en la bañera.' },
  'outfit-dragon': { name: 'Pijama de dragón', description: 'Con una cola que no perdona ni un vaso.' },
  'outfit-bee': { name: 'Traje de abejorro', description: 'En teoría no puede volar. No se lo digas.' },
  'outfit-explorer': { name: 'Traje de exploración', description: 'Para quienes leen los mapas al revés.' },
  'outfit-keeper': { name: 'Abrigo de Guardafarol', description: 'Nana tuvo uno igualito.' },
  'outfit-snowsuit': { name: 'Traje de nieve', description: 'Adiós, frío. Adiós, codos.' },
  'outfit-stargazer': { name: 'Bata de mirar estrellas', description: 'Huele a libros viejos y a noche fresca.' },
  'outfit-jumper': { name: 'Suéter de familia', description: 'Hay uno de cada talla. No hay escapatoria.' },

  // Backpacks
  'pack-leaf': { name: 'Mochila de hoja', description: 'Una sola hoja, y sin arrugas. ¡Milagro!' },
  'pack-teddy': { name: 'Mochila de osito', description: 'Te abraza por la espalda.' },
  'pack-jamjar': { name: 'Mochila de mermelada', description: 'De fresa. Mejor no corras.' },
  'pack-cloud': { name: 'Mochila de nube', description: 'Pesa menos que nada.' },
  'pack-suitcase': { name: 'Maleta del desván', description: 'Con etiquetas de lugares que no salen en el mapa.' },
  'pack-cooler': { name: 'Mochila de helados', description: 'Cuando hace calor, todo el mundo camina contigo.' },
  'pack-first-day': { name: 'Mochila del primer día', description: 'Más grande que tú. Es lo normal.' },

  // Lanterns
  'lantern-jar': { name: 'Farol de luciérnagas', description: 'La tapa está abierta. Se quedan porque quieren.' },
  'lantern-seashell': { name: 'Farol de caracola', description: 'Acércalo a la oreja: también suena a mar.' },
  'lantern-toast': { name: 'Farol tostadora', description: 'Brilla, brilla y... ¡tin!' },
  'lantern-star': { name: 'Farol de estrella', description: 'De papel dorado, doblado con paciencia.' },
  'lantern-quilt': { name: 'Farol de retazos', description: 'Cada retazo trae su color y su historia.' },
  'lantern-dewdrop': { name: 'Farol de rocío', description: 'Una mañana guardada en cristal.' },
  'lantern-lighthouse': { name: 'Faro en una bota', description: 'Lo ven desde lejos los barcos y la gente con sueño.' },
  'lantern-jam': { name: 'Farol de mermelada', description: 'Con su luz, todo parece delicioso. Hasta los lunes.' },
  'lantern-carousel': { name: 'Farol carrusel', description: 'Los caballitos giran de verdad.' },
  'lantern-radio': { name: 'Farol radio', description: 'Suena bajito, desde el valle de al lado.' },
  'lantern-snowglobe': { name: 'Farol de globo de nieve', description: 'Este sí se puede agitar.' },
  'lantern-moon': { name: 'Farol de luna', description: 'Es prestado. Devuélvelo antes del desayuno.' },
  'lantern-paper': { name: 'Farolito de papel', description: 'Lleva un deseo escrito por dentro.' },
  'lantern-golden': { name: 'Farol dorado', description: 'Llega con el pase. El pase termina; el farol se queda.' },

  // Ribbons
  'ribbon-mint': { name: 'Lazo de menta', description: 'Fresquito y bien planchado.' },
  'ribbon-coral': { name: 'Lazo de coral', description: 'Tibio, como las seis de la tarde.' },
  'ribbon-notes': { name: 'Lazo que tararea', description: 'Va dejando notitas por el camino.' },
  'ribbon-gold': { name: 'Lazo de hilo dorado', description: 'Se nota que ya has hecho muchos lazos.' },
  'ribbon-candlelight': { name: 'Lazo de velitas', description: 'Con el viento tiembla un poquito.' },
  'ribbon-hearts': { name: 'Lazo de la amabilidad', description: 'Alguien lo va a encontrar y va a sonreír.' },
  'ribbon-rainbow': { name: 'Lazo arcoíris', description: '¿De qué color? De todos, por favor.' },

  // Footprints
  'trail-leaves': { name: 'Huellas de hojas', description: 'Cric, crac, cric, crac.' },
  'trail-bubbles': { name: 'Huellas de burbujas', description: 'El suelo hace plop, plop, plop.' },
  'trail-notes': { name: 'Huellas musicales', description: 'Cada paso es una nota: do, re, mi, ¡plaf!' },
  'trail-stars': { name: 'Huellas de estrellas', description: 'Para pies que han llegado muy lejos.' },
  'trail-rainbow': { name: 'Huellas arcoíris', description: 'Por una vez, el arcoíris te sigue a ti.' },
  'trail-paint': { name: 'Huellas de pintura', description: 'Los zapatos se lavan después.' },
  'trail-embers': { name: 'Huellas de fogata', description: 'Dan calorcito y, en un suspiro, ya no están.' },

  // Globes
  'globe-berry': { name: 'Cristal de frambuesa', description: 'Sabe un poquito a verano.' },
  'globe-autumn': { name: 'Cristal de otoño', description: 'Caen hojas todo el año y no hay que barrerlas.' },
  'globe-frosted': { name: 'Cristal escarchado', description: 'Alguien le dibujó una carita con el dedo.' },
  'globe-aurora': { name: 'Cristal de aurora', description: 'Luz verde que baila allá en el norte.' },
  'globe-starry': { name: 'Cristal de estrellas', description: 'Para quienes mantienen abierto el proyecto.' },
};

/** Looks have the name of the look, so only the other offers stand here. The last three are read by grown-ups. */
const offers: SharedText['offers'] = {
  'treat-basket': { name: 'Canasta de golosinas', description: 'Una de cada: malvavisco, arándano, palomitas, leche tibia y barquito de manzana.' },
  'bakery-basket': { name: 'Canasta de la panadería', description: 'Pan con miel, estrella de canela, sándwich de mermelada, tortita de maíz y chocolatito.' },
  'market-basket': { name: 'Canasta del mercado', description: 'Limoncito, hoja de menta, bolita de arroz, cubito de mango, fresa y luna de queso.' },
  'firefly-jar': { name: 'Frasco de luciérnagas', description: '+5 de Luz.' },
  'wind-chime': { name: 'Campanilla de viento', description: 'Llama a los Brumigos mientras caminas.' },
  'looking-glass': { name: 'Lupa de ver lejos', description: 'Ves más lejos durante 15 minutos.' },
  'picnic-blanket': { name: 'Mantel de picnic', description: 'Amistad doble durante 30 minutos.' },
  'silver-thimble': { name: 'Dedal de plata', description: 'Hilo doble durante 30 minutos.' },
  'second-pot': { name: 'Segunda maceta de sueños', description: 'Cultiva dos sueños a la vez.' },
  'third-pot': { name: 'Tercera maceta de sueños', description: 'Por si con dos no basta.' },
  'keeper-pass-30': { name: 'Pase Guardafarol, 30 días', description: 'Durante 30 días con paseo caben 10 más de Luz en el farol y el álbum tiene páginas doradas. Los días en casa no cuentan. Nunca se renueva.' },
  'cloud-rides-5': { name: 'Paquete para días de lluvia', description: 'Cinco viajes en nube y dos llaves del farol para los días en que no se puede salir. Dos viajes al día como máximo.' },
  'supporter-pack': { name: 'Apoyo al proyecto', description: 'Gracias por mantener abierto el código de Mirabrilla. Con gorro tejido, lazo arcoíris y cristal de estrellas para el globo.' },
};

const quests: SharedText['quests'] = {
  // Walk
  'walk-round-the-block': { title: 'Una vuelta a la manzana', text: 'Esta manzana no se come: se camina. Al volver, saluda a tu puerta.' },
  'walk-long-way-home': { title: 'A casa por el camino largo', text: 'Vuelve a casa. Los atajos tienen el día libre.' },
  'walk-snail-tour': { title: 'A paso de caracol', text: 'Un paseo pequeño, a toda lentitud.' },
  'walk-lamp-posts': { title: 'Cuentapostes', text: 'Sal de paseo. ¿Cuántos postes de luz ves?' },
  'walk-two-wells': { title: 'Zapatos con sed', text: 'Visita 2 pozos de los deseos.' },
  'walk-well-keeper': { title: 'De pozo en pozo', text: 'Visita 3 pozos de los deseos.' },
  'walk-postman': { title: 'A vuelta de correo', text: 'Una vuelta bien larga, como quien lleva la bolsa llena de cartas.' },

  // Clear the Mist
  'clear-three': { title: '¡Hola, hola, hola!', text: 'Ayuda a 3 Brumigos a recordar.' },
  'clear-cozy': { title: 'Algo calentito', text: 'Ayuda a un Brumigo de Calorcito.' },
  'clear-play': { title: '¡A jugar!', text: 'Ayuda a un Brumigo de Juego.' },
  'clear-sleepy': { title: 'Buenas noches, Bruma', text: 'Ayuda a un Brumigo con sueño.' },
  'clear-shy': { title: 'En voz bajita', text: 'Ayuda a un Brumigo tímido.' },
  'clear-grumpy': { title: 'Respira hondo', text: 'Ayuda a un Brumigo gruñón.' },
  'clear-meadow': { title: 'Más allá del porche', text: 'Ayuda a 2 Brumigos lejos de casa.' },
  'clear-edge': { title: 'Al borde del globo', text: 'Ayuda a un Brumigo cerca del borde.' },
  'clear-soft': { title: '¿Qué necesita?', text: 'Encuentra la debilidad 3 veces.' },
  'clear-feelings': { title: 'Detective de emociones', text: 'Reconoce 3 emociones a la primera.' },
  'clear-circle': { title: 'Vueltas y más vueltas', text: 'Dibuja 2 lazos en forma de círculo.' },
  'clear-heart': { title: 'De todo corazón', text: 'Dibuja un lazo en forma de corazón.' },
  'clear-new': { title: 'Página en blanco', text: 'Llena una página nueva del álbum.' },
  'clear-uncommon': { title: 'No pasa todos los días', text: 'Ayuda a un Brumigo poco común, o aún más raro.' },

  // Care
  'care-feed-three': { title: 'La hora de la merienda', text: 'Dales 3 golosinas a tus Brumigos.' },
  'care-feed-five': { title: 'Mesa llena', text: 'Dales 5 golosinas a tus Brumigos.' },
  'care-heart': { title: 'Un corazón más', text: 'Llena un corazón.' },
  'care-level-two': { title: 'Un poquito más de brillo', text: 'Sube de nivel a tus Brumigos 2 veces.' },
  'care-level-four': { title: 'Mucho más brillo', text: 'Sube de nivel a tus Brumigos 4 veces.' },
  'care-hatch': { title: 'Buenos días, semilla', text: 'Abre una semilla de sueño.' },
  'care-treats-apple': { title: 'Picnic en buena compañía', text: 'Dales 4 golosinas a tus Brumigos.' },

  // Together
  'together-once': { title: 'Entre dos, mejor', text: 'Haz algo con alguien que quieres: un apretón de manos, un lazo a dúo o una charla.' },
  'together-twice': { title: 'Buen equipo', text: 'Haz 2 cosas con alguien que quieres.' },
  'together-three': { title: '¡Equipazo!', text: 'Haz 3 cosas con alguien que quieres.' },

  // One jar for the whole family, however long it takes
  'family-ten-hellos': { title: 'Una calle llena de holas', text: 'En familia, ayuden a 20 Brumigos.' },
  'family-six-k': { title: 'Huellas grandes y pequeñas', text: 'En familia, caminen 6 kilómetros.' },
  'family-wells': { title: 'Pidan un deseo', text: 'En familia, visiten 10 pozos de los deseos.' },
  'family-talks': { title: 'Cuéntame más', text: 'En familia, hagan 8 cosas de dos en dos.' },
  'family-soft': { title: 'Sabemos lo que necesitas', text: 'En familia, encuentren 15 debilidades.' },
  'family-treats': { title: 'El gran picnic', text: 'En familia, den 20 golosinas a sus Brumigos.' },
  'family-rare': { title: 'Visitas poco comunes', text: 'En familia, ayuden a 6 Brumigos poco comunes, o aún más raros.' },
  'family-ribbons': { title: 'Lazos que unen', text: 'En familia, dibujen 18 lazos.' },
};

const seedPools: SharedText['seedPools'] = {
  'little-dreams': 'Sueñitos',
  'bright-dreams': 'Sueños brillantes',
  'grand-dreams': 'Sueños grandes',
};

export const shared: SharedText = { items, cosmetics, offers, quests, seedPools };
