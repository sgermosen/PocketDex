import { useEffect, useState } from 'react';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

/**
 * False until the thread that draws has shown whatever came before. A phone that needs this picture is a slow one: with the first page of the app
 * and the globe in one go it would not answer for seconds, and Android then asks whether to close the app.
 */
export function useBreath(): boolean {
  const [breathed, setBreathed] = useState(false);
  useEffect(() => {
    let wanted = true;
    const done = (): void => {
      if (wanted) setBreathed(true);
    };
    scheduleOnUI(() => {
      'worklet';
      let frames = 0;
      const next = (): void => {
        if (++frames < 3) requestAnimationFrame(next);
        else scheduleOnRN(done);
      };
      requestAnimationFrame(next);
    });
    return () => {
      wanted = false;
    };
  }, []);
  return breathed;
}
