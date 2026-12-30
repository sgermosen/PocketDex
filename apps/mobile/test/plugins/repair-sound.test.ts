import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import config from '../../app.config.ts';
import { look, withRepair } from '../../plugins/repair-sound.ts';

const app = fileURLToPath(new URL('../../', import.meta.url));
const library = dirname(createRequire(import.meta.url).resolve('expo-audio/package.json'));
const read = (...path: string[]): string => readFileSync(join(library, ...path), 'utf8');
const script = readFileSync(join(app, 'plugins/repair-sound.gradle'), 'utf8');
/** Everything that the library does on Android. */
const code = join(library, 'android/src/main/java/expo/modules/audio');
const all = readdirSync(code, { recursive: true, encoding: 'utf8' })
  .filter((name) => name.endsWith('.kt'))
  .map((name) => readFileSync(join(code, name), 'utf8'))
  .join('\n');

describe('the buttons of the headphones stay with the music of the family', () => {
  it('because the app is built with the repair', () => {
    expect(config.plugins).toContain('./plugins/repair-sound.ts');
    const line = "apply from: '../plugins/repair-sound.gradle'";
    const once = withRepair("apply plugin: 'expo-root-project'\n", '../plugins/repair-sound.gradle');
    expect(once).toBe(`apply plugin: 'expo-root-project'\n\n${line}\n`);
    expect(withRepair(once, '../plugins/repair-sound.gradle'), 'once, however often the project is made').toBe(once);
  });

  it('and the build stops when expo-audio has another version', () => {
    expect(() => look(JSON.parse(read('package.json')).version)).not.toThrow();
    expect(() => look('58.0.13')).toThrow(
      'expo-audio 58.0.13 is new here: does it still need plugins/repair-sound.ts?',
    );
  });

  it('and nobody in the game wants the lock screen, which would bring a session back', () => {
    const wants = readdirSync(join(app, 'src'), { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.tsx?$/.test(name))
      .filter((name) =>
        /setActiveForLockScreen|shouldPlayInBackground: true/.test(readFileSync(join(app, 'src', name), 'utf8')),
      );
    expect(wants).toEqual([]);
  });

  it('and the game plays along with others: with any other mode Android would silence the podcast at the first click', () => {
    expect(readFileSync(join(app, 'src/services/phone/audio.ts'), 'utf8')).toContain(
      "interruptionMode: 'mixWithOthers'",
    );
    expect(all).toContain('MIX_WITH_OTHERS -> null');
  });
});

describe('the library', () => {
  it('still opens a session for every player: the day it does not, the repair can go', () => {
    expect(read('android/src/main/java/expo/modules/audio/AudioPlayer.kt')).toContain(
      'override var mediaSession: MediaSession = buildBasicMediaSession(context, ref)',
    );
  });

  it('makes, closes and holds its sessions in as many places as the repair looks for', () => {
    const places = /PLACES = \[made: 1, closed: (\d+), held: (\d+), asked: (\d+)\]/.exec(script)!;
    expect(all.match(/\bmediaSession\??\.release\(\)/g)).toHaveLength(Number(places[1]));
    expect(all.match(/override var mediaSession: MediaSession\b/g)).toHaveLength(Number(places[2]));
    expect(
      all.match(/\bMediaSession\.Builder\(/g),
      'one for every player, the others for the lock screen',
    ).toHaveLength(1 + Number(places[3]));
  });

  it('gives its sessions the name by which tools/finger/headphones.ts recognizes an app without the repair', () => {
    expect(all.match(/ExpoAudioBasicMediaSession_/g)).toHaveLength(1);
    expect(read('android/src/main/java/expo/modules/audio/AudioUtils.kt')).toContain('"ExpoAudioBasicMediaSession_$');
  });

  it('comes as an archive in the folder in which the repair looks for it', () => {
    const { android } = JSON.parse(read('expo-module.config.json'));
    expect(android.publication).toMatchObject({ groupId: 'expo.modules.audio', artifactId: 'expo.modules.audio' });
    expect(script).toContain("'expo/modules/audio/expo.modules.audio'");
    const { expo } = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'));
    expect(expo.autolinking.android.buildFromSource, 'then there would be no archive').not.toContain('expo-audio');
  });
});
