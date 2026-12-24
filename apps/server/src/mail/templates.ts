/**
 * Builds our four mails: plain text for every mail program and a simple HTML version. No pictures, no trackers, no
 * remote content, so opening a mail tells nobody anything.
 */
import type { ApprovalKind } from '@game/core';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Mail } from '../adapters.ts';
import type { MailText } from './texts.ts';
import { MAIL_WORDS, mailLanguage } from './texts.ts';

export interface Recipient {
  to: string;
  /** Language of the family, for example 'es-MX'. */
  locale?: string;
}

export const verifyEmailMail = (who: Recipient, d: { link: string; hours: number }): Mail =>
  build(who, wordsFor(who).verifyEmail({ game: brand.game, hours: d.hours }), d.link);

export const resetPasswordMail = (who: Recipient, d: { link: string; minutes: number }): Mail =>
  build(who, wordsFor(who).resetPassword({ minutes: d.minutes }), d.link);

/** nickname is the invented name of the child in the game. Without a link the mail only says where to look. */
export const approvalMail = (who: Recipient, d: { nickname: string; kind: ApprovalKind; link?: string }): Mail =>
  build(who, wordsFor(who).approval({ nickname: d.nickname, kind: d.kind }), d.link);

/** deleteAfter: epoch milliseconds. */
export const deletionMail = (who: Recipient, d: { deleteAfter: number; link?: string }): Mail => {
  const format = new Intl.DateTimeFormat(mailLanguage(who.locale), { dateStyle: 'long', timeZone: 'UTC' });
  return build(who, wordsFor(who).deletion({ date: format.format(d.deleteAfter) }), d.link);
};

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
    ...action,
    ...mail.notes,
    words.questions(brand.supportEmail),
    `${words.goodbye}\n${words.signature(brand.game)}`,
  ];
  return `${parts.map((p) => wrap(p)).join('\n\n')}\n`;
}

/** Breaks lines at 72 characters. Addresses stay in one piece. */
function wrap(text: string, width = 72): string {
  return text
    .split('\n')
    .map((line) => {
      const rows: string[] = [];
      let row = '';
      for (const word of line.split(' ')) {
        if (row && row.length + 1 + word.length > width) {
          rows.push(row);
          row = word;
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
${mail.body.map(paragraph).join('\n')}
${button}
${mail.notes.map((n) => small(escapeHtml(n))).join('\n')}
</div>
<p style="margin:18px 6px;font-size:14px;line-height:1.5;color:${COLOUR.soft}">${escapeHtml(words.goodbye)}<br>${escapeHtml(words.signature(brand.game))}</p>
<p style="margin:0 6px;font-size:13px;color:${COLOUR.soft}">${escapeHtml(words.questions(brand.supportEmail))}</p>
</div>
</body>
</html>
`;
}
