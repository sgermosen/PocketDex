// What the message of a commit wants to rehearse: "[load] families=100,500 minutes=25 parts=walk,line" → the settings for infra/load.sh.
// The message is written by whoever may push here. Still, only names and values of these forms ever reach a command line.
import { pathToFileURL } from 'node:url';

const SETTING = /^(families|minutes|pace|phones|parts)=[a-z0-9.,]+$/;

/** The newest wish counts. null: nobody wants anything. */
export function wishIn(messages) {
  const line = messages
    .flatMap((message) => message.split('\n'))
    .findLast((text) => text.trimStart().startsWith('[load]'));
  return line === undefined
    ? null
    : line
        .trim()
        .slice('[load]'.length)
        .split(/\s+/)
        .filter((word) => SETTING.test(word))
        .join(' ');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // one text when somebody has started it by hand, a list for a push
  const messages = [JSON.parse(process.env.MESSAGES ?? '[]')].flat();
  console.log(`settings=${wishIn(messages) ?? 'none'}`);
}
