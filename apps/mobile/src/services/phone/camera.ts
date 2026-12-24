import { Camera } from 'expo-camera';
import type { CameraService } from '../../contracts/services.ts';
import { permissionOf } from './permission.ts';

/** The same permission serves AR and <CodeScanner>. */
export const camera: CameraService = {
  status: async () => permissionOf(await Camera.getCameraPermissionsAsync()),
  request: async () => permissionOf(await Camera.requestCameraPermissionsAsync()),
};
