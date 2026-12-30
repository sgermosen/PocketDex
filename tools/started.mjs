/**
 * True for the file that was started, and false when another one only reads it. Also when it was called through a link: Node follows the link
 * for `import.meta.url`, but not for the arguments, and a check that takes itself for somebody else says nothing and looks green.
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const isStarted = (url) => Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(url);
