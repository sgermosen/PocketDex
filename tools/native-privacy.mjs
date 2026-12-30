/**
 * Looks into a finished app before a store does: what it asks for, what it contains, and what it tells the stores about itself. Libraries like to bring
 * such things along silently, and a store says so days later. Rules, with their reasons: apps/mobile/privacy-rules.json.
 *
 *   node tools/native-privacy.mjs --apk=app-release.apk                      needs ANDROID_HOME
 *        --mapping=<mapping.txt of the same build>                           names of the classes before R8 made them short. Without them no tracker is found
 *   node tools/native-privacy.mjs --manifest=AndroidManifest.xml             of a build with LOCATION=off, as Gradle has put it together
 *   node tools/native-privacy.mjs --app=Mirabrilla.app                       needs macOS
 *   node tools/native-privacy.mjs --entitlements=Mirabrilla.entitlements     needs macOS. They belong to the signature and not to the app
 */
import { readFileSync } from 'node:fs';
import { androidFacts, androidProblems, readAndroid, withoutLocationProblems } from './native-privacy/android.mjs';
import { entitlementProblems, iosFacts, iosProblems, readIos, readPlist } from './native-privacy/ios.mjs';
import { schemeOf } from './native-privacy/shared.mjs';

const json = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const option = (name) => process.argv.find((text) => text.startsWith(`--${name}=`))?.slice(name.length + 3);

const rules = json('apps/mobile/privacy-rules.json');
const ours = {
  link: schemeOf(json('brand.json').game),
  texts: { en: json('apps/mobile/plugins/texts/en.json'), es: json('apps/mobile/plugins/texts/es.json') },
};

const FINE =
  'It asks only for what was decided, contains no known tracker and nothing of our tests, and phones that can play it will find it.';
const CHECKS = {
  apk(path) {
    const app = readAndroid(path, option('mapping'));
    return { facts: androidFacts(app), problems: androidProblems(app, rules, ours), fine: FINE };
  },
  manifest: (path) => ({
    problems: withoutLocationProblems(readFileSync(path, 'utf8'), rules),
    fine: 'It asks for no position.',
  }),
  app(path) {
    const app = readIos(path);
    return { facts: iosFacts(app), problems: iosProblems(app, rules, ours), fine: FINE };
  },
  entitlements: (path) => ({
    problems: entitlementProblems(readPlist(path), rules),
    fine: 'It asks Apple only for what was decided.',
  }),
};

const wanted = Object.keys(CHECKS).filter((name) => option(name) !== undefined);
if (!wanted.length || !wanted.every(option))
  throw new Error('Needs a path behind --apk, --manifest, --app or --entitlements. See the top of this file.');
if (option('apk') && !option('mapping'))
  throw new Error(
    '--apk needs --mapping, too: the list of R8 out of app/build/outputs/mapping/release. Without it no tracker would be found, because R8 has given all classes short names.',
  );
for (const name of wanted) {
  const { facts = [], problems, fine } = CHECKS[name](option(name));
  console.log(`::group::${option(name)}`);
  for (const fact of facts) console.log(fact);
  console.log('::endgroup::');
  for (const problem of problems) console.log(`::error::The app ${problem}.`);
  if (!problems.length) console.log(fine);
  else process.exitCode = 1;
}
if (process.exitCode)
  console.log(
    'What is allowed stands in apps/mobile/privacy-rules.json. A new line there needs a reason in docs/COMPLIANCE.md, section 5.3, and new answers in both store forms.',
  );
