/**
 * Whom do the buttons of the headphones obey? Android gives them to the app with a media session that has made a sound last, and the game clicks
 * all the time. So the game must have none, or a podcast could not be paused any more: apps/mobile/plugins/repair-sound.gradle.
 */
import { execFile } from 'node:child_process';

const EVERY_MS = 60_000;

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
  /** The most sessions that it had at one time. */
  sessions: number;
  begun: number;
  /** The most sounds at one time. */
  sounds: number;
}
/** What the finger says about it, and whether it is content. */
export function verdict({ sessions, begun, sounds }: Heard): { well: boolean; words: string } {
  if (sessions || begun)
    return {
      well: false,
      words: `the phone knew ${sessions} media sessions of ours at one time, and ${begun} have begun: the buttons of the headphones go to the game (was this app built with plugins/repair-sound.gradle?)`,
    };
  // no player, no session: that would prove nothing
  if (!sounds) return { well: false, words: 'nobody has heard the game, so its media sessions could not be counted' };
  return { well: true, words: `the phone knows 0 media sessions of ours, and up to ${sounds} sounds at one time` };
}

export interface Ear {
  /** Listens for the last time. */
  end(log: string[]): Promise<Heard>;
}
/** Asks now and then while somebody plays: at the end of the day the game may be silent. */
export function ear(app: string): Ear {
  const most = { sessions: 0, sounds: 0 };
  let asks: Promise<void> | null = null;
  const ask = async (): Promise<void> => {
    const all = await new Promise<string>((done) => {
      const words = `cmd package list packages -U ${app}; dumpsys media_session; dumpsys audio`;
      // a phone that does not answer now is asked again
      execFile('adb', ['shell', words], { maxBuffer: 1e8, timeout: EVERY_MS }, (_, said) => done(said));
    });
    const uid = all.split('\n').flatMap((line) => new RegExp(`^package:${app} uid:(\\d+)`).exec(line)?.[1] ?? [])[0];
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
  return {
    async end(log) {
      clearInterval(again);
      // one that is still under way began earlier
      await asks;
      await listen();
      return { ...most, begun: begun(log, app) };
    },
  };
}
