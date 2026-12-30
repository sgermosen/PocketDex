/** Android: one class of the 3D library hands colours over 255 times too bright. What is repaired, and how: repair-engine.gradle. */
import { join, relative, sep } from 'node:path';
import type { ConfigPlugin } from 'expo/config-plugins';
import { withProjectBuildGradle } from 'expo/config-plugins';

const withRepairedEngine: ConfigPlugin = (config) =>
  withProjectBuildGradle(config, (mod) => {
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const script = relative(platformProjectRoot, join(projectRoot, 'plugins/repair-engine.gradle')).split(sep).join('/');
    const line = `apply from: '${script}'`;
    const { contents } = mod.modResults;
    if (!contents.includes(line)) mod.modResults.contents = `${contents.trimEnd()}\n\n${line}\n`;
    return mod;
  });

export default withRepairedEngine;
