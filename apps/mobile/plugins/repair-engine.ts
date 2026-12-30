/**
 * Two repairs of the 3D library.
 *
 * Android: one class hands colours over 255 times too bright. What is repaired, and how: repair-engine.gradle.
 *
 * iPhone: what comes between other things of a scene has to wait, because React Native adds it only when the thing it belongs to changes by itself.
 * Until then nobody sees it, and later its place may be gone: then the app stops. The library has a cure, but takes it only when the camera room opens.
 */
import { join, relative, sep } from 'node:path';
import engine from '@reactvision/react-viro/package.json';
import type { ConfigPlugin } from 'expo/config-plugins';
import { withAppDelegate, withProjectBuildGradle } from 'expo/config-plugins';

/** The repairs were written for this one. The next one may have learnt to divide, and dividing twice would paint everything black. */
const SICK = '3.6.0';
function look(): void {
  if (engine.version !== SICK)
    throw new Error(`react-viro ${engine.version} is new here: does it still need plugins/repair-engine.ts?`);
}

const withRepairedColours: ConfigPlugin = (config) =>
  withProjectBuildGradle(config, (mod) => {
    look();
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const script = relative(platformProjectRoot, join(projectRoot, 'plugins/repair-engine.gradle'))
      .split(sep)
      .join('/');
    const line = `apply from: '${script}'`;
    const { contents } = mod.modResults;
    if (!contents.includes(line)) mod.modResults.contents = `${contents.trimEnd()}\n\n${line}\n`;
    return mod;
  });

/** The first line that the iPhone app runs. Nothing has been drawn yet. */
const FIRST = '    let delegate = ReactNativeDelegate()\n';
/** Only this one of its three cures: another one takes the touches away from every view of the app that leaves its place, also when it comes back. */
const CURE = `    // everything in a 3D scene appears at once, also between two others: plugins/repair-engine.ts
    let addAtOnce = NSSelectorFromString("swizzleInteropChildMount")
    if let library = NSClassFromString("VRTFabricCrashFix") as? NSObject.Type, library.responds(to: addAtOnce) {
      _ = library.perform(addAtOnce)
    }
`;
export function withCure(start: string): string {
  if (start.includes(CURE)) return start;
  if (start.split(FIRST).length !== 2)
    throw new Error('The iPhone app of Expo starts in another way now: look at plugins/repair-engine.ts');
  return start.replace(FIRST, CURE + FIRST);
}
const withEverythingAtOnce: ConfigPlugin = (config) =>
  withAppDelegate(config, (mod) => {
    look();
    mod.modResults.contents = withCure(mod.modResults.contents);
    return mod;
  });

const withRepairedEngine: ConfigPlugin = (config) => withEverythingAtOnce(withRepairedColours(config));

export default withRepairedEngine;
