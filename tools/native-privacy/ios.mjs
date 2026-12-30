/** What a finished iPhone app asks for, what it contains, and what it tells Apple about itself. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CONFIGURATION, decided, leftovers, TAKE_IT_OUT, unread } from './shared.mjs';

const SCRIPT = 'main.jsbundle';
/** Ours lies on top, those of the libraries in their own folders. */
const MANIFEST = 'PrivacyInfo.xcprivacy';
const TEXTS = /^([\w-]+)\.lproj\/InfoPlist\.strings$/;
/** Not all of them begin with NS (NFC does not), nor end with this word (the exact position for a moment). */
const QUESTION = /UsageDescription/;

/** The questions of the system. texts: language → what the app says. ours: language → the lines of apps/mobile/plugins/texts. */
function questionProblems(plist, texts, ours, rules) {
  const problems = [];
  const known = { ...rules.usageDescriptions, ...rules.neverAsked };
  for (const key of Object.keys(plist))
    if (QUESTION.test(key) && !(key in known))
      problems.push(`asks for ${key}: a library brings it along, take it out in ${CONFIGURATION}`);
  for (const key of Object.keys(known)) {
    const text = plist[key];
    // a library with its own text would replace our "never"
    if (key in rules.neverAsked && text && !/\bnever\b/.test(text))
      problems.push(`asks for ${key}, and nobody has decided on it: its text has to say that the game never does`);
    // so nobody has to write down a second time which line belongs to which question
    const line = Object.keys(ours.en).find((name) => ours.en[name] === text);
    if (!line) {
      problems.push(
        `explains ${key} with ${JSON.stringify(text ?? '')} and not with one of our texts: infoPlistTexts in ${CONFIGURATION}`,
      );
      continue;
    }
    for (const [language, lines] of Object.entries(ours))
      if (texts[language]?.[key] !== lines[line])
        problems.push(
          `asks for ${key} without our text in the language "${language}": "${line}" in apps/mobile/plugins/texts/${language}.json has not arrived in ${language}.lproj`,
        );
  }
  return problems;
}

const kindsIn = (manifest) =>
  (manifest.NSPrivacyCollectedDataTypes ?? []).map((type) =>
    String(type.NSPrivacyCollectedDataType).replace('NSPrivacyCollectedDataType', ''),
  );

/** manifests: place in the app → what it says. Apple puts all of them together into one report about the app. */
function manifestProblems(manifests, rules) {
  const ours = manifests[MANIFEST];
  if (!ours) return [`has no privacy manifest: privacyManifests in ${CONFIGURATION}`];
  const problems = Object.keys(rules.privacyData)
    .filter((kind) => !kindsIn(ours).includes(kind))
    .map(
      (kind) => `does not say in its privacy manifest that it collects ${kind}: privacyManifests in ${CONFIGURATION}`,
    );
  for (const [place, manifest] of Object.entries(manifests)) {
    const library = Object.keys(rules.libraryData).find((name) => place.includes(name));
    const allowed = manifest === ours ? Object.keys(rules.privacyData) : (rules.libraryData[library]?.value ?? []);
    for (const kind of kindsIn(manifest))
      if (!allowed.includes(kind))
        problems.push(
          `says in ${place} that it collects ${kind}: find out why, then docs/legal/STORE_FORMS.md, section 2`,
        );
    const tracks = manifest.NSPrivacyCollectedDataTypes?.some((type) => type.NSPrivacyCollectedDataTypeTracking);
    if (manifest.NSPrivacyTracking || manifest.NSPrivacyTrackingDomains?.length || tracks)
      problems.push(`says in ${place} that it tracks people: ${TAKE_IT_OUT}`);
  }
  return problems;
}

/** Where something is wrong here, the store takes no upload or does not show the game to phones that could play it. */
function storeProblems(plist, rules, link) {
  const wanted = plist.UIRequiredDeviceCapabilities ?? [];
  const needed = Array.isArray(wanted) ? wanted : Object.keys(wanted).filter((name) => wanted[name]);
  const links = (plist.CFBundleURLTypes ?? []).flatMap((type) => type.CFBundleURLSchemes ?? []);
  const problems = [
    ...decided('starts from iOS', plist.MinimumOSVersion, rules.minVersion, `deploymentTarget in ${CONFIGURATION}`),
    ...decided(
      'says about its encryption (ITSAppUsesNonExemptEncryption)',
      plist.ITSAppUsesNonExemptEncryption,
      rules.encryption,
      `usesNonExemptEncryption in ${CONFIGURATION}`,
    ),
    ...needed
      .filter((name) => !(name in rules.features))
      .map(
        (name) =>
          `needs ${name}, so phones without it do not find the game: take it out of UIRequiredDeviceCapabilities`,
      ),
  ];
  if (!(Number.parseInt(plist.DTPlatformVersion, 10) >= rules.sdk.value))
    problems.push(
      `was built with the SDK of iOS ${plist.DTPlatformVersion ?? '(nothing)'} (${rules.sdk.reason}): the machine needs Xcode ${rules.sdk.value} or newer`,
    );
  if (!links.includes(link))
    problems.push(`does not open ${link}:// links, so no invitation into a family works: scheme in ${CONFIGURATION}`);
  return problems;
}

/**
 * plist: the content of Info.plist. frameworks: the names of everything that is linked or lies in the app. code: its machine code, in which the names of
 * all classes stay readable. script: the JavaScript, null = none. manifests, texts: see above. ours: { link, texts }, what belongs to us.
 */
export function iosProblems({ plist, frameworks, code, script, manifests, texts }, all, ours) {
  const rules = all.ios;
  const problems = questionProblems(plist, texts, ours.texts, rules);
  for (const mode of plist.UIBackgroundModes ?? [])
    if (!rules.backgroundModes.includes(mode)) problems.push(`works in the background (${mode}): ${CONFIGURATION}`);
  for (const [name, why] of Object.entries(rules.mustBeOff))
    if (plist[name] !== false) problems.push(`does not switch off ${name} (${why}): ${CONFIGURATION}`);
  // Expo allows devices in the same Wi-Fi in every build: one for programmers fetches its program from the computer
  for (const [name, value] of Object.entries(plist.NSAppTransportSecurity ?? {}))
    if (value && name !== 'NSAllowsLocalNetworking')
      problems.push(`allows connections without encryption (${name}): NSAppTransportSecurity in ${CONFIGURATION}`);
  const forbidden = [
    ...rules.forbiddenFrameworks.filter((name) => frameworks.some((framework) => framework.includes(name))),
    ...rules.forbiddenCode.filter((name) => code.includes(name)),
  ];
  problems.push(...forbidden.map((name) => `contains ${name}: ${TAKE_IT_OUT}`));
  return [
    ...problems,
    // this one hears the links into the app
    ...unread(code, 'RCTLinkingManager', 'its machine code'),
    ...storeProblems(plist, rules, ours.link),
    ...manifestProblems(manifests, rules),
    ...leftovers(script, SCRIPT, all.neverInside),
  ];
}

/** entitlements: what the project asks of Apple for its signature. The app for a simulator is built without one and has none of it. */
export function entitlementProblems(entitlements, { ios }) {
  const problems = Object.keys(entitlements)
    .filter((name) => !(name in ios.entitlements))
    .map((name) => `asks Apple for ${name}, and nobody has decided on it: ${TAKE_IT_OUT}`);
  for (const [name, rule] of Object.entries(ios.entitlements))
    problems.push(...decided(`has ${name}`, entitlements[name], rule, `entitlements in ${CONFIGURATION}`));
  return problems;
}

/** For the person who looks at a green build and ticks the list. */
export const iosFacts = ({ plist, manifests, texts }) => [
  ...Object.entries(plist)
    .filter(([key]) => /^(NS|UI|ITS|DT|Min|CFBundle(URL|Version|Short|Identifier))/.test(key))
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`),
  ...Object.entries(manifests).map(
    ([place, manifest]) => `${place}: ${kindsIn(manifest).join(', ') || 'collects nothing'}`,
  ),
  ...Object.entries(texts).flatMap(([language, lines]) =>
    Object.entries(lines).map(([key, text]) => `${language}: ${key}: ${text}`),
  ),
];

/** Also reads the older way of writing and the packed one in which Xcode puts such files into an app. */
export const readPlist = (path) =>
  JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', path], { encoding: 'utf8' }));

export function readIos(app) {
  const plist = readPlist(join(app, 'Info.plist'));
  const inside = readdirSync(app, { recursive: true, encoding: 'utf8' });
  const embedded = existsSync(join(app, 'Frameworks')) ? readdirSync(join(app, 'Frameworks')) : [];
  const program = join(app, plist.CFBundleExecutable);
  const linked = execFileSync('otool', ['-L', program], { encoding: 'utf8' }).split('\n');
  const libraries = embedded.map((name) => join(name, name.endsWith('.framework') ? basename(name, '.framework') : ''));
  const read = (path) => readFileSync(path, 'latin1');
  return {
    plist,
    // a library that was built into the program itself often leaves a folder with its files
    frameworks: [...embedded, ...linked, ...inside.filter((name) => name.endsWith('.bundle'))],
    code: [program, ...libraries.map((name) => join(app, 'Frameworks', name))].map(read).join('\n'),
    script: existsSync(join(app, SCRIPT)) ? read(join(app, SCRIPT)) : null,
    manifests: Object.fromEntries(
      inside.filter((name) => basename(name) === MANIFEST).map((name) => [name, readPlist(join(app, name))]),
    ),
    texts: Object.fromEntries(
      inside.filter((name) => TEXTS.test(name)).map((name) => [name.match(TEXTS)[1], readPlist(join(app, name))]),
    ),
  };
}
