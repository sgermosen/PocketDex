/**
 * The picture of the camera, looking for our QR codes: invitations into a family and shared globes.
 * Nothing is recorded, and Google's scanner is not used because it reports to Google.
 *
 *   <ScanWindow hint={t('family.join.hint')} onCode={(text) => ...} paused={checking} />
 *
 * It asks for the camera, says what is wrong with it, and looks for the code. CodeScanner is only the picture. AR and the
 * scanner need the same camera, so never show both.
 */
export { CodeScanner } from './CodeScanner';
export type { ScanWindowProps } from './ScanWindow.tsx';
export { ScanWindow } from './ScanWindow.tsx';
export type { CodeScannerProps } from './types.ts';
