/** Android: one class of the 3D library hands colours over 255 times too bright. What is repaired, and how: repair-engine.gradle. */
import { join, relative, sep } from 'node:path';
import engine from '@reactvision/react-viro/package.json';
import type { ConfigPlugin } from 'expo/config-plugins';
import { withProjectBuildGradle } from 'expo/config-plugins';

/** The repair was written for this one. The next one may have learnt to divide, and dividing twice would paint everything black. */
const SICK = '3.6.0';

const withRepairedEngine: ConfigPlugin = (config) =>
  withProjectBuildGradle(config, (mod) => {
    if (engine.version !== SICK)
      throw new Error(`react-viro ${engine.version} is new here: does it still need plugins/repair-engine.gradle?`);
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const script = relative(platformProjectRoot, join(projectRoot, 'plugins/repair-engine.gradle'))
      .split(sep)
      .join('/');
    const line = `apply from: '${script}'`;
    const { contents } = mod.modResults;
    if (!contents.includes(line)) mod.modResults.contents = `${contents.trimEnd()}\n\n${line}\n`;
    return mod;
  });

export default withRepairedEngine;
