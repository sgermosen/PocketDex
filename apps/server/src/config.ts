/**
 * Settings from the environment. With nothing configured the server runs on a laptop with an embedded database.
 * In staging and production it refuses to start with missing, weak or development settings, and says why.
 * Every variable is described in /.env.example.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { StoreProvider } from '@game/core';
import { DEV_INTEGRITY_KEY } from '@game/core';
import { z } from 'zod';
import brand from '../../../brand.json' with { type: 'json' };
import type { KeyRing } from './lib/crypto.ts';
import { isWeakKey, parseKeyRing } from './lib/crypto.ts';
import { PlainError } from './lib/plain-error.ts';

export type AppEnv = 'development' | 'test' | 'staging' | 'production';
export type IntegrityMode = 'dev' | 'monitor' | 'enforce';

export interface AppleConfig {
  teamId: string;
  bundleId: string;
  /** Numeric id of the app in App Store Connect. Apple needs it to check production receipts. */
  appId?: number;
  /** 'development' accepts App Attest keys of builds that were started from Xcode. */
  attestEnvironment: 'production' | 'development';
  /** Receipts of these App Store environments are accepted. App Review buys in the sandbox. */
  storeEnvironments: Array<'production' | 'sandbox'>;
  /** Key for the App Store Server API (PEM text of the .p8 file). */
  api?: { issuerId: string; keyId: string; privateKey: string };
}

export interface GoogleConfig {
  packageName: string;
  /** SHA-256 of the app signing certificates, as lowercase hex without colons. */
  certificates: string[];
  serviceAccount?: { clientEmail: string; privateKey: string; tokenUri: string };
  /** Expected audience and sender of real-time notifications (Pub/Sub push with a signed token). */
  pubsub?: { audience: string; serviceAccount: string };
}

export interface MailConfig {
  /** console prints mails and keeps them in outboxDir. */
  provider: 'console' | 'smtp';
  from: string;
  outboxDir: string;
  smtp?: { host: string; port: number; secure: boolean; user?: string; password?: string };
}

export interface AtlasConfig {
  /** synthetic draws an invented town, files reads prepared packs, overpass asks your own map server. */
  provider: 'synthetic' | 'files' | 'overpass';
  overpassUrl?: string;
  filesDir?: string;
  /** Sent to the map server. Must name a contact page. */
  userAgent: string;
  cacheDir: string;
  refreshDays: number;
}

export interface ServerConfig {
  env: AppEnv;
  /** development or test: shortcuts for developers are allowed. */
  local: boolean;
  version: string;
  host: string;
  port: number;
  publicUrl: string;
  /** Reverse proxies in front of the server whose X-Forwarded-For is believed: how many in the same private network, or their addresses. */
  trustProxy: number | string[];
  logLevel: 'silent' | 'error' | 'warn' | 'info' | 'debug';
  /** Undefined: embedded PGlite in dataDir. */
  databaseUrl?: string;
  dataDir: string;
  assetsDir: string;
  /** Built admin console, served under /admin/ when the folder exists. */
  adminDir: string;
  /** Browser origins that may call the API: the admin console, and the web harness on a developer's machine. */
  origins: string[];
  adminOrigin: string;
  keys: {
    /** AES-256-GCM keys, newest first. Old keys still open old rows. */
    data: KeyRing;
    /** Look-up hashes of email addresses and short codes. */
    lookup: Buffer;
    /** Mixed into every password before scrypt, newest first. */
    peppers: KeyRing;
  };
  scrypt: { logN: number; r: number; p: number };
  integrity: { mode: IntegrityMode; devKey: string };
  store: { providers: StoreProvider[] };
  apple?: AppleConfig;
  google?: GoogleConfig;
  mail: MailConfig;
  /** Name, address, phone and email of whoever runs the game, as parents read it in the first letter. Only all four count. */
  operator: string | null;
  /** So long the tax law wants a bill. The legal texts tell families the same number. */
  receiptYears: number;
  atlas: AtlasConfig;
  /** Children and purchases wait until the grown-up has confirmed the email address. */
  emailVerification: 'required' | 'optional';
  /** Leading zero bits of the work challenge for devices that are not verified. */
  workBits: number;
  /** Multiplies every rate limit. */
  limitScale: number;
}

export class ConfigError extends PlainError {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`The server cannot start:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

/** Values of .env.example. Harmless on a laptop, refused everywhere else. */
export const EXAMPLE_SECRETS: readonly string[] = [
  'example:ZXhhbXBsZS1vbmx5LWV4YW1wbGUtb25seS1leGFtcGw=',
  'ZXhhbXBsZS1sb29rdXAta2V5LWV4YW1wbGUtbG9va3U=',
  'example:ZXhhbXBsZS1wZXBwZXItZXhhbXBsZS1wZXBwZXItZXg=',
];

const devKey = (name: string): string => createHash('sha256').update(`development only: ${name}`).digest('base64');
const DEV_SECRETS = {
  DATA_KEYS: `dev:${devKey('data')}`,
  LOOKUP_KEY: devKey('lookup'),
  PASSWORD_PEPPERS: `dev:${devKey('pepper')}`,
} as const;
type SecretName = keyof typeof DEV_SECRETS;

const list = z.string().transform((s) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean),
);
const origin = z.url().transform((s) => new URL(s).origin);
const line = z
  .string()
  .trim()
  .regex(/^[^\r\n]+$/, 'must be one line');
const whole = z.coerce.number().int().min(0);

const schema = z.object({
  APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: whole.max(65535).default(8787),
  PUBLIC_URL: z.url().optional(),
  ADMIN_ORIGIN: origin.default('http://localhost:5173'),
  HARNESS_ORIGINS: list.pipe(z.array(origin)).optional(),
  TRUST_PROXY: z
    .string()
    .regex(/^(\d|[\w.:/, ]+)$/, 'must be a number or a list of addresses')
    .transform((s) =>
      /^\d$/.test(s)
        ? Number(s)
        : s
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
    )
    .default(0),
  LOG_LEVEL: z.enum(['silent', 'error', 'warn', 'info', 'debug']).optional(),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'must start with postgres://')
    .optional(),
  DATA_DIR: z.string().default('.data'),
  ASSETS_DIR: z.string().default('build/assets'),
  ADMIN_DIR: z.string().default('apps/admin/dist'),
  DATA_KEYS: z.string().optional(),
  LOOKUP_KEY: z.string().optional(),
  PASSWORD_PEPPERS: z.string().optional(),
  INTEGRITY_MODE: z.enum(['dev', 'monitor', 'enforce']).default('dev'),
  INTEGRITY_DEV_KEY: z.string().min(8).default(DEV_INTEGRITY_KEY),
  STORE_PROVIDERS: list.pipe(z.array(z.enum(['apple', 'google', 'sandbox'])).min(1)).default(['sandbox']),
  APPLE_TEAM_ID: z
    .string()
    .regex(/^[A-Z0-9]{10}$/)
    .optional(),
  APPLE_BUNDLE_ID: z.string().default(brand.ios.bundleId),
  APPLE_APP_ID: whole.optional(),
  APPLE_ATTEST_ENV: z.enum(['production', 'development']).default('production'),
  APPLE_STORE_ENVS: list.pipe(z.array(z.enum(['production', 'sandbox'])).min(1)).default(['production', 'sandbox']),
  APPLE_API_ISSUER_ID: z.string().optional(),
  APPLE_API_KEY_ID: z.string().optional(),
  APPLE_API_PRIVATE_KEY: z.string().optional(),
  GOOGLE_PACKAGE_NAME: z.string().default(brand.android.package),
  GOOGLE_CERT_SHA256: list.default([]),
  GOOGLE_SERVICE_ACCOUNT: z.string().optional(),
  GOOGLE_PUBSUB_AUDIENCE: z.string().optional(),
  GOOGLE_PUBSUB_ACCOUNT: z.string().optional(),
  MAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
  MAIL_FROM: z.string().default(`${brand.game} <${brand.supportEmail}>`),
  SMTP_URL: z
    .string()
    .regex(/^smtps?:\/\//, 'must start with smtp:// or smtps://')
    .optional(),
  ATLAS_PROVIDER: z.enum(['synthetic', 'files', 'overpass']).default('synthetic'),
  ATLAS_FILES_DIR: z.string().optional(),
  ATLAS_OVERPASS_URL: z.url().optional(),
  ATLAS_USER_AGENT: z.string().default(`GameServer/1.0 (+${brand.website})`),
  ATLAS_CACHE_DIR: z.string().optional(),
  ATLAS_REFRESH_DAYS: whole.min(1).default(180),
  EMAIL_VERIFICATION: z.enum(['required', 'optional']).optional(),
  OPERATOR_NAME: line.optional(),
  OPERATOR_ADDRESS: line.optional(),
  OPERATOR_PHONE: line.optional(),
  PRIVACY_EMAIL: z.email().optional(),
  RECEIPT_YEARS: whole.min(1).max(30).default(10),
  WORK_BITS: whole.max(28).optional(),
  RATE_LIMIT_SCALE: z.coerce.number().positive().default(1),
});
type Env = z.infer<typeof schema>;

/** Who we are, in the order of the letter. */
const OPERATOR = ['OPERATOR_NAME', 'OPERATOR_ADDRESS', 'OPERATOR_PHONE', 'PRIVACY_EMAIL'] as const;

/** PEM text may come with real line breaks, with "\n" or as base64 of the whole file. */
function pem(text: string): string {
  const plain = text.includes('-----BEGIN') ? text : Buffer.from(text, 'base64').toString('utf8');
  if (!plain.includes('-----BEGIN')) throw new Error('is not a PEM key');
  return plain.replaceAll('\\n', '\n').trim();
}

const accountSchema = z.object({
  client_email: z.string(),
  private_key: z.string(),
  token_uri: z.string().default('https://oauth2.googleapis.com/token'),
});
function serviceAccount(text: string): NonNullable<GoogleConfig['serviceAccount']> {
  const json = text.trimStart().startsWith('{') ? text : Buffer.from(text, 'base64').toString('utf8');
  const a = accountSchema.parse(JSON.parse(json));
  return { clientEmail: a.client_email, privateKey: pem(a.private_key), tokenUri: a.token_uri };
}

function smtp(url: string): NonNullable<MailConfig['smtp']> {
  const u = new URL(url);
  const secure = u.protocol === 'smtps:';
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : secure ? 465 : 587,
    secure,
    ...(u.username ? { user: decodeURIComponent(u.username), password: decodeURIComponent(u.password) } : {}),
  };
}

/** Folder of the repository when the server runs from a checkout, otherwise the working directory. */
export function projectRoot(from = process.cwd()): string {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'brand.json')) && existsSync(join(dir, 'package.json'))) return dir;
    if (dirname(dir) === dir) return resolve(from);
  }
}

/** Reasons why these settings are not good enough for a server that real families use. */
function publicProblems(e: Env, raw: Record<string, string>, publicUrl: string): string[] {
  const out: string[] = [];
  const keysHint = 'Create your own with: npm run cli -w @game/server -- keys';
  for (const name of Object.keys(DEV_SECRETS) as SecretName[]) {
    const value = raw[name];
    if (!value) out.push(`${name} is missing. ${keysHint}`);
    else if (value === DEV_SECRETS[name] || EXAMPLE_SECRETS.includes(value))
      out.push(`${name} is a development value. ${keysHint}`);
    else if (value.split(',').some((part) => isWeakKey(part.split(':').at(-1) ?? '')))
      out.push(`${name} is too weak: it must be 32 random bytes. ${keysHint}`);
  }
  if (!e.DATABASE_URL) out.push('DATABASE_URL is missing: the embedded database is only for development');
  if (!publicUrl.startsWith('https://')) out.push('PUBLIC_URL must start with https://');
  if (!e.ADMIN_ORIGIN.startsWith('https://')) out.push('ADMIN_ORIGIN must start with https://');
  if (e.HARNESS_ORIGINS?.length) out.push('HARNESS_ORIGINS is only for development and tests');
  if (e.EMAIL_VERIFICATION === 'optional') out.push('EMAIL_VERIFICATION must be required');
  if (e.INTEGRITY_MODE === 'dev')
    out.push('INTEGRITY_MODE=dev accepts proofs that anybody can make: use monitor or enforce');
  return out;
}

const isExample = (value: string): boolean => /example\.(com|org)/.test(value);

function productionProblems(e: Env): string[] {
  const out: string[] = [];
  if (e.INTEGRITY_MODE !== 'enforce') out.push('INTEGRITY_MODE must be enforce');
  if (e.STORE_PROVIDERS.includes('sandbox'))
    out.push('STORE_PROVIDERS contains sandbox, which gives paid content away');
  if (!e.APPLE_TEAM_ID && !e.GOOGLE_SERVICE_ACCOUNT)
    out.push('Neither APPLE_TEAM_ID nor GOOGLE_SERVICE_ACCOUNT is set: no device could prove that it is genuine');
  if (e.APPLE_TEAM_ID && e.APPLE_BUNDLE_ID.startsWith('com.example.')) out.push('APPLE_BUNDLE_ID is still the example');
  if (e.APPLE_TEAM_ID && e.APPLE_ATTEST_ENV !== 'production') out.push('APPLE_ATTEST_ENV must be production');
  if (e.GOOGLE_SERVICE_ACCOUNT && e.GOOGLE_PACKAGE_NAME.startsWith('com.example.'))
    out.push('GOOGLE_PACKAGE_NAME is still the example');
  if (e.GOOGLE_SERVICE_ACCOUNT && !e.GOOGLE_CERT_SHA256.length)
    out.push('GOOGLE_CERT_SHA256 is missing: repackaged apps could not be told apart');
  if (e.STORE_PROVIDERS.includes('google') && !(e.GOOGLE_PUBSUB_AUDIENCE && e.GOOGLE_PUBSUB_ACCOUNT))
    out.push(
      'GOOGLE_PUBSUB_AUDIENCE or GOOGLE_PUBSUB_ACCOUNT is missing: nobody would tell us what was paid when the phone is gone',
    );
  if (e.STORE_PROVIDERS.includes('apple') && !(e.APPLE_API_ISSUER_ID && e.APPLE_API_KEY_ID && e.APPLE_API_PRIVATE_KEY))
    out.push(
      'APPLE_API_ISSUER_ID, APPLE_API_KEY_ID or APPLE_API_PRIVATE_KEY is missing: nobody could ask Apple which money went back',
    );
  if (e.MAIL_PROVIDER !== 'smtp')
    out.push('MAIL_PROVIDER must be smtp: nobody could confirm an address or reset a password');
  if (isExample(e.MAIL_FROM)) out.push('MAIL_FROM is still the example: no letter would arrive');
  for (const name of OPERATOR) {
    if (!e[name])
      out.push(
        `${name} is missing: the first letter to a parent has to say who we are. Fill in infra/operator.env: \`node infra/pages.mjs\` creates it`,
      );
    else if (isExample(e[name])) out.push(`${name} is still an example`);
  }
  if (e.RATE_LIMIT_SCALE > 4) out.push('RATE_LIMIT_SCALE is for tests');
  if (e.WORK_BITS !== undefined && e.WORK_BITS < 12) out.push('WORK_BITS must be at least 12');
  return out;
}

export function loadConfig(
  environment: Record<string, string | undefined> = process.env,
  root = projectRoot(),
): ServerConfig {
  // "NAME=" in an .env file means "not set"
  const raw = Object.fromEntries(Object.entries(environment).filter((e): e is [string, string] => !!e[1]?.trim()));
  // the image on a real machine, and somebody forgot to say what kind of server it is: rather too strict than open
  if (raw.NODE_ENV === 'production') raw.APP_ENV ??= 'production';
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  const e = parsed.data;
  const local = e.APP_ENV === 'development' || e.APP_ENV === 'test';
  const publicUrl = (e.PUBLIC_URL ?? `http://localhost:${e.PORT}`).replace(/\/+$/, '');
  const problems = local ? [] : publicProblems(e, raw, publicUrl);
  if (e.APP_ENV === 'production') problems.push(...productionProblems(e));

  const attempt = <T>(name: string, make: () => T): T | undefined => {
    try {
      return make();
    } catch (error) {
      problems.push(`${name}: ${(error as Error).message}`);
      return undefined;
    }
  };
  const secret = (name: SecretName): string => raw[name] ?? DEV_SECRETS[name];
  const data = attempt('DATA_KEYS', () => parseKeyRing(secret('DATA_KEYS')));
  const lookup = attempt('LOOKUP_KEY', () => parseKeyRing(`lookup:${secret('LOOKUP_KEY')}`));
  const peppers = attempt('PASSWORD_PEPPERS', () => parseKeyRing(secret('PASSWORD_PEPPERS')));

  if (e.STORE_PROVIDERS.includes('apple') && !e.APPLE_TEAM_ID)
    problems.push('STORE_PROVIDERS contains apple, but APPLE_TEAM_ID is missing');
  // receipts of the sandbox name no app
  if (e.STORE_PROVIDERS.includes('apple') && e.APPLE_STORE_ENVS.includes('production') && !e.APPLE_APP_ID)
    problems.push('APPLE_APP_ID is missing: the number of the app in App Store Connect, General, App Information');
  if (e.STORE_PROVIDERS.includes('google') && !e.GOOGLE_SERVICE_ACCOUNT)
    problems.push('STORE_PROVIDERS contains google, but GOOGLE_SERVICE_ACCOUNT is missing');
  if (e.ATLAS_PROVIDER === 'overpass' && !e.ATLAS_OVERPASS_URL)
    problems.push('ATLAS_PROVIDER=overpass needs ATLAS_OVERPASS_URL of your own Overpass server');
  if (e.MAIL_PROVIDER === 'smtp' && !e.SMTP_URL) problems.push('MAIL_PROVIDER=smtp needs SMTP_URL');

  const apiKey = e.APPLE_API_PRIVATE_KEY;
  const appleKey = apiKey ? attempt('APPLE_API_PRIVATE_KEY', () => pem(apiKey)) : undefined;
  const account = e.GOOGLE_SERVICE_ACCOUNT;
  const googleAccount = account ? attempt('GOOGLE_SERVICE_ACCOUNT', () => serviceAccount(account)) : undefined;
  const smtpUrl = e.SMTP_URL;
  const smtpServer = smtpUrl ? attempt('SMTP_URL', () => smtp(smtpUrl)) : undefined;
  if (problems.length || !data || !lookup || !peppers) throw new ConfigError(problems);

  const dataDir = resolve(root, e.DATA_DIR);
  const operator = OPERATOR.map((name) => e[name]);
  return {
    env: e.APP_ENV,
    local,
    version: process.env.npm_package_version ?? '0.1.0',
    host: e.HOST,
    port: e.PORT,
    publicUrl,
    trustProxy: e.TRUST_PROXY,
    logLevel: e.LOG_LEVEL ?? (e.APP_ENV === 'test' ? 'silent' : 'info'),
    ...(e.DATABASE_URL ? { databaseUrl: e.DATABASE_URL } : {}),
    dataDir,
    assetsDir: resolve(root, e.ASSETS_DIR),
    adminDir: resolve(root, e.ADMIN_DIR),
    adminOrigin: e.ADMIN_ORIGIN,
    origins: [
      ...new Set([
        e.ADMIN_ORIGIN,
        ...(local ? (e.HARNESS_ORIGINS ?? ['http://localhost:8081', 'http://localhost:4173']) : []),
      ]),
    ],
    keys: { data, lookup: lookup.newest.key, peppers },
    scrypt: e.APP_ENV === 'test' ? { logN: 8, r: 8, p: 1 } : { logN: 15, r: 8, p: 3 },
    integrity: { mode: e.INTEGRITY_MODE, devKey: e.INTEGRITY_DEV_KEY },
    store: { providers: [...new Set(e.STORE_PROVIDERS)] },
    ...(e.APPLE_TEAM_ID
      ? {
          apple: {
            teamId: e.APPLE_TEAM_ID,
            bundleId: e.APPLE_BUNDLE_ID,
            ...(e.APPLE_APP_ID ? { appId: e.APPLE_APP_ID } : {}),
            attestEnvironment: e.APPLE_ATTEST_ENV,
            storeEnvironments: e.APPLE_STORE_ENVS,
            ...(appleKey && e.APPLE_API_ISSUER_ID && e.APPLE_API_KEY_ID
              ? { api: { issuerId: e.APPLE_API_ISSUER_ID, keyId: e.APPLE_API_KEY_ID, privateKey: appleKey } }
              : {}),
          },
        }
      : {}),
    ...(googleAccount || e.GOOGLE_CERT_SHA256.length
      ? {
          google: {
            packageName: e.GOOGLE_PACKAGE_NAME,
            certificates: e.GOOGLE_CERT_SHA256.map((c) => c.replaceAll(':', '').toLowerCase()),
            ...(googleAccount ? { serviceAccount: googleAccount } : {}),
            ...(e.GOOGLE_PUBSUB_AUDIENCE && e.GOOGLE_PUBSUB_ACCOUNT
              ? { pubsub: { audience: e.GOOGLE_PUBSUB_AUDIENCE, serviceAccount: e.GOOGLE_PUBSUB_ACCOUNT } }
              : {}),
          },
        }
      : {}),
    mail: {
      provider: e.MAIL_PROVIDER,
      from: e.MAIL_FROM,
      outboxDir: join(dataDir, 'mail'),
      ...(smtpServer ? { smtp: smtpServer } : {}),
    },
    operator: operator.every(Boolean) ? operator.join(', ') : null,
    receiptYears: e.RECEIPT_YEARS,
    atlas: {
      provider: e.ATLAS_PROVIDER,
      ...(e.ATLAS_OVERPASS_URL ? { overpassUrl: e.ATLAS_OVERPASS_URL } : {}),
      ...(e.ATLAS_FILES_DIR ? { filesDir: resolve(root, e.ATLAS_FILES_DIR) } : {}),
      userAgent: e.ATLAS_USER_AGENT,
      cacheDir: e.ATLAS_CACHE_DIR ? resolve(root, e.ATLAS_CACHE_DIR) : join(dataDir, 'atlas'),
      refreshDays: e.ATLAS_REFRESH_DAYS,
    },
    emailVerification: e.EMAIL_VERIFICATION ?? (local ? 'optional' : 'required'),
    workBits: e.WORK_BITS ?? (e.APP_ENV === 'test' ? 4 : local ? 8 : 16),
    limitScale: e.RATE_LIMIT_SCALE,
  };
}
