/** What a grown-up reads about a question, in the own language. Without a word about who the other family is. */
import type { MailLanguage } from '../mail/texts.ts';

export interface ApprovalTexts {
  /** Both names are invented ones and already in this language. */
  friend: (names: { kid: string; other: string }) => string;
}

export const APPROVAL_TEXTS: Record<MailLanguage, ApprovalTexts> = {
  en: {
    friend: ({ kid, other }) =>
      `${kid} would like to be friends with ${other}. Friends can send each other pictures and treats and play together, but they can never write. Please say yes only if you know this family.`,
  },
  // neutral Latin American Spanish, and no word that says whether somebody is a boy or a girl
  es: {
    friend: ({ kid, other }) =>
      `${kid} quiere hacer amistad con ${other}. Podrán mandarse dibujos y golosinas y jugar en equipo, pero nunca escribirse. Di que sí solo si conoces a esta familia.`,
  },
};
