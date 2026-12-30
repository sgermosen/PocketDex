/** Does not break a line where it stands. */
const HELD = '\u00a0';
/** With the largest letters on a narrow phone a longer piece would not fit into a line, and all letters would have to become smaller for it. */
const LONGEST = 11;

/** The short first word of a new sentence or a word of one letter, and the word behind it. Before the very first word nothing can stand. */
const SMALL = /(?<=[.:!?…] )[¡¿]?\p{L}{1,3} (?:\p{L} )*\S+|(?<= )(?:\p{L} )+\S+/gu;
const LAST = /(?<= )\S+ \S+$/u;

const hold = (piece: string): string => (piece.length > LONGEST ? piece : piece.replaceAll(' ', HELD));

/**
 * As a printer does it: no line ends with a word of one letter or with the short first word of a new sentence ("Eso | sí", "Y | donde"), and no
 * short word stands alone in the last line.
 */
export const tied = (text: string): string => text.replace(SMALL, hold).replace(LAST, hold);
