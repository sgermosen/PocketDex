/**
 * Makes the public web pages from docs/legal: privacy notice, terms, "delete your account" and the others. Both stores
 * ask for their addresses. Caddy shows whatever lies in infra/site.
 *
 *   node infra/pages.mjs            the real pages; refused while a value is missing or a lawyer has not approved a text
 *   node infra/pages.mjs --draft    a preview for yourself and the lawyer: every page says that it is a draft
 *
 * Names and addresses such as {{OPERATOR_NAME}} are read from infra/operator.env, which never goes into git. The first
 * run creates it. docs/legal/README.md, section 3, explains each value.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { cutOff } from '../tools/legal-texts.mjs';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));
const read = (name) => readFileSync(path(name), 'utf8');
const brand = JSON.parse(read('../brand.json'));
const draft = process.argv.includes('--draft');
const problems = [];

// ---------------------------------------------------------------- the texts

const LANGUAGES = { en: '', es: '/es' };
const ADDRESSES = {
  'privacy-notice': () => '/privacy',
  'privacy-for-children': () => '/privacy/pictures',
  'parental-consent': (version) => `/consent/${version}`,
  'terms-of-use': () => '/terms',
  refunds: () => '/refunds',
  'community-rules': () => '/rules',
  'before-the-first-walk': () => '/first-walk',
  'delete-your-account': () => '/delete-account',
};
const texts = Object.keys(LANGUAGES).flatMap((language) =>
  readdirSync(path(`../docs/legal/${language}`))
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const [, head = '', body = ''] =
        /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(read(`../docs/legal/${language}/${name}`)) ?? [];
      const about = Object.fromEntries(head.split('\n').map((line) => line.split(/:\s+/, 2)));
      const address = ADDRESSES[about.document];
      if (!address) throw new Error(`docs/legal/${language}/${name}: infra/pages.mjs does not know this document`);
      // whatever does not say that it is approved is a draft
      if (!/^(APPROVED|APROBADO)/i.test(about.status ?? '') && !draft)
        problems.push(
          `docs/legal/${language}/${name} is a draft. After the approval of the lawyer: "status: APPROVED"`,
        );
      return {
        file: `${language}/${name}`,
        kind: about.document,
        language,
        address: LANGUAGES[language] + address(about.version),
        body,
      };
    }),
);
const addressOf = new Map(texts.map((text) => [text.file, text.address]));

// ---------------------------------------------------------------- names and addresses of the operator

const names = [...new Set(texts.flatMap(({ body }) => [...body.matchAll(/{{([A-Z_]+)}}/g)].map((m) => m[1])))].sort();
if (!existsSync(path('operator.env'))) {
  writeFileSync(
    path('operator.env'),
    `# What each value means: docs/legal/README.md, section 3. Never commit this file. A # needs quotes: OPERATOR_ADDRESS="Calle 5 #12, 68000 Oaxaca"\n${names.map((name) => `${name}=\n`).join('')}`,
  );
  console.log('Created infra/operator.env. Fill it in.');
}
problems.push(...cutOff(read('operator.env')));
const filledIn = Object.entries(parseEnv(read('operator.env'))).filter(([, value]) => value);
const own = {
  WEBSITE: brand.website,
  SUPPORT_EMAIL: brand.supportEmail,
  SOURCE_CODE_URL: brand.repository,
  ...Object.fromEntries(filledIn),
};
const values = { DELETION_URL: `${own.WEBSITE}/delete-account`, ...own };
for (const name of names) {
  if (!values[name]) problems.push(`${name} is empty in infra/operator.env`);
  else if (/example\.(com|org)/.test(values[name])) problems.push(`${name} is still an example: ${values[name]}`);
}
if (problems.length && !draft) {
  console.error(
    `Nothing was written:\n${problems.map((p) => `  - ${p}`).join('\n')}\nPreview: node infra/pages.mjs --draft`,
  );
  process.exit(1);
}

// ---------------------------------------------------------------- Markdown, only as much as these texts use

const safe = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** What a printed page needs: a number stays with its degrees, and dots at the end of a line are a line to write on. */
const forPaper = (text) => text.replace(/(\d) (?=°)/g, '$1\u00a0').replace(/ \.{6}$/gm, ' <span class="write"></span>');
const INLINE =
  /`([^`]+)`|\*\*(.+?)\*\*|(?<![\w*])([*_])(?=\S)(.+?)(?<=\S)\3(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s()]*[^\s().,;:])|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;

function inline(text, language) {
  const link = (href, label) => `<a href="${href}">${label}</a>`;
  return text.replace(INLINE, (_, code, bold, _mark, italic, label, to, web, mail) => {
    if (code) return `<code>${code}</code>`;
    if (bold) return `<strong>${inline(bold, language)}</strong>`;
    if (italic) return `<em>${inline(italic, language)}</em>`;
    if (web) return link(web, web);
    if (mail) return link(`mailto:${mail}`, mail);
    if (!to.endsWith('.md')) return link(to, inline(label, language));
    const address = addressOf.get(to.startsWith('../') ? to.slice(3) : `${language}/${to}`);
    if (!address) throw new Error(`docs/legal/${language}: the link to ${to} leads nowhere`);
    return link(address, inline(label, language));
  });
}

function table(rows, language) {
  const cells = (row, tag) => `<tr>${row.map((cell) => `<${tag}>${inline(cell, language)}</${tag}>`).join('')}</tr>`;
  const [head, , ...body] = rows.map((row) =>
    row
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((cell) => cell.trim()),
  );
  const top = head.some(Boolean) ? `<thead>${cells(head, 'th')}</thead>` : '';
  return `<div class="table"><table>${top}<tbody>${body.map((row) => cells(row, 'td')).join('\n')}</tbody></table></div>`;
}

function html(markdown, language) {
  const filledIn = markdown.replace(/{{([A-Z_]+)}}/g, (all, name) => values[name] || all);
  const blocks = forPaper(safe(filledIn)).split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block.trim().split('\n');
      const first = lines[0];
      const heading = /^(#{1,3}) (.+)$/.exec(first);
      if (heading && lines.length === 1)
        return `<h${heading[1].length}>${inline(heading[2], language)}</h${heading[1].length}>`;
      if (first.startsWith('|')) return table(lines, language);
      const item = /^(?:- |\d+\. )/;
      if (item.test(first)) {
        const items = [];
        for (const line of lines) {
          if (item.test(line)) items.push(line.replace(item, '').replace(/^\[ \] /, '☐ '));
          else if (/^\s/.test(line)) items[items.length - 1] += ` ${line.trim()}`;
          else throw new Error(`docs/legal/${language}: leave an empty line before "${line}"`);
        }
        const tag = first.startsWith('- ') ? 'ul' : 'ol';
        const boxes = items.every((text) => text.startsWith('☐ ')) ? ' class="boxes"' : '';
        return `<${tag}${boxes}>${items.map((text) => `<li>${inline(text, language)}</li>`).join('\n')}</${tag}>`;
      }
      if (/^(#|```|&gt; |!\[|\s)/.test(first))
        throw new Error(`docs/legal/${language}: infra/pages.mjs cannot show "${first}"`);
      return block.trim() && `<p>${inline(lines.join(' '), language)}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

// ---------------------------------------------------------------- pages

const WORDS = {
  en: {
    draft: 'Draft. No lawyer has approved this text yet.',
    other: ['Español', 'es'],
    contact: 'Questions?',
    code: 'Source code',
  },
  es: {
    draft: 'Borrador. Ningún abogado ha aprobado este texto todavía.',
    other: ['English', 'en'],
    contact: '¿Preguntas?',
    code: 'Código fuente',
  },
};
const page = (language, title, content, kind) => `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${draft ? '<meta name="robots" content="noindex">\n' : ''}<title>${title}</title>
<link rel="stylesheet" href="/style.css">
</head>
<body${kind ? ` class="${kind}"` : ''}>
${draft ? `<p class="draft">${WORDS[language].draft}</p>\n` : ''}<header><a href="${LANGUAGES[language] || '/'}">${safe(brand.game)}</a></header>
<main>
${content}
</main>
</body>
</html>
`;
const write = (address, text) => {
  mkdirSync(path(`site${address}`), { recursive: true });
  writeFileSync(path(`site${address}/index.html`), text);
};

rmSync(path('site'), { recursive: true, force: true });
mkdirSync(path('site'));
cpSync(path('pages.css'), path('site/style.css'));
for (const { language, address, body, kind } of texts)
  write(address, page(language, `${/^# (.+)$/m.exec(body)[1]} · ${brand.game}`, html(body, language), kind));
for (const [language, prefix] of Object.entries(LANGUAGES)) {
  const list = texts
    .filter((text) => text.language === language)
    .map(({ address, body }) => `<li><a href="${address}">${/^# (.+)$/m.exec(body)[1]}</a></li>`);
  const { other, contact, code } = WORDS[language];
  write(
    prefix || '/',
    page(
      language,
      brand.game,
      `<h1>${safe(brand.game)}</h1>
<ul>${list.join('\n')}</ul>
<p>${contact} <a href="mailto:${values.SUPPORT_EMAIL}">${values.SUPPORT_EMAIL}</a> · <a href="${values.SOURCE_CODE_URL}">${code}</a> · <a href="${LANGUAGES[other[1]] || '/'}">${other[0]}</a></p>`,
    ),
  );
}
console.log(`${texts.length} texts are in infra/site${draft ? ', marked as drafts' : ''}`);
if (problems.length) console.log(`Before the real pages:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
