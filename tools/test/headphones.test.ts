import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { begun, listed, opensSessions, sessions, sounds, verdict } from '../finger/headphones.ts';

const APP = 'com.example.game';
/**
 * Written by the code of Android 15 itself (`MediaSessionStack.dump`, `MediaSessionRecord.dump`, `AudioPlaybackConfiguration.dump`), which was run on a
 * computer with two apps: a podcast that is paused, and a game with a session for each of its sounds.
 */
const record = (app: string, tag: string, id: number): string => `    ${tag} ${app}/${tag}/${id} (userId=0)
      ownerPid=10197, ownerUid=10190, userId=0
      package=${app}
      launchIntent=null
      mediaButtonReceiver=null
      active=true
      flags=0
      rating type=0
      controllers: 0
      state=null
      audioAttrs=null
      volumeType=LOCAL, controlType=FIXED, max=0, current=0, volumeControlId=null
      metadata: null
      queueTitle=null, size=0
`;
const stack = (owner: string, records: string[]): string =>
  `  Media button session is ${owner}\n  Sessions Stack - have ${records.length} sessions:\n${records.join('')}`;
const PODCAST = record('com.example.podcast', 'podcast', 1);
const TAG = 'androidx.media3.session.id.ExpoAudioBasicMediaSession_';
const TAKEN = stack(`${APP}/${TAG}2/2 (userId=0)`, [PODCAST, record(APP, `${TAG}2`, 2), record(APP, `${TAG}3`, 3)]);
const LEFT_ALONE = stack('com.example.podcast/podcast/1 (userId=0)', [PODCAST]);
const sound = (uid: number, state: string): string =>
  `  AudioPlaybackConfiguration piid:23 deviceId:3 type:android.media.AudioTrack u/pid:${uid}/6356 state:${state} attr:AudioAttributes: usage=USAGE_MEDIA content=CONTENT_TYPE_MUSIC flags=0x800 tags= bundle=null sessionId:97 mutedState:none  FormatInfo{isSpatialized=false, channelMask=0x0, sampleRate=0}`;

describe('the buttons of the headphones', () => {
  it('are asked for in what Android knows, and other apps do not count', () => {
    expect(sessions(TAKEN, APP)).toBe(2);
    expect(sessions(LEFT_ALONE, APP)).toBe(0);
    expect(sessions(TAKEN, 'com.example')).toBe(0);
    const dump = [sound(10190, 'started'), sound(10190, 'paused'), sound(101901, 'started')].join('\n');
    expect(sounds(dump, '10190')).toBe(1);
  });

  it('are lost in one moment, too, and that stands in the log', () => {
    const line = (app: string) =>
      `12-30 11:20:44.325   600   820 I MediaSessionStack: addSession to bottom of stack | record: ${app}/${TAG}5/5 (userId=0)`;
    expect(begun([line(APP), line(`${APP}.dev`), line('com.example.podcast'), 'something else'], APP)).toBe(1);
  });

  it('belong to the family only when the game was heard and had no session', () => {
    const well = { lists: 9, sessions: 0, begun: 0, sounds: 3 };
    expect(verdict(well, false)).toMatchObject({ well: true });
    expect(verdict({ ...well, sessions: 1, begun: 1 }, false).words).toContain('1 media sessions of ours');
    expect(verdict({ ...well, begun: 4 }, false).well, 'one that was closed at once').toBe(false);
    expect(verdict({ ...well, sounds: 0 }, false).well, 'a silent game proves nothing').toBe(false);
  });

  it('are not counted as ours when the phone was too busy to say it', () => {
    expect(listed(LEFT_ALONE)).toBe(true);
    expect(listed("*** SERVICE 'media_session' DUMP TIMEOUT (10000ms) EXPIRED ***")).toBe(false);
    expect(verdict({ lists: 0, sessions: 0, begun: 0, sounds: 3 }, false).well).toBe(false);
  });

  it('go to every app that was built without the repair, and its code says so', () => {
    const work = mkdtempSync(join(tmpdir(), 'headphones-'));
    const app = (name: string, code: string): Buffer => {
      writeFileSync(join(work, 'classes.dex'), 'something else');
      writeFileSync(join(work, 'classes2.dex'), code.repeat(50));
      execFileSync('zip', ['-q', name, 'classes.dex', 'classes2.dex'], { cwd: work });
      return readFileSync(join(work, name));
    };
    try {
      expect(opensSessions(app('old.apk', 'a\0ExpoAudioBasicMediaSession_\0'))).toBe(true);
      expect(opensSessions(app('new.apk', 'a\0ExpoAudioLockScreenSession_\0'))).toBe(false);
    } finally {
      rmSync(work, { recursive: true });
    }
    expect(verdict({ lists: 9, sessions: 0, begun: 0, sounds: 3 }, true)).toMatchObject({ well: false });
  });
});
