/**
 * Android: switches off what libraries bring along and this game does not want. Google's messaging and its usage
 * reports come with the reminders, the document scanner (ML Kit) with the camera. The game uses neither.
 */
import type { ConfigPlugin } from 'expo/config-plugins';
import { AndroidConfig, withAndroidManifest, withGradleProperties } from 'expo/config-plugins';

const REMOVED = {
  service: [
    // without it Google's libraries find no way to send their usage reports
    'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery',
    'com.google.firebase.messaging.FirebaseMessagingService',
    'expo.modules.notifications.service.ExpoFirebaseMessagingService',
  ],
  receiver: ['com.google.firebase.iid.FirebaseInstanceIdReceiver'],
  provider: ['com.google.firebase.provider.FirebaseInitProvider'],
  // asks Google Play to load the recognition models of ML Kit
  'meta-data': ['com.google.mlkit.vision.DEPENDENCIES'],
} as const;

/** In case a later version of a library starts Firebase by another way. */
const SWITCHES = {
  firebase_analytics_collection_deactivated: 'true',
  firebase_messaging_auto_init_enabled: 'false',
  delivery_metrics_exported_to_big_query_enabled: 'false',
};

type Entry = { $: { 'android:name': string; 'tools:node'?: string } };
type Entries = Partial<Record<string, Entry[]>>;

const withoutMessaging: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    AndroidConfig.Manifest.ensureToolsAvailable(mod.modResults);
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const entries = application as unknown as Entries;
    for (const [kind, names] of Object.entries(REMOVED)) {
      const others = (entries[kind] ?? []).filter(
        (entry) => !(names as readonly string[]).includes(entry.$['android:name']),
      );
      entries[kind] = [...others, ...names.map((name) => ({ $: { 'android:name': name, 'tools:node': 'remove' } }))];
    }
    for (const [name, value] of Object.entries(SWITCHES)) {
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, name, value);
    }
    // expo-media-library wants the old free access to the memory card. We only ever add pictures
    delete application.$['android:requestLegacyExternalStorage'];
    return mod;
  });

/** Read by the build script of expo-camera. */
const SCANNER = 'expo.camera.document-scanner-enabled';
const withoutDocumentScanner: ConfigPlugin = (config) =>
  withGradleProperties(config, (mod) => {
    mod.modResults = [
      ...mod.modResults.filter((line) => line.type !== 'property' || line.key !== SCANNER),
      { type: 'property', key: SCANNER, value: 'false' },
    ];
    return mod;
  });

const withQuietLibraries: ConfigPlugin = (config) => withoutDocumentScanner(withoutMessaging(config));

export default withQuietLibraries;
