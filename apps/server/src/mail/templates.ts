/**
 * Builds our mails: plain text for every mail program and a simple HTML version. No pictures, no trackers, no
 * remote content, so opening a mail tells nobody anything.
 */
import type { ApprovalKind } from '@game/core';
import { createTranslator } from '@game/i18n';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Mail } from '../adapters.ts';
import type { ConsentFacts, MailText, VerifyFacts } from './texts.ts';
import { MAIL_WORDS, mailDay, mailLanguage } from './texts.ts';

export interface Recipient {
  to: string;
  /** Language of the family, for example 'es-MX'. */
  locale?: string;
  /** Minutes to add to UTC, for a letter that names a day. */
  tz?: number;
}

/** Also the first notice to a parent. The optional facts belong in it as soon as the server knows them. */
export const verifyEmailMail = (
  who: Recipient,
  { link, ...facts }: { link: string } & Omit<VerifyFacts, 'game' | 'website'>,
): Mail => build(who, wordsFor(who).verifyEmail({ game: brand.game, website: brand.website, ...facts }), link);

export const resetPasswordMail = (
  who: Recipient,
  { link, ...facts }: { link: string; minutes: number; invited?: boolean },
): Mail => build(who, wordsFor(who).resetPassword(facts), link);

/** The stored name of a child as the parent reads it in the game. */
export const nameFor = ({ locale }: Pick<Recipient, 'locale'>, nickname: string): string =>
  createTranslator(mailLanguage(locale)).nickname(nickname);

/** nickname is the stored one, here and below. Without a link the mail only says where to look. */
export const approvalMail = (who: Recipient, d: { nickname: string; kind: ApprovalKind; link?: string }): Mail =>
  build(who, wordsFor(who).approval({ nickname: nameFor(who, d.nickname), kind: d.kind }), d.link);

/** The second letter to a parent, a day after the yes. at: when it was said, in epoch milliseconds. */
export const consentMail = (
  who: Recipient,
  { link, at, nickname, ...facts }: { link: string; at: number } & Omit<ConsentFacts, 'website' | 'date'>,
): Mail => {
  const names = { website: brand.website, nickname: nameFor(who, nickname), date: mailDay(at, who) };
  return build(who, wordsFor(who).consent({ ...names, ...facts }), link);
};

/** For the parent who had said yes for this child, whoever of the grown-ups deleted the profile. */
export const childDeletedMail = (who: Recipient, d: { nickname: string; at: number }): Mail =>
  build(who, wordsFor(who).childDeleted({ nickname: nameFor(who, d.nickname), date: mailDay(d.at, who) }), undefined);

/** For somebody who asks on the web page, without the app. */
export const leaveMail = (who: Recipient, d: { link: string; hours: number }): Mail =>
  build(who, wordsFor(who).leave({ hours: d.hours }), d.link);

/** deleteAfter: epoch milliseconds. */
export const deletionMail = (who: Recipient, d: { deleteAfter: number; link?: string }): Mail =>
  build(who, wordsFor(who).deletion({ date: mailDay(d.deleteAfter, who) }), d.link);

const wordsFor = (who: Recipient) => MAIL_WORDS[mailLanguage(who.locale)];

function build(who: Recipient, mail: MailText, link: string | undefined): Mail {
  if (link !== undefined && !/^https?:\/\/[^\s"<>]+$/.test(link)) throw new Error('A mail link must be a web address');
  return { to: who.to, subject: mail.subject, text: plain(who, mail, link), html: html(who, mail, link) };
}

function plain(who: Recipient, mail: MailText, link: string | undefined): string {
  const words = wordsFor(who);
  const action = link && mail.button ? [`${mail.button}:\n${link}`] : [];
  const parts = [
    words.greeting,
    ...mail.body,
    ...(mail.facts ?? []).map(([label, text]) => `- ${named(label)} ${text}`),
    ...(mail.more ? [`${mail.more.label}: ${mail.more.address}`] : []),
    ...action,
    ...mail.notes,
    words.questions(brand.supportEmail),
    `${words.goodbye}\n${words.signature(brand.game)}`,
  ];
  return `${parts.map((p) => wrap(p)).join('\n\n')}\n`;
}

/** "What for:" before a fact, but "It was you?" as it is. */
const named = (label: string): string => (label.endsWith('?') ? label : `${label}:`);

/** Breaks lines at 72 characters. Addresses stay in one piece, and the items of a list keep their left edge. */
function wrap(text: string, width = 72): string {
  return text
    .split('\n')
    .map((line) => {
      const edge = line.startsWith('- ') ? '  ' : '';
      const rows: string[] = [];
      let row = '';
      for (const word of line.split(' ')) {
        if (row && row.length + 1 + word.length > width) {
          rows.push(row);
          row = edge + word;
        } else row = row ? `${row} ${word}` : word;
      }
      return [...rows, row].join('\n');
    })
    .join('\n');
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

const COLOUR = { page: '#fdf6e9', card: '#ffffff', ink: '#3b2f4a', soft: '#6d6080', accent: '#5b3fa8' } as const;
const FONT = "'Trebuchet MS', 'Segoe UI', Verdana, Arial, sans-serif";

function details({ facts, more }: MailText): string[] {
  const item = ([label, text]: readonly [string, string]): string =>
    `<li style="margin:0 0 8px"><b>${escapeHtml(named(label))}</b> ${escapeHtml(text)}</li>`;
  const address = more && escapeHtml(more.address);
  return [
    ...(facts ? [`<ul style="margin:0 0 16px;padding-left:20px">\n${facts.map(item).join('\n')}\n</ul>`] : []),
    ...(more
      ? [
          `<p style="margin:0 0 16px">${escapeHtml(more.label)}: <a href="${address}" style="color:${COLOUR.accent}">${address}</a></p>`,
        ]
      : []),
  ];
}

function html(who: Recipient, mail: MailText, link: string | undefined): string {
  const words = wordsFor(who);
  const paragraph = (text: string): string => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`;
  const small = (text: string): string =>
    `<p style="margin:0 0 10px;font-size:14px;line-height:1.5;color:${COLOUR.soft}">${text}</p>`;
  const button =
    link && mail.button
      ? `<p style="margin:26px 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:${COLOUR.accent};color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(mail.button)}</a></p>
${small(`${escapeHtml(words.copyLink)}<br><span style="word-break:break-all">${escapeHtml(link)}</span>`)}`
      : '';
  return `<!doctype html>
<html lang="${mailLanguage(who.locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(mail.subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:${COLOUR.page};font-family:${FONT};font-size:17px;line-height:1.55;color:${COLOUR.ink}">
<div style="max-width:520px;margin:0 auto">
<p style="margin:0 0 14px;padding-left:6px;font-weight:bold;color:${COLOUR.accent}">${escapeHtml(brand.game)}</p>
<div style="padding:30px 28px 20px;border-radius:22px;background:${COLOUR.card}">
<h1 style="margin:0 0 18px;font-size:25px;line-height:1.25">${escapeHtml(mail.title)}</h1>
${[...mail.body.map(paragraph), ...details(mail), button, ...mail.notes.map((n) => small(escapeHtml(n)))].join('\n')}
</div>
<p style="margin:18px 6px;font-size:14px;line-height:1.5;color:${COLOUR.soft}">${escapeHtml(words.goodbye)}<br>${escapeHtml(words.signature(brand.game))}</p>
<p style="margin:0 6px;font-size:13px;color:${COLOUR.soft}">${escapeHtml(words.questions(brand.supportEmail))}</p>
</div>
</body>
</html>
`;
}
