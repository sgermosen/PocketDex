import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { withCure } from '../plugins/repair-engine.ts';

const find = createRequire(import.meta.url);
const folderOf = (name: string): string => dirname(find.resolve(`${name}/package.json`));
const ENGINE = join(folderOf('@reactvision/react-viro'), 'ios');
const read = (file: string): string => readFileSync(join(ENGINE, file), 'utf8');
/** How the iPhone app of this version of Expo starts. */
const start = execFileSync(
  'tar',
  ['-xzOf', join(folderOf('expo'), 'template.tgz'), 'package/ios/HelloWorld/AppDelegate.swift'],
  { encoding: 'utf8' },
);

describe('the iPhone app takes the cure of the 3D library when it starts', () => {
  const cured = withCure(start);
  it('before anything is drawn', () => {
    const [before, after] = cured.split('swizzleInteropChildMount');
    expect(before).toMatch(/didFinishLaunchingWithOptions[^}]*$/);
    expect(after).toContain('ReactNativeDelegate()');
    expect(cured.replace(/ {4}\/\/ everything in a 3D scene[\s\S]*?\n {4}\}\n/, ''), 'nothing else has changed').toBe(
      start,
    );
  });
  it('once, however often the project is made', () => expect(withCure(cured)).toBe(cured));
  it('and nobody loses it without a word', () =>
    expect(() => withCure('@main struct Game: App {}')).toThrow('plugins/repair-engine.ts'));
});

describe('the cure of the library', () => {
  it('still has its name', () =>
    expect(read('ViroReact/VRTFabricCrashFix.mm')).toContain('+ (void)swizzleInteropChildMount {'));
  it('is still not taken for scenes without a camera: the day it is, ours can go', () => {
    expect(read('VRT3DSceneNavigatorManager.mm')).not.toContain('CrashFix');
    expect(read('ViroReact/AR/Managers/VRTARSceneNavigatorManager.mm')).toContain('installFabricCrashFix');
  });
});
