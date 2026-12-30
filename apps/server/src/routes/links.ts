/**
 * The web pages behind the links in our mails, for people who read their mail on a computer or have no phone with the
 * game any more. The secret stands behind the # of the address, which browsers never send to a server; the script passes
 * it to the API in a body.
 *
 * Nothing happens by opening a page: mail programs and the filters of companies open every link before the reader does.
 * Before somebody presses a button, the script sends nothing but the question what the link of a second letter is about.
 */

import { PASSWORD_LENGTH } from '@game/core';
import type { FastifyReply } from 'fastify';
import brand from '../../../../brand.json' with { type: 'json' };
import { sha256Hex } from '../lib/crypto.ts';
import type { LinkPurpose } from '../services/accounts.ts';
import type { Area } from './index.ts';
import { LINK_TEXTS, WITHOUT_SCRIPT } from './link-texts.ts';

const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** What somebody has to type on a page. */
const FIELDS: Partial<Record<LinkPurpose, string>> = {
  reset: `type="password" autocomplete="new-password" minlength="${PASSWORD_LENGTH.min}" maxlength="${PASSWORD_LENGTH.max}"`,
  leave: 'type="email" autocomplete="email" maxlength="254"',
};

const page = (kind: LinkPurpose): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${brand.game}</title>
<link rel="stylesheet" href="/link/page.css?${VERSION}">
<script src="/link/page.js?${VERSION}" defer></script>
</head>
<body data-page="${kind}">
<main>
<p class="game">${brand.game}</p>
<h1 tabindex="-1"></h1>
<p id="text" role="status"></p>
<p id="more"></p>
${
  FIELDS[kind]
    ? `<form hidden>
<label for="field"></label>
<input id="field" ${FIELDS[kind]} required>
<button type="submit"></button>
</form>`
    : ''
}
<div id="buttons"></div>
<p id="problem" role="alert"></p>
<noscript><p>${WITHOUT_SCRIPT.en}</p><p lang="es">${WITHOUT_SCRIPT.es}</p></noscript>
</main>
</body>
</html>
`;

/** Where something is decided, both buttons look the same: no answer is the one that we would like better. */
const STYLE = `
:root { color-scheme: light dark; --page: #fdf6e9; --card: #fff; --ink: #3b2f4a; --soft: #6d6080; --accent: #5b3fa8; --bad: #a3263c }
@media (prefers-color-scheme: dark) { :root { --page: #211a2c; --card: #2e2540; --ink: #f6efe2; --soft: #c5bad6; --accent: #7f62d6; --bad: #ffa3b1 } }
body { margin: 0; padding: 24px 16px; background: var(--page); color: var(--ink); font: 18px/1.55 "Trebuchet MS", "Segoe UI", Verdana, sans-serif }
main { max-width: 440px; margin: 8vh auto 0; padding: 28px; border-radius: 22px; background: var(--card); overflow-wrap: break-word }
@media (max-width: 360px) { body { padding: 10px } main { margin-top: 0; padding: 22px 18px } }
.game { margin: 0; color: var(--soft); font-weight: bold }
h1 { margin: 4px 0 16px; font-size: 26px; line-height: 1.25; text-wrap: balance }
h1:focus { outline: 0 }
#text { margin: 0; white-space: pre-line }
#more { margin: 14px 0 0 }
#more:empty { display: none }
a { display: inline-block; padding: 9px 0; color: inherit; font-weight: bold; text-underline-offset: 3px }
label { display: block; margin: 18px 0 6px; font-weight: bold }
input { box-sizing: border-box; width: 100%; padding: 12px 14px; border: 2px solid var(--soft); border-radius: 12px; background: transparent; color: inherit; font: inherit }
button { display: block; box-sizing: border-box; width: 100%; margin-top: 14px; padding: 13px 20px; border: 0; border-radius: 27px; background: var(--accent); color: #fff; font: inherit; font-weight: bold; line-height: 1.4; text-wrap: balance; cursor: pointer }
/* the second tap of somebody who taps everything twice comes while the next buttons still wait, and it marks no word in blue */
main:has(:disabled) { -webkit-user-select: none; user-select: none }
#buttons { margin-top: 26px }
#buttons:empty, #problem:empty { display: none }
.waiting button { opacity: .5 }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px }
#problem { margin: 18px 0 0; color: var(--bad) }
`;

const SCRIPT = `
const TEXTS = ${JSON.stringify(LINK_TEXTS)};
const language = navigator.language.startsWith('es') ? 'es' : 'en';
const words = TEXTS[language];
const kind = document.body.dataset.page;
const [main, heading, text, more, form, buttons, problem] = ['main', 'h1', '#text', '#more', 'form', '#buttons', '#problem'].map((one) => document.querySelector(one));
// behind the secret of somebody who was invited stands one more word, see accounts.ts
const [secret, invited] = location.hash.slice(1).split('.');
// the secret must not stay in the history of a shared computer: from here on only this script knows it
history.replaceState(null, '', location.pathname);
// somebody copies the link of another letter into the same page
addEventListener('hashchange', () => location.reload());
document.documentElement.lang = language;

const fill = (sentence, values) => sentence.replace(/{(\\w+)}/g, (_, name) => values[name]);
const dayOf = (at) => new Date(at).toLocaleDateString(language, { dateStyle: 'long' });

let steps = 0;
/** Everything that stands on the page. choices: what can be pressed, each with what it does. link: words and address. */
function show({ title, text: sentence, field = false, link, choices = [] }) {
  heading.textContent = title;
  text.textContent = sentence;
  problem.textContent = '';
  const anchor = document.createElement('a');
  // in a page of its own: whoever comes back to this one with the button of the browser finds it without its secret
  if (link) [anchor.textContent, anchor.href, anchor.target, anchor.rel] = [...link, '_blank', 'noopener'];
  more.replaceChildren(...(link ? [anchor] : []));
  document.title = title + ' · ' + ${JSON.stringify(brand.game)};
  if (form) form.hidden = !field;
  buttons.replaceChildren(...choices.map(([label, press]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => { if (!waiting) press(); });
    // many people tap everything twice, and the second tap is no answer to a question that they have not read yet
    button.disabled = true;
    setTimeout(() => { button.disabled = false; }, 600);
    return button;
  }));
  // a screen reader goes on from here. It has read the first step by itself
  if (steps++) heading.focus();
}

let waiting = false;
/** One request at a time. Comes back with the answer, or with the word for what went wrong. */
async function send(path, body) {
  waiting = true;
  main.className = 'waiting';
  problem.textContent = '';
  try {
    const reply = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout?.(20000),
    });
    const answer = await reply.json().catch(() => ({}));
    return reply.ok ? { answer } : { error: answer.error || 'internal' };
  } catch {
    return { error: 'offline' };
  } finally {
    waiting = false;
    main.className = '';
  }
}
/** Too old or used. A link that a mail program has cut off is not even a token. */
const isDead = (error) => error === 'token' || error === 'invalid';
const reason = (error, own = {}) => own[error] || words[error === 'slowDown' ? 'slow' : 'problem'];
const say = (error, own) => { problem.textContent = reason(error, own); };
const end = (title) => show({ title, text: words.close });

const pages = {
  verify({ invited: family, done, ...own }) {
    const { title, text, button } = invited ? family : own;
    if (!secret) return show({ title, text: words.again });
    const confirm = async () => {
      const { error } = await send('/v1/auth/verify-email', { token: secret });
      if (!error) show(done);
      else if (isDead(error)) show(words.old);
      else say(error);
    };
    show({ title, text, choices: [[button, confirm]] });
  },

  reset({ title, intro, introInvited, done }) {
    if (!secret) return show({ title, text: words.again });
    show({ title, text: invited ? introInvited : intro, field: true });
    return async (password) => {
      const { error } = await send('/v1/auth/reset', { token: secret, password });
      if (!error) show(done);
      else if (isDead(error)) show(words.old);
      else say(error, { weakPassword: words.weak });
    };
  },

  async consent({ title, from, read, thanks, renewed, sure, kept, done, old, closed }) {
    if (!secret) return show({ title, text: words.again });
    show({ title, text: words.wait });
    const { error, answer } = await send('/v1/auth/consent', { token: secret });
    const gone = () => show({ title: words.old.title, text: old });
    if (isDead(error)) return gone();
    if (error === 'suspended') return show({ title, text: closed });
    if (error) return show({ title, text: reason(error), choices: [[words.retry, () => pages.consent(words.consent)]] });
    const names = { nickname: answer.nickname, date: dayOf(answer.at) };
    const filled = (step) => ({ title: fill(step.title, names), text: fill(step.text, names) });
    const decide = async (path, more, then) => {
      const { error } = await send('/v1/auth/consent/' + path, { token: secret, ...more });
      if (!error) then();
      else if (isDead(error)) gone();
      else say(error, { suspended: closed });
    };
    const erase = () => decide('take-back', {}, () => end(done));
    const renew = () => decide('renew', { version: answer.version }, () => show(filled(renewed)));
    const ask = () => show({ ...filled(sure), choices: [[sure.keep, () => end(kept)], [sure.erase, erase]] });
    const first = from[answer.from];
    const isAsked = answer.from === 'nobody';
    show({
      ...filled(first),
      link: isAsked && [read, ${JSON.stringify(brand.website)} + (language === 'es' ? '/es' : '') + '/consent/' + answer.version],
      choices: [[fill(first.fine, names), isAsked ? renew : () => end(thanks)], [first.takeBack, ask]],
    });
  },

  leave({ title, intro, sure, kept, done, sent, old, wrong, slow }) {
    const erase = async () => {
      const { error, answer } = await send('/v1/auth/leave', { token: secret });
      if (!error) show({ title: fill(done.title, { date: dayOf(answer.deleteAfter) }), text: done.text });
      else if (isDead(error)) show({ title: words.old.title, text: old, field: true });
      else say(error);
    };
    if (secret) show({ ...sure, choices: [[sure.keep, () => show(kept)], [sure.erase, erase]] });
    else show({ title, text: intro, field: true });
    return async (email) => {
      const { error } = await send('/v1/auth/leave-link', { email });
      if (error) say(error, { invalid: wrong, slowDown: slow });
      else show(sent);
    };
  },
};

const field = form?.querySelector('input');
/** In the words of the page, not of the browser. */
const isWrong = (event) => { event.preventDefault(); problem.textContent = words[kind].wrong; field.focus(); };
if (form) {
  form.querySelector('label').textContent = words[kind].label;
  form.querySelector('button').textContent = words[kind].button;
  field.addEventListener('invalid', isWrong);
}
const typed = pages[kind](words[kind]);
form?.addEventListener('submit', (event) => {
  // a browser counts the letters that somebody types, but not those of a password manager
  if (field.value.length < field.minLength) return isWrong(event);
  event.preventDefault();
  if (!waiting) typed(field.value);
});
`;

/** A page never meets the script or the style of another version of the server in the memory of a browser. */
const VERSION = sha256Hex(SCRIPT + STYLE).slice(0, 12);

export const linkPages: Area = ({ app }) => {
  const send = (type: string, text: string, cache: string) => (_: unknown, reply: FastifyReply) =>
    reply
      .type(`${type}; charset=utf-8`)
      .header('content-security-policy', POLICY)
      .header('cache-control', cache)
      .send(text);
  for (const kind of ['verify', 'reset', 'consent', 'leave'] as const)
    app.get(`/link/${kind}`, send('text/html', page(kind), 'no-store'));
  app.get('/link/page.js', send('text/javascript', SCRIPT, 'public, max-age=300'));
  app.get('/link/page.css', send('text/css', STYLE, 'public, max-age=300'));
};
