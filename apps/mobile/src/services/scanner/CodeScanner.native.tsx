import { CameraView } from 'expo-camera';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { sleep } from '../shared/timing.ts';
import { pixelsOf } from './pixels.ts';
import { codeIn } from './read-code.ts';
import { onceUntilGone } from './repeats.ts';
import type { CodeScannerProps } from './types.ts';

/** Between two looks on Android. Taking and reading a picture needs about as long again. */
const PAUSE_MS = 250;
const QR_ONLY = { barcodeTypes: ['qr' as const] };

/**
 * iPhones find codes by themselves. On Android that would need Google's ML Kit, which reports to Google and is not part
 * of this app (app.config.ts), so we take small pictures without a sound and look at them ourselves.
 */
export function CodeScanner({ onCode, onProblem, paused = false, style }: CodeScannerProps) {
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef(onCode);
  latest.current = onCode;
  const found = useMemo(() => onceUntilGone((text) => latest.current(text)), []);

  useEffect(() => {
    if (!paused) found.goOn();
  }, [paused, found]);
  useEffect(() => {
    if (Platform.OS !== 'android' || paused || !ready) return;
    let looking = true;
    (async () => {
      while (looking) {
        try {
          const picture = await camera.current?.takePictureAsync({ skipProcessing: true, shutterSound: false });
          const pixels = picture ? await pixelsOf(picture.uri) : null;
          const text = pixels && looking ? codeIn(pixels) : null;
          if (text) found.see(text);
        } catch {
          // the camera was busy or the app went away: the next look will tell
        }
        await sleep(PAUSE_MS);
      }
    })();
    return () => {
      looking = false;
    };
  }, [ready, paused, found]);

  const onIphone =
    Platform.OS === 'ios' && !paused
      ? { barcodeScannerSettings: QR_ONLY, onBarcodeScanned: ({ data }: { data: string }) => found.see(data) }
      : {};
  return (
    <CameraView
      ref={camera}
      style={style}
      facing="back"
      mute
      animateShutter={false}
      pictureSize="1280x720"
      onCameraReady={() => setReady(true)}
      onMountError={() => onProblem?.()}
      {...onIphone}
    />
  );
}
