/**
 * The picture of the camera, looking for our QR codes: invitations into a family and shared globes.
 * Nothing is recorded, and Google's scanner is not used because it reports to Google.
 *
 *   if ((await services.camera.request()) === 'granted') ... <CodeScanner style={...} onCode={(text) => ...} />
 *
 * It is only the picture: frame, words and the way back belong to the screen. AR and the scanner need the same camera,
 * so never show both.
 */
export { CodeScanner } from './CodeScanner';
export type { CodeScannerProps } from './types.ts';
