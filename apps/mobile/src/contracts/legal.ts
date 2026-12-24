/** The texts of docs/legal, prepared for the screens by tools/legal-texts.mjs (`npm run legal`). */

export type LegalId =
  | 'privacy-notice'
  | 'privacy-for-children'
  | 'parental-consent'
  | 'terms-of-use'
  | 'refunds'
  | 'community-rules'
  | 'before-the-first-walk';

/** A piece of a line. `document` leads to another of our texts, `link` leaves the app. */
export interface LegalWord {
  readonly text: string;
  readonly bold?: true;
  readonly italic?: true;
  readonly link?: string;
  readonly document?: LegalId;
}
export type LegalWords = readonly LegalWord[];

export type LegalBlock =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3; readonly words: LegalWords }
  | { readonly kind: 'text'; readonly words: LegalWords }
  /** 'boxes' are for ticking: in the consent they start empty and both are needed. */
  | { readonly kind: 'list'; readonly style: 'points' | 'numbers' | 'boxes'; readonly items: readonly LegalWords[] }
  | { readonly kind: 'table'; readonly head: readonly LegalWords[]; readonly rows: readonly (readonly LegalWords[])[] };

export interface LegalDocument {
  /** The day of the text, for example 2026-12-24. Goes to the server as `consentVersion`. */
  readonly version: string;
  /** No lawyer has approved it, or a value of the operator is missing: the screen says so. A store build refuses drafts. */
  readonly draft: boolean;
  /** The consent keeps {nickname}: the screen fills it in. */
  readonly blocks: readonly LegalBlock[];
}
export type LegalLibrary = Readonly<Record<'en' | 'es', Readonly<Record<LegalId, LegalDocument>>>>;
