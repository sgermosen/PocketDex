/**
 * Android: nothing of this app goes into a cloud backup or straight to another phone. Keys of the session would not
 * open there anyway, and what belongs to a child should not turn up in a place nobody thought of. Families with an
 * account have their game on the server; a guest makes an account first.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ConfigPlugin } from 'expo/config-plugins';
import { AndroidConfig, withAndroidManifest, withDangerousMod } from 'expo/config-plugins';

const PLACES = ['root', 'file', 'database', 'sharedpref', 'external'];
const NOTHING = PLACES.map((place) => `<exclude domain="${place}" path="." />`);
const HEAD = '<?xml version="1.0" encoding="utf-8"?>';

const FILES = {
  // Android 11 and older
  'backup_rules.xml': [
    HEAD,
    '<full-backup-content>',
    ...NOTHING.map((line) => `  ${line}`),
    '</full-backup-content>',
    '',
  ],
  // since Android 12 phones copy to each other even when backups are forbidden, so both ways are named
  'data_extraction_rules.xml': [
    HEAD,
    '<data-extraction-rules>',
    ...['cloud-backup', 'device-transfer'].flatMap((way) => [
      `  <${way}>`,
      ...NOTHING.map((line) => `    ${line}`),
      `  </${way}>`,
    ]),
    '</data-extraction-rules>',
    '',
  ],
};
const ATTRIBUTES = {
  'android:allowBackup': 'false',
  'android:fullBackupContent': '@xml/backup_rules',
  'android:dataExtractionRules': '@xml/data_extraction_rules',
} as const;

const withRuleFiles: ConfigPlugin = (config) =>
  withDangerousMod(config, [
    'android',
    (mod) => {
      const folder = join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      mkdirSync(folder, { recursive: true });
      for (const [name, lines] of Object.entries(FILES)) writeFileSync(join(folder, name), lines.join('\n'));
      return mod;
    },
  ]);

const withBackupRules: ConfigPlugin = (config) =>
  withAndroidManifest(withRuleFiles(config), (mod) => {
    AndroidConfig.Manifest.ensureToolsAvailable(mod.modResults);
    const { $ } = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    Object.assign($, ATTRIBUTES);
    // a library with other wishes must not win
    const ours = new Set([...($['tools:replace']?.split(',') ?? []), ...Object.keys(ATTRIBUTES)]);
    $['tools:replace'] = [...ours].join(',');
    return mod;
  });

export default withBackupRules;
