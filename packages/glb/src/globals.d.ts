/** Available in Node, browsers and Hermes, but not part of the plain ES library that this package compiles against. */
declare class TextEncoder {
  encode(text: string): Uint8Array<ArrayBuffer>;
}
declare class TextDecoder {
  decode(bytes: Uint8Array): string;
}
