import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { createTransport } from 'nodemailer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Mail } from '../../src/adapters.ts';
import {
  approvalMail,
  childDeletedMail,
  consentMail,
  createMailer,
  deletionMail,
  leaveMail,
  nameFor,
  resetPasswordMail,
  verifyEmailMail,
} from '../../src/mail/index.ts';
import { mailDay } from '../../src/mail/texts.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import { startMailCatcher } from './mail-catcher.ts';

const LINK = 'https://play.example/account#token=abc_DEF-123&x=1';
const version = CONSENT_VERSIONS[0];
const all = (locale?: string): Record<string, Mail> => {
  const who = { to: 'parent@example.com', ...(locale ? { locale } : {}) };
  const yes = { link: LINK, at: Date.UTC(2027, 0, 7), nickname: 'Brave Otter', version };
  return {
    verify: verifyEmailMail(who, { link: LINK, hours: 48 }),
    verifyInvited: verifyEmailMail(who, { link: LINK, hours: 48, invited: true }),
    reset: resetPasswordMail(who, { link: LINK, minutes: 30 }),
    resetInvited: resetPasswordMail(who, { link: LINK, minutes: 30, invited: true }),
    friend: approvalMail(who, { nickname: 'BraveOtter', kind: 'friend', link: LINK }),
    trade: approvalMail(who, { nickname: 'BraveOtter', kind: 'trade' }),
    consent: consentMail(who, { ...yes, yours: true }),
    consentOfAnother: consentMail(who, { ...yes, yours: false }),
    consentMeanwhile: consentMail(who, { ...yes, yours: false, stillThere: true }),
    childDeleted: childDeletedMail(who, yes),
    leave: leaveMail(who, { link: LINK, hours: 24 }),
    deletion: deletionMail(who, { deleteAfter: Date.UTC(2027, 0, 7), link: LINK }),
  };
};

describe('the words of our mails', () => {
  it.each(['en', 'es'])('are complete in "%s"', (language) => {
    for (const [name, mail] of Object.entries(all(language))) {
      expect(mail.to).toBe('parent@example.com');
      expect(`${mail.subject}${mail.text}${mail.html}`, name).not.toMatch(/undefined|\[object|\$\{|NaN/);
      expect(mail.html).toContain(`<html lang="${language}">`);
      const hasLink = !['trade', 'childDeleted'].includes(name);
      expect(mail.text.includes(LINK), name).toBe(hasLink);
      expect(mail.html!.includes(`href="${LINK.replace('&', '&amp;')}"`), name).toBe(hasLink);
      // no pictures, no trackers, no other address than the one that we were given
      expect(mail.html).not.toMatch(/<img|<link|<script|url\(|@import/i);
      const addresses = [...mail.html!.matchAll(/https?:\/\/[^\s"<]+/g)].map(([a]) => a.replace('&amp;', '&'));
      const more = /^verify/.test(name) ? 'privacy' : /^consent/.test(name) ? `consent/${version}` : undefined;
      const document = `${brand.website}${language === 'es' ? '/es' : ''}/${more}`;
      expect(new Set(addresses), name).toEqual(new Set([...(more ? [document] : []), ...(hasLink ? [LINK] : [])]));
      for (const line of mail.text.split('\n')) expect(line.length).toBeLessThanOrEqual(72);
    }
  });

  /** Without the breaks of the lines. */
  const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

  /** The words that the lawyer checks: one of the texts in parental-consent.md. */
  const legal = (language: string, number: number): string => {
    const path = `../../../../docs/legal/${language}/parental-consent.md`;
    const parts = readFileSync(new URL(path, import.meta.url), 'utf8').split(/^## /m);
    return parts.find((part) => new RegExp(`^(Text|Texto) ${number}\\b`).test(part))!;
  };
  /** A paragraph that is not for everybody begins with a note for us: "*Only for somebody who was invited:* ...". */
  const NOT_FOR_ALL = /^\*[^*]+:\* (.+)$/;

  it.each(['en', 'es'])('tell parents everything before they say yes (%s)', (language) => {
    const first = flat(legal(language, 1));
    const who = { to: 'a@example.com', locale: language };
    const facts = { link: LINK, hours: 72, forgetAfterDays: 14, operator: 'Example Games, Mill Lane 1, 555 0100' };
    const { subject, text, html } = verifyEmailMail(who, facts);
    expect(first).toContain(subject);
    const said = flat(text);
    const items = [...text.matchAll(/^- .*?(?=\n\n)/gms)].map(([item]) => flat(item));
    expect(items).toHaveLength(4);
    for (const item of items) {
      const [label, ...rest] = item.slice(2).split(': ');
      expect(first).toContain(`**${label}:** ${rest.join(': ')}`);
      expect(html).toContain(`<b>${label}:</b>`);
    }
    expect(first).toContain(said.match(/(?:Before you can add|Antes de añadir).*?(?= - )/)![0]);
    expect(first).toContain(/(If you do nothing|Si no haces nada)[^.]*\./.exec(said)![0]);
    expect(said).toContain(facts.operator);
    // where nobody has to confirm an address, or has said who runs the game, the mail does not claim it
    const now = verifyEmailMail(who, { link: LINK, hours: 72 }).text;
    expect(now).not.toMatch(/If you do nothing|Si no haces nada|undefined/);
    expect(now).toMatch(/did not make an account|No creaste ninguna cuenta/i);
  });

  it.each([
    ['ask a day later whether it was really the parent', 3, { yours: true }, 7],
    ['ask the other grown-up when the one who said yes has left', 4, { yours: false }, 8],
    ['ask the other grown-up when that one cannot decide', 4, { yours: false, stillThere: true }, 8],
  ])('%s, in the words of the document', (_, number, whose, length) => {
    for (const language of ['en', 'es']) {
      const who = { to: 'a@example.com', locale: language };
      const [at, operator] = [Date.UTC(2027, 0, 7), 'Example Games, Mill Lane 1, 555 0100, hello@example.com'];
      const letter = consentMail(who, { link: LINK, at, nickname: 'Brave Otter', version, operator, ...whose });
      const [subject, ...parts] = legal(language, number)
        .replaceAll('{nickname}', nameFor(who, 'Brave Otter'))
        .replaceAll('{date}', mailDay(at, who))
        .replaceAll('{link}', LINK)
        .replaceAll('{{WEBSITE}}', brand.website)
        .replace(/\{\{OPERATOR_NAME\}\}.*\{\{PRIVACY_EMAIL\}\}/, operator)
        .replace(/\*\*(?:Button|Botón): (.*?)\*\* →/, '$1:')
        .replaceAll('**', '')
        .split(/\n\n|\n(?=- )/)
        .slice(1)
        .map(flat)
        .filter((part) => part && !/^\*[^*]+\*$/.test(part));
      const document = parts.flatMap((part, i) => {
        if (NOT_FOR_ALL.test(part)) return [];
        const instead = NOT_FOR_ALL.exec(parts[i + 1] ?? '')?.[1];
        return instead && 'stillThere' in whose ? [instead] : [part];
      });
      expect(subject).toBe(`${language === 'en' ? 'Subject' : 'Asunto'}: ${letter.subject}`);
      // nothing is missing, and up to the name of the sender nothing else is said
      expect(document).toHaveLength(length);
      for (const part of document) expect(flat(letter.text)).toContain(part);
      const said = letter.text.slice(0, letter.text.indexOf('hello@example.com')).split('\n\n').map(flat);
      for (const part of said) expect(document.join('\n')).toContain(part);
    }
  });

  it.each(['en', 'es'])(
    'never say that a yes was the one of the reader when somebody else had said it (%s)',
    (language) => {
      const { consentOfAnother, consentMeanwhile } = all(language);
      for (const { subject, text } of [consentOfAnother!, consentMeanwhile!])
        expect(`${subject} ${text}`).not.toMatch(
          /(your|my) yes|(tu|mi) sí|you (said|allowed|agreed)|dijiste|permitiste|aceptaste/i,
        );
      // somebody who is paused for a while has not left, and nobody reads why the question comes to them
      expect(flat(consentOfAnother!.text)).toMatch(/has left your family|ya no está en tu familia/);
      expect(flat(consentMeanwhile!.text)).not.toMatch(/left|ya no|paus|danger|peligro/i);
    },
  );

  it.each(['en', 'es'])(
    'warn whoever was invited before the address is confirmed, and nobody else (%s)',
    (language) => {
      const { verify, verifyInvited, reset, resetInvited } = all(language);
      const paragraphs = legal(language, 1).split('\n\n').map(flat);
      const [warning] = paragraphs.flatMap((part) => NOT_FOR_ALL.exec(part)?.[1] ?? []);
      expect(warning).toMatch(/family that is already here|familia que ya existe/);
      for (const mail of [verifyInvited, resetInvited]) expect(flat(mail!.text)).toContain(warning);
      for (const mail of [verify, reset]) expect(flat(mail!.text)).not.toContain(warning);
      // the button says to what
      expect(flat(verifyInvited!.text)).toMatch(/I know this family: http|conozco a esta familia: http/);
    },
  );

  it('follow the language of the family', () => {
    expect(all('es-MX').reset!.subject).toBe('Elige una contraseña nueva');
    for (const locale of [undefined, 'en-GB', 'de-DE', 'est', '']) {
      expect(all(locale).reset!.subject).toBe('Choose a new password');
    }
    expect(all('en').deletion!.subject).toContain('January 7, 2027');
    expect(all('es').deletion!.subject).toContain('7 de enero de 2027');
  });

  it('call a child as the parent reads its name in the game', () => {
    const asks = (locale: string): Mail =>
      approvalMail({ to: 'a@example.com', locale }, { nickname: 'Brave Lantern', kind: 'trade' });
    for (const part of ['subject', 'text', 'html'] as const) {
      expect(asks('es-MX')[part], part).toContain('Farol Valiente');
      expect(asks('es-MX')[part], part).not.toContain('Brave Lantern');
      expect(asks('en')[part], part).toContain('Brave Lantern');
    }
  });

  it('never let a name or a link change the mail', () => {
    const nickname = '<b onclick="x()">Eve & \'Bob\'</b>';
    const mail = approvalMail({ to: 'a@example.com' }, { nickname, kind: 'friend' });
    expect(mail.html).not.toContain('<b ');
    expect(mail.html).toContain('&lt;b onclick=&quot;x()&quot;&gt;Eve &amp; &#39;Bob&#39;&lt;/b&gt;');
    for (const link of ['javascript:alert(1)', 'https://a.example/"><script>', 'https://a.example/ b', '']) {
      expect(() => verifyEmailMail({ to: 'a@example.com' }, { link, hours: 1 })).toThrow('web address');
    }
  });
});

describe('the mail server', () => {
  const settings = (port: number, more = {}) => ({
    mail: {
      provider: 'smtp' as const,
      from: 'Mirabrilla <hello@example.com>',
      outboxDir: '/nowhere',
      smtp: { host: '127.0.0.1', port, secure: false, ...more },
    },
  });

  it('gets the mail in both forms', async () => {
    const catcher = await startMailCatcher();
    try {
      const mailer = createMailer(settings(catcher.port, { user: 'game', password: 'secret' }));
      await mailer.send(all('es').verify!);
      await mailer.send({ to: 'second@example.com', subject: 'Plain', text: 'Only text' });
      expect(catcher.mails.map((m) => [m.from, m.to, m.login])).toEqual([
        ['hello@example.com', ['parent@example.com'], 'game secret'],
        ['hello@example.com', ['second@example.com'], 'game secret'],
      ]);
      const [first, second] = catcher.mails;
      expect(first!.raw).toMatch(/^From: Mirabrilla <hello@example\.com>$/m);
      expect(first!.raw).toMatch(/^Auto-Submitted: auto-generated$/m);
      expect(first!.raw).toMatch(/^Content-Type: multipart\/alternative;/m);
      expect(first!.raw).toContain('Content-Type: text/plain; charset=utf-8');
      expect(first!.raw).toContain('Content-Type: text/html; charset=utf-8');
      expect(first!.raw).toMatch(/^Subject: =\?UTF-8\?/m);
      expect(second!.raw).toMatch(/^Subject: Plain$/m);
      expect(second!.raw).not.toContain('text/html');
      // an idle connection would hold up the shutdown of the server
      await expect.poll(() => catcher.openConnections()).toBe(0);
    } finally {
      await catcher.close();
    }
  });

  it('may refuse a mail, which is an error for the queue', async () => {
    const catcher = await startMailCatcher();
    try {
      const mailer = createMailer(settings(catcher.port));
      catcher.refuseNext('550 no such mailbox');
      await expect(mailer.send(all().reset!)).rejects.toThrow('550');
      await mailer.send(all().reset!);
      expect(catcher.mails).toHaveLength(1);
    } finally {
      await catcher.close();
    }
    await expect(createMailer(settings(catcher.port)).send(all().reset!)).rejects.toThrow();
  });

  it('must encrypt unless it runs on the same machine or in the same container network', () => {
    const encrypted = (host: string, secure = false): unknown => {
      let options: { requireTLS?: boolean; secure?: boolean } = {};
      const capture = ((o: object) => {
        options = o;
        return {};
      }) as unknown as typeof createTransport;
      createMailer(settings(587, { host, secure }), { createTransport: capture });
      return options.requireTLS || options.secure;
    };
    for (const host of ['smtp.example.com', 'mail.internal.example', '10.0.0.4'])
      expect(encrypted(host), host).toBe(true);
    expect(encrypted('smtp.example.com', true)).toBe(true);
    for (const host of ['localhost', 'mailpit', '127.0.0.1', '::1']) expect(encrypted(host), host).toBe(false);
  });

  it('must be configured', () => {
    const { smtp: _, ...mail } = settings(25).mail;
    expect(() => createMailer({ mail })).toThrow('SMTP_URL');
  });
});

describe('the outbox of developers', () => {
  let folder: string;
  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'outbox-'));
  });
  afterEach(() => rm(folder, { recursive: true, force: true }));
  const printed: string[] = [];
  const mailer = (env?: string) =>
    createMailer(
      {
        mail: { provider: 'console', from: 'Game <game@example.com>', outboxDir: join(folder, 'mail') },
        ...(env ? { env } : {}),
      },
      { now: () => Date.UTC(2026, 11, 24, 10, 5), ...(env ? {} : { print: (text: string) => printed.push(text) }) },
    );

  it('keeps every mail as one readable file', async () => {
    const outbox = mailer();
    const mail = all('es').reset!;
    await Promise.all([outbox.send(mail), outbox.send(mail)]);
    const files = (await readdir(join(folder, 'mail'))).sort();
    expect(files).toEqual([
      '2026-12-24T10-05-00-000Z-0001-elige-una-contrasena-nueva.txt',
      '2026-12-24T10-05-00-000Z-0002-elige-una-contrasena-nueva.txt',
    ]);
    const path = join(folder, 'mail', files[0]!);
    expect(await readFile(path, 'utf8')).toBe(
      `To: parent@example.com\nFrom: Game <game@example.com>\nDate: 2026-12-24T10:05:00.000Z\nSubject: ${mail.subject}\n\n${mail.text}`,
    );
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    // both are written at the same time, so either of them may be told first
    expect(printed.toSorted()[0]).toContain(path);
  });

  it('stays inside of its folder, whatever the subject says', async () => {
    await mailer('test').send({ to: 'a@example.com', subject: '../../etc/passwd ñandú ✨', text: 'x' });
    expect(await readdir(join(folder, 'mail'))).toEqual(['2026-12-24T10-05-00-000Z-0001-etcpasswd-nandu.txt']);
  });

  it('refuses lists of addresses and hidden headers', async () => {
    const mail = all().reset!;
    for (const to of [
      'a@example.com, b@example.com',
      'a@example.com\nBcc: b@example.com',
      'Name <a@example.com>',
      'nobody',
      '',
    ]) {
      await expect(mailer().send({ ...mail, to })).rejects.toThrow('Not a single email address');
    }
    await expect(mailer().send({ ...mail, subject: 'Hi\r\nBcc: b@example.com' })).rejects.toThrow('one line');
  });
});
