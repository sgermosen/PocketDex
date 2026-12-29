/**
 * The names of players and families in the language of whoever reads them. The English pair is what is stored, sent
 * and compared; these words are only ever shown.
 */
import type { NicknameFirst, NicknameSecond } from '@game/core';
import { isNickname, NICKNAME_SECOND } from '@game/core';
import type { Locale } from './locale.ts';

/** For languages that put the noun first. Together at most 22 characters, and no word that is rude somewhere. */
interface NicknameWords {
  /** Every noun only once: otherwise two players could carry the same name. */
  second: Readonly<Record<NicknameSecond, readonly [word: string, gender: 'm' | 'f']>>;
  /** One form for every noun, or the masculine and the feminine one. */
  first: Readonly<Record<NicknameFirst, string | readonly [m: string, f: string]>>;
}

const es: NicknameWords = {
  second: {
    Lantern: ['Farol', 'm'],
    Acorn: ['Bellota', 'f'],
    Comet: ['Lucero', 'm'],
    Pancake: ['Panqueque', 'm'],
    Otter: ['Nutria', 'f'],
    Pebble: ['Piedrita', 'f'],
    // "tetera" has second meanings in several countries
    Teapot: ['Tacita', 'f'],
    Kite: ['Cometa', 'f'],
    Button: ['Botón', 'm'],
    Muffin: ['Pastelito', 'm'],
    Robin: ['Petirrojo', 'm'],
    Clover: ['Trébol', 'm'],
    Marmot: ['Marmota', 'f'],
    Biscuit: ['Galleta', 'f'],
    Fern: ['Helecho', 'm'],
    Puddle: ['Charco', 'm'],
    Beetle: ['Escarabajo', 'm'],
    Cricket: ['Grillo', 'm'],
    Walnut: ['Nuez', 'f'],
    Heron: ['Garza', 'f'],
    Mitten: ['Guante', 'm'],
    Noodle: ['Fideo', 'm'],
    Badger: ['Tejón', 'm'],
    Sparrow: ['Gorrión', 'm'],
    Mushroom: ['Champiñón', 'm'],
    Drum: ['Tambor', 'm'],
    Lemon: ['Limón', 'm'],
    Compass: ['Brújula', 'f'],
    Hedgehog: ['Erizo', 'm'],
    Cloud: ['Nube', 'f'],
    Pumpkin: ['Calabaza', 'f'],
    // the literal words of the next three insult people somewhere
    Ladybird: ['Luciérnaga', 'f'],
    Turnip: ['Zanahoria', 'f'],
    Moth: ['Libélula', 'f'],
    Snail: ['Caracol', 'm'],
    Raindrop: ['Gotita', 'f'],
    Boot: ['Bota', 'f'],
    Whistle: ['Silbato', 'm'],
    Tortoise: ['Tortuga', 'f'],
    Radish: ['Rabanito', 'm'],
  },
  first: {
    Little: ['Pequeño', 'Pequeña'],
    Brave: 'Valiente',
    Sunny: 'del Sol',
    Cosy: ['Mimoso', 'Mimosa'],
    Quiet: ['Tranquilo', 'Tranquila'],
    Merry: 'Alegre',
    Swift: 'Veloz',
    Gentle: ['Tierno', 'Tierna'],
    Lucky: 'con Suerte',
    Clever: ['Ingenioso', 'Ingeniosa'],
    Bouncy: ['Saltarín', 'Saltarina'],
    Kind: 'Amable',
    Starry: 'Estelar',
    Mossy: 'de Musgo',
    Golden: ['Dorado', 'Dorada'],
    Silver: ['Plateado', 'Plateada'],
    Jolly: 'Feliz',
    Curious: ['Curioso', 'Curiosa'],
    Windy: 'del Viento',
    Snowy: 'de Nieve',
    Honey: 'de Miel',
    Minty: 'de Menta',
    Velvet: 'de Seda',
    Pepper: 'de Canela',
    Coral: ['Coralino', 'Coralina'],
    Breezy: 'de Brisa',
    Marble: 'de Mármol',
    Twinkly: 'Brillante',
    Peachy: 'Dulce',
    Rainy: 'de Lluvia',
    Wandering: ['Viajero', 'Viajera'],
    Dancing: ['Bailarín', 'Bailarina'],
    Humming: ['Cantarín', 'Cantarina'],
    Smiling: 'Sonriente',
    Giggling: ['Risueño', 'Risueña'],
    Whistling: ['Silbador', 'Silbadora'],
    Hopping: 'a Saltitos',
    Dreamy: ['Soñador', 'Soñadora'],
    Toasty: ['Tostado', 'Tostada'],
    Crunchy: 'Crujiente',
  },
};

const WORDS: Readonly<Record<Exclude<Locale, 'en'>, NicknameWords>> = { es };

/** A family is called like the second word of its first grown-up, until somebody types another name. */
const isFamilyName = (name: string): name is NicknameSecond => (NICKNAME_SECOND as readonly string[]).includes(name);

/** "Brave Lantern" is a player, "Lantern" a family. Everything else was typed by somebody and comes back as it is. */
export function nicknameIn(language: Locale, name: string): string {
  if (language === 'en') return name;
  const words = WORDS[language];
  if (isFamilyName(name)) return words.second[name][0];
  if (!isNickname(name)) return name;
  const [first, second] = name.split(' ') as [NicknameFirst, NicknameSecond];
  const [noun, gender] = words.second[second];
  const quality = words.first[first];
  return `${noun} ${typeof quality === 'string' ? quality : quality[gender === 'm' ? 0 : 1]}`;
}
