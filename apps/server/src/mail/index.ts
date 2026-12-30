/** Sends mail through SMTP. During development nothing leaves the machine: every mail becomes a file in the outbox. */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createTransport } from 'nodemailer';
import type { Mail, Mailer } from '../adapters.ts';

export interface SmtpOptions {
  host: string;
  port: number;
  /** true: TLS from the first byte (port 465). false: STARTTLS (port 587). */
  secure: boolean;
  user?: string;
  password?: string;
}

/** A part of the server configuration. */
export interface MailOptions {
  mail: { provider: 'console' | 'smtp'; from: string; outboxDir: string; smtp?: SmtpOptions };
  /** 'test' keeps the terminal quiet. */
  env?: string;
}

/** Replaced in tests. */
export interface MailTools {
  print?: (text: string) => void;
  now?: () => number;
  createTransport?: typeof createTransport;
}

export function createMailer(options: MailOptions, tools: MailTools = {}): Mailer {
  const { provider, from, outboxDir, smtp } = options.mail;
  const send = provider === 'smtp' ? overSmtp(smtp, from, tools) : intoOutbox(outboxDir, from, options.env, tools);
  return {
    async send(mail) {
      // one address per mail: a list would let somebody read the links of somebody else
      if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+$/.test(mail.to)) throw new Error('Not a single email address');
      if (/[\r\n]/.test(mail.subject)) throw new Error('A mail subject must be one line');
      await send(mail);
    },
  };
}

function overSmtp(smtp: SmtpOptions | undefined, from: string, tools: MailTools): (mail: Mail) => Promise<void> {
  if (!smtp) throw new Error('Mail is switched to SMTP, but no server is configured (SMTP_URL)');
  // one connection per mail: mails are rare, and an idle connection would hold up the shutdown of the server
  const transport = (tools.createTransport ?? createTransport)({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    requireTLS: !smtp.secure && !isPrivateHost(smtp.host),
    ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.password ?? '' } } : {}),
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return async (mail) => {
    await transport.sendMail({
      from,
      to: { name: '', address: mail.to },
      subject: mail.subject,
      text: mail.text,
      ...(mail.html ? { html: mail.html } : {}),
      // tells mail servers not to answer with holiday messages
      headers: { 'Auto-Submitted': 'auto-generated' },
    });
  };
}

/** Mail catchers on the same machine or in the same container network do not speak TLS; everything else must. */
function isPrivateHost(host: string): boolean {
  return !host.includes('.') || host.startsWith('127.') || host === '[::1]' || host === '::1';
}

function intoOutbox(
  folder: string,
  from: string,
  env: string | undefined,
  tools: MailTools,
): (mail: Mail) => Promise<void> {
  const now = tools.now ?? Date.now;
  const print = tools.print ?? (env === 'test' ? () => {} : (text: string) => process.stdout.write(`${text}\n`));
  let count = 0;
  return async (mail) => {
    const date = new Date(now()).toISOString();
    const text = `To: ${mail.to}\nFrom: ${from}\nDate: ${date}\nSubject: ${mail.subject}\n\n${mail.text}`;
    count++;
    const name = `${date.replace(/[:.]/g, '-')}-${String(count).padStart(4, '0')}-${fileName(mail.subject)}.txt`;
    await mkdir(folder, { recursive: true });
    // only the developer may read it: mails contain links that log somebody in
    await writeFile(join(folder, name), text, { mode: 0o600 });
    print(`Mail for ${mail.to}: ${mail.subject}\n  ${join(folder, name)}`);
  };
}

const fileName = (subject: string): string =>
  subject
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/ +/g, '-')
    .slice(0, 50);

export {
  approvalMail,
  childDeletedMail,
  consentMail,
  deletionMail,
  leaveMail,
  nameFor,
  resetPasswordMail,
  verifyEmailMail,
} from './templates.ts';
