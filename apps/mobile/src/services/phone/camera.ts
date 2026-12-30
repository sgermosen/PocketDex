import { Camera } from 'expo-camera';
import type { CameraService } from '../../contracts/services.ts';
import { permissionOnTouch } from './permission.ts';

/** The same permission serves AR and <CodeScanner>. */
export const camera: CameraService = {
  status: async () => permissionOnTouch(await Camera.getCameraPermissionsAsync()),
  request: async () => permissionOnTouch(await Camera.requestCameraPermissionsAsync()),
};
