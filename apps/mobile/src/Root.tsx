/** The app plus everything that may stand in front of any screen. */
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { App } from './App.tsx';
import { config } from './config.ts';
import { GrownUpQuestion } from './services/grown-up/GrownUpQuestion.tsx';
import { startStores } from './state/start.ts';

type Tools = Array<React.ComponentType>;

/** Release bundles contain none of this: the conditions are constants of the build. */
function testTools(): Tools {
  const tools: Tools = [];
  if (__DEV__ || process.env.EXPO_PUBLIC_HARNESS === '1' || process.env.EXPO_PUBLIC_STORE === 'sandbox') {
    if (config.store === 'sandbox')
      tools.push((require('./debug/SandboxSheet.tsx') as typeof import('./debug/SandboxSheet.tsx')).SandboxSheet);
  }
  if (process.env.EXPO_PUBLIC_HARNESS === '1') {
    (require('./debug/controls.ts') as typeof import('./debug/controls.ts')).installControls();
    tools.push(
      (require('./debug/PretendedKeyboard.tsx') as typeof import('./debug/PretendedKeyboard.tsx')).PretendedKeyboard,
      (require('./debug/HarnessPanel.tsx') as typeof import('./debug/HarnessPanel.tsx')).HarnessPanel,
    );
  }
  return tools;
}
const tools = testTools();

export function Root() {
  useEffect(() => {
    void startStores();
  }, []);
  return (
    <SafeAreaProvider>
      <App />
      <GrownUpQuestion />
      {tools.map((Tool, i) => (
        <Tool key={i} />
      ))}
    </SafeAreaProvider>
  );
}
