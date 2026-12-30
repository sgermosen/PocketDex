/**
 * Whom do the buttons of the headphones obey? Android gives them to the app with a media session that has made a sound last, and the game clicks
 * all the time. So the game must have none, or a podcast could not be paused any more: apps/mobile/plugins/repair-sound.gradle.
 */
import { execFile } from 'node:child_process';
import { filesIn } from '../native-privacy/bytes.mjs';

const EVERY_MS = 60_000;

/** What expo-audio calls the session of a player. The repaired library has no use for this text, and neither has the finished app then. */
const NAME = 'ExpoAudioBasicMediaSession_';
/** Was this app (.apk) built without plugins/repair-sound.gradle? Then nobody needs a phone to know who gets the buttons. */
export const opensSessions = (apk: Buffer): boolean =>
  [...filesIn(apk)].some(([name, file]) => /^classes\d*\.dex$/.test(name) && file.read().includes(NAME));

/** Did Android list its sessions at all? A phone that is too busy answers with something else, and that is not zero. */
export const listed = (dump: string): boolean => /Sessions Stack - have \d+ sessions/.test(dump);

/** Sessions of this app, from everything that Android knows about them (`dumpsys media_session`). */
export const sessions = (dump: string, app: string): number =>
  dump.split('\n').filter((line) => line.trim() === `package=${app}`).length;

/** Sounds of this app that can be heard at this moment (`dumpsys audio`). */
export const sounds = (dump: string, uid: string): number =>
  dump
    .split('\n')
    .filter((line) => line.includes('AudioPlaybackConfiguration') && line.includes(` u/pid:${uid}/`))
    .filter((line) => line.includes(' state:started ')).length;

/** Android writes a line for each session that begins, also when it ends in the same moment. */
export const begun = (log: string[], app: string): number =>
  log.filter((line) => line.includes(`addSession to bottom of stack | record: ${app}/`)).length;

export interface Heard {
  /** How often the phone has listed its sessions. */
  lists: number;
  /** The most sessions that it had at one time. */
  sessions: number;
  begun: number;
  /** The most sounds at one time. */
  sounds: number;
}
/** What the finger says about it, and whether it is content. */
export function verdict({ lists, sessions, begun, sounds }: Heard, old: boolean): { well: boolean; words: string } {
  if (sessions || begun || old)
    return {
      well: false,
      words: `the phone knew ${sessions} media sessions of ours at one time, and ${begun} have begun: the buttons of the headphones go to the game. ${
        old
          ? 'This app was built without plugins/repair-sound.gradle: it needs a new native build'
          : 'This app has the repair, so somebody else opens them: "adb shell dumpsys media_session" says who'
      }`,
    };
  if (!lists) return { well: false, words: 'the phone never said which media sessions it knows' };
  // no player, no session: that would prove nothing
  if (!sounds) return { well: false, words: 'nobody has heard the game, so its media sessions could not be counted' };
  return { well: true, words: `the phone knows 0 media sessions of ours, and up to ${sounds} sounds at one time` };
}

export interface Ear {
  /** Asks no more, also when the phone has ended. */
  stop(): void;
  /** Listens for the last time. */
  end(log: string[]): Promise<Heard>;
}
/** Asks now and then while somebody plays: at the end of the day the game may be silent. */
export function ear(app: string): Ear {
  const most = { lists: 0, sessions: 0, sounds: 0 };
  let asks: Promise<void> | null = null;
  const ask = async (): Promise<void> => {
    const all = await new Promise<string>((done) => {
      const words = `cmd package list packages -U ${app}; dumpsys media_session; dumpsys audio`;
      // a phone that does not answer now is asked again
      execFile('adb', ['shell', words], { maxBuffer: 1e8, timeout: EVERY_MS }, (_, said) => done(said));
    });
    const uid = all.split('\n').flatMap((line) => new RegExp(`^package:${app} uid:(\\d+)`).exec(line)?.[1] ?? [])[0];
    if (listed(all)) most.lists++;
    most.sessions = Math.max(most.sessions, sessions(all, app));
    if (uid) most.sounds = Math.max(most.sounds, sounds(all, uid));
  };
  const listen = (): Promise<void> => {
    asks ??= ask().finally(() => {
      asks = null;
    });
    return asks;
  };
  const again = setInterval(listen, EVERY_MS);
  const stop = (): void => clearInterval(again);
  return {
    stop,
    async end(log) {
      stop();
      // one that is still under way began earlier
      await asks;
      await listen();
      return { ...most, begun: begun(log, app) };
    },
  };
}
