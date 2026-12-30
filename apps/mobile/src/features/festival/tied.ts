/** Does not break a line where it stands. */
const HELD = '\u00a0';

/**
 * No line ends with a word of one letter, or with the short first word of a new sentence: "Eso | sí", "Y | donde". A printer pulls it over to the
 * next line, where it belongs.
 */
export const tied = (text: string): string =>
  text
    .replace(/(^|[.:!?…] )([¡¿]?\p{L}{1,3}) (?=\S)/gu, `$1$2${HELD}`)
    .replace(/(?<=^|\s)(\p{L}) (?=\S)/gu, `$1${HELD}`);
