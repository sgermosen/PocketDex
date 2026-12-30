/** The app plus everything that may stand in front of any screen. */
import { DevSettings, experimental_LayoutConformance as LayoutConformance, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { App } from './App.tsx';
import { config } from './config.ts';
import { nav } from './nav/index.ts';
import { GrownUpQuestion } from './services/grown-up/GrownUpQuestion.tsx';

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
  // the menu that appears when a phone with a debug build is shaken. Nothing else opens the gallery there (apps/mobile/README.md)
  if (__DEV__ && Platform.OS !== 'web') {
    DevSettings.addMenuItem('Gallery', () => nav.push('gallery'));
    DevSettings.addMenuItem('Real room', () => nav.push('gallery', { page: 'room' }));
  }
  return tools;
}
const tools = testTools();

/**
 * Phones lay out by the rules of the browser, in which every screen is built and looked at. By habits of their own a button that is only as wide as its
 * word grows as tall as all the room there is, and a question loses its words. Every build looks at one (tools/question-in-picture.mjs).
 */
const LikeTheBrowser = ({ children }: React.PropsWithChildren) =>
  Platform.OS === 'web' ? children : <LayoutConformance mode="strict">{children}</LayoutConformance>;

export function Root() {
  return (
    <LikeTheBrowser>
      <SafeAreaProvider>
        <App />
        <GrownUpQuestion />
        {tools.map((Tool, i) => (
          <Tool key={i} />
        ))}
      </SafeAreaProvider>
    </LikeTheBrowser>
  );
}
