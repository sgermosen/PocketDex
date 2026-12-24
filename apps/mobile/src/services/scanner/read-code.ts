import { decodeQR } from 'qr/decode.js';

export interface Pixels {
  /** Red, green, blue, alpha. */
  data: Uint8Array;
  width: number;
  height: number;
}

/** Our codes are plain letters, so it does not matter which alphabets the phone's own decoder knows. */
const textDecoder = (bytes: Uint8Array): string => String.fromCharCode(...bytes);

/** The text of a QR code anywhere in a picture, however it is turned. null = there is none. */
export function codeIn({ data, width, height }: Pixels): string | null {
  try {
    return decodeQR({ data, width, height }, { format: 'RGBA', timeLimit: 60, textDecoder });
  } catch {
    // the normal case: nobody holds a code in front of the camera
    return null;
  }
}
