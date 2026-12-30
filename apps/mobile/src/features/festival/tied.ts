/** Does not break a line where it stands. */
const HELD = '\u00a0';
/** With the largest letters on a narrow phone a longer piece might not fit into a line, and all letters would have to become smaller for it. */
const LONGEST = 12;

/** The short first word of a new sentence, a word of one letter or a number, and the word behind it. Before the very first word nothing can stand. */
const SMALL = /(?<=[.:!?…] )[¡¿]?\p{L}{1,3} (?:\p{L} )*\S+|(?<= )(?:(?:\p{L} )+|\d+ )\S+/gu;
/** The last two pieces. What is tied already counts as one. */
const LAST = /(?<= )[^ ]+ [^ ]+$/u;

const hold = (piece: string): string => (piece.length > LONGEST ? piece : piece.replaceAll(' ', HELD));

/**
 * As a printer does it: no line ends with a word of one letter, with the short first word of a new sentence ("Eso | sí", "Y | donde") or with a
 * number ("3 | veces"), and the last line is never one short word alone: as many of the last words stay together as fit into the longest piece.
 */
export function tied(text: string): string {
  let words = text.replace(SMALL, hold);
  for (let before = ''; before !== words; ) {
    before = words;
    words = words.replace(LAST, hold);
  }
  return words;
}
