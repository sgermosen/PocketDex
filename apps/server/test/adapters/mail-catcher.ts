/** A mail server that speaks just enough SMTP for a test and keeps everything it hears. */
import type { AddressInfo, Socket } from 'node:net';
import { createServer } from 'node:net';

export interface CaughtMail {
  from: string;
  to: string[];
  login?: string;
  /** Headers and body as they were sent. */
  raw: string;
}

export interface MailCatcher {
  port: number;
  mails: CaughtMail[];
  /** The next recipient gets this answer instead of a yes. */
  refuseNext(answer: string): void;
  openConnections(): number;
  close(): Promise<void>;
}

export async function startMailCatcher(): Promise<MailCatcher> {
  const mails: CaughtMail[] = [];
  const sockets = new Set<Socket>();
  let refusal: string | undefined;
  const server = createServer((socket) => {
    let mail: CaughtMail = { from: '', to: [], raw: '' };
    let login: string | undefined;
    let rest = '';
    let isData = false;
    const say = (line: string): void => void socket.write(`${line}\r\n`);
    const hear = (line: string): void => {
      const [, verb = '', argument = ''] = /^(\S+)\s*(.*)$/.exec(line) ?? [];
      switch (verb.toUpperCase()) {
        case 'EHLO':
          say('250-catcher');
          return say('250 AUTH PLAIN');
        case 'AUTH':
          login = Buffer.from(argument.split(' ')[1] ?? '', 'base64')
            .toString()
            .replaceAll('\0', ' ')
            .trim();
          return say('235 welcome');
        case 'MAIL':
          mail = { from: /<(.*?)>/.exec(argument)?.[1] ?? '', to: [], raw: '', ...(login ? { login } : {}) };
          return say('250 ok');
        case 'RCPT': {
          const answer = refusal ?? '250 ok';
          refusal = undefined;
          if (answer.startsWith('250')) mail.to.push(/<(.*?)>/.exec(argument)?.[1] ?? '');
          return say(answer);
        }
        case 'DATA':
          isData = true;
          return say('354 go on');
        case 'QUIT':
          say('221 bye');
          return void socket.end();
        default:
          return say('250 ok');
      }
    };
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.on('data', (chunk) => {
      rest += chunk.toString('utf8');
      for (let end = rest.indexOf('\r\n'); end >= 0; end = rest.indexOf('\r\n')) {
        const line = rest.slice(0, end);
        rest = rest.slice(end + 2);
        if (!isData) hear(line);
        else if (line === '.') {
          isData = false;
          mails.push(mail);
          say('250 thank you');
        } else mail.raw += `${line.replace(/^\./, '')}\n`;
      }
    });
    say('220 catcher');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    port: (server.address() as AddressInfo).port,
    mails,
    refuseNext: (answer) => {
      refusal = answer;
    },
    openConnections: () => sockets.size,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}
