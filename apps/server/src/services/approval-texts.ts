/**
 * What a grown-up reads about a question, in the own language. Without a word about who the other family is: the names are
 * invented, so the text says how to find out.
 */
import type { MailLanguage } from '../mail/texts.ts';

export interface ApprovalTexts {
  /** Both names are invented ones and already in this language. */
  friend: (names: { kid: string; other: string }) => string;
  /** give and get are species, seen from the child. The other one may be a brother or the own mother, too. */
  trade: (names: { kid: string; other: string; give: string; get: string }) => string;
}

export const APPROVAL_TEXTS: Record<MailLanguage, ApprovalTexts> = {
  en: {
    friend: ({ kid, other }) =>
      `${kid} would like to be friends with ${other}. Friends can send each other pictures and treats, and both families can also cheer together, live. Nobody can ever write. Please say yes only if you know this family. Ask them first: is ${other} yours?`,
    trade: ({ kid, other, give, get }) =>
      `${kid} would like to trade with ${other}: ${give} moves in with ${other}, and ${get} moves in with ${kid}. Nobody can take it back afterwards. The pages in both albums stay.`,
  },
  // neutral Latin American Spanish, and no word that says whether somebody is a boy or a girl
  es: {
    friend: ({ kid, other }) =>
      `${kid} quiere hacer amistad con ${other}. Podrán mandarse dibujos y golosinas, y las dos familias también pueden animar juntas, en vivo. Nadie podrá escribir nunca. Di que sí solo si conoces a esta familia. Pregúntales antes: ¿${other} es de ustedes?`,
    trade: ({ kid, other, give, get }) =>
      `${kid} quiere intercambiar con ${other}: ${give} se muda con ${other}, y ${get} se muda con ${kid}. Después ya no se puede deshacer. Las páginas de los dos álbumes se quedan.`,
  },
};
