/**
 * Android: every little sound of the game took the buttons of the headphones away from the music or the podcast of the family.
 * What is repaired, and how: repair-sound.gradle. iPhones are not affected.
 */
import { join, relative, sep } from 'node:path';
import type { ConfigPlugin } from 'expo/config-plugins';
import { withProjectBuildGradle } from 'expo/config-plugins';
import sound from 'expo-audio/package.json';

/** The repair was written for this one. The next one may open its sessions somewhere else, and nobody would notice. */
const SICK = '58.0.12';
export function look(version: string): void {
  if (version !== SICK)
    throw new Error(`expo-audio ${version} is new here: does it still need plugins/repair-sound.ts?`);
}

export function withRepair(build: string, script: string): string {
  const line = `apply from: '${script}'`;
  return build.includes(line) ? build : `${build.trimEnd()}\n\n${line}\n`;
}

const withRepairedSound: ConfigPlugin = (config) =>
  withProjectBuildGradle(config, (mod) => {
    look(sound.version);
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const script = relative(platformProjectRoot, join(projectRoot, 'plugins/repair-sound.gradle'));
    mod.modResults.contents = withRepair(mod.modResults.contents, script.split(sep).join('/'));
    return mod;
  });

export default withRepairedSound;
