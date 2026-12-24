/**
 * The web pages behind the links in our mails, for people who read their mail on a computer. The token stands behind
 * the # of the address, which browsers never send to a server; the script passes it to the API in a body.
 */

import { PASSWORD_LENGTH } from '@game/core';
import type { FastifyReply } from 'fastify';
import brand from '../../../../brand.json' with { type: 'json' };
import type { Area } from './index.ts';
import { LINK_TEXTS } from './link-texts.ts';

const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const page = (kind: 'verify' | 'reset'): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${brand.game}</title>
<link rel="stylesheet" href="/link/page.css">
<script src="/link/page.js" defer></script>
</head>
<body data-page="${kind}">
<main>
<p class="game">${brand.game}</p>
<h1></h1>
<p id="text" role="status"></p>
${
  kind === 'reset'
    ? `<form hidden>
<label for="password"></label>
<input id="password" type="password" autocomplete="new-password" minlength="${PASSWORD_LENGTH.min}" maxlength="${PASSWORD_LENGTH.max}" required>
<button type="submit"></button>
<p id="problem" role="alert"></p>
</form>`
    : ''
}
<noscript>This page needs JavaScript.</noscript>
</main>
</body>
</html>
`;

const STYLE = `
:root { color-scheme: light dark; --page: #fdf6e9; --card: #fff; --ink: #3b2f4a; --soft: #6d6080; --accent: #5b3fa8; --bad: #a3263c }
@media (prefers-color-scheme: dark) { :root { --page: #211a2c; --card: #2e2540; --ink: #f6efe2; --soft: #c5bad6; --accent: #7f62d6; --bad: #ffa3b1 } }
body { margin: 0; padding: 24px 16px; background: var(--page); color: var(--ink); font: 18px/1.55 "Trebuchet MS", "Segoe UI", Verdana, sans-serif }
main { max-width: 440px; margin: 8vh auto 0; padding: 28px; border-radius: 22px; background: var(--card) }
.game { margin: 0; color: var(--soft); font-weight: bold }
h1 { margin: 4px 0 16px; font-size: 26px; line-height: 1.25 }
label { display: block; margin: 18px 0 6px; font-weight: bold }
input { box-sizing: border-box; width: 100%; padding: 12px 14px; border: 2px solid var(--soft); border-radius: 12px; background: transparent; color: inherit; font: inherit }
button { margin-top: 18px; padding: 13px 26px; border: 0; border-radius: 999px; background: var(--accent); color: #fff; font: inherit; font-weight: bold; cursor: pointer }
button:disabled { opacity: .5 }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px }
#problem { color: var(--bad) }
`;

const SCRIPT = `
const TEXTS = ${JSON.stringify(LINK_TEXTS)};
const language = navigator.language.startsWith('es') ? 'es' : 'en';
const words = TEXTS[language];
const kind = document.body.dataset.page;
const text = document.getElementById('text');
const token = location.hash.slice(1);
// the token must not stay in the history of a shared computer
history.replaceState(null, '', location.pathname);
document.documentElement.lang = language;
document.querySelector('h1').textContent = words[kind].title;

async function send(path, body) {
  const reply = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return reply.ok ? null : (await reply.json().catch(() => ({}))).error || 'internal';
}
const finished = () => { text.textContent = words[kind].done + ' ' + words[kind].next; };

if (!token) text.textContent = words.token;
else if (kind === 'verify') {
  text.textContent = words.verify.wait;
  send('/v1/auth/verify-email', { token }).then(
    (error) => { if (error) text.textContent = error === 'token' ? words.token : words.problem; else finished(); },
    () => { text.textContent = words.problem; },
  );
} else {
  const form = document.querySelector('form');
  const input = document.getElementById('password');
  const button = form.querySelector('button');
  const problem = document.getElementById('problem');
  text.textContent = words.reset.intro;
  form.querySelector('label').textContent = words.reset.label;
  button.textContent = words.reset.button;
  form.hidden = false;
  input.addEventListener('invalid', (event) => { event.preventDefault(); problem.textContent = words.reset.short; });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    problem.textContent = '';
    const error = await send('/v1/auth/reset', { token, password: input.value }).catch(() => 'offline');
    button.disabled = false;
    if (error === 'weakPassword') problem.textContent = words.weak;
    else if (error === 'token') { form.hidden = true; text.textContent = words.token; }
    else if (error) problem.textContent = words.problem;
    else { form.hidden = true; finished(); }
  });
}
`;

export const linkPages: Area = ({ app }) => {
  const send = (type: string, text: string, cache: string) => (_: unknown, reply: FastifyReply) =>
    reply
      .type(`${type}; charset=utf-8`)
      .header('content-security-policy', POLICY)
      .header('cache-control', cache)
      .send(text);
  app.get('/link/verify', send('text/html', page('verify'), 'no-store'));
  app.get('/link/reset', send('text/html', page('reset'), 'no-store'));
  app.get('/link/page.js', send('text/javascript', SCRIPT, 'public, max-age=300'));
  app.get('/link/page.css', send('text/css', STYLE, 'public, max-age=300'));
};
