/** Whose work is in the app, with the words that they want to be named with. `npm run licences` writes the file. */
import { readBytes } from '../stage/files/bytes';

export interface LicencePart {
  name: string;
  /** Mostly a short name like "MIT". */
  licence: string;
  owners: string[];
  /** Its place in `texts`: hundreds of parts share the same few. */
  text: number;
}

export interface Licences {
  texts: string[];
  /** The fonts first, then by name. */
  parts: LicencePart[];
}

/** Reads them again every time. Nobody opens this page often enough to keep 100 KB for it. */
export async function readLicences(): Promise<Licences> {
  const bytes = await readBytes(require('../../assets/licences.data') as number);
  return JSON.parse(new TextDecoder().decode(bytes)) as Licences;
}
