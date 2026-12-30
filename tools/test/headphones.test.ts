import { describe, expect, it } from 'vitest';
import { begun, sessions, sounds, verdict } from '../finger/headphones.ts';

const APP = 'com.example.game';
/** As Android 15 writes it. */
const SESSIONS = `MEDIA SESSION SERVICE (dumpsys media_session)

User Records:
  Media button session is ${APP}/androidx.media3.session.id.ExpoAudioBasicMediaSession_81/7 (userId=0)
  Sessions Stack - have 3 sessions:
    androidx.media3.session.id.ExpoAudioBasicMediaSession_81 ${APP}/androidx.media3.session.id.ExpoAudioBasicMediaSession_81/7 (userId=0)
      ownerPid=6356, ownerUid=10190, userId=0
      package=${APP}
      active=true
    androidx.media3.session.id.ExpoAudioBasicMediaSession_93 ${APP}/androidx.media3.session.id.ExpoAudioBasicMediaSession_93/8 (userId=0)
      ownerPid=6356, ownerUid=10190, userId=0
      package=${APP}
      active=true
    podcast com.example.podcast/podcast/3 (userId=0)
      package=com.example.podcast
Audio playback (lastly played comes first)
  uid=10190 packages=${APP} `;
const SOUNDS = `  players:
  AudioPlaybackConfiguration piid:15 deviceId:3 type:android.media.AudioTrack u/pid:10190/6356 state:started attr:AudioAttributes: usage=USAGE_MEDIA sessionId:89 mutedState:none
  AudioPlaybackConfiguration piid:23 deviceId:0 type:android.media.AudioTrack u/pid:10190/6356 state:paused attr:AudioAttributes: usage=USAGE_MEDIA sessionId:97 mutedState:none
  AudioPlaybackConfiguration piid:31 deviceId:3 type:android.media.AudioTrack u/pid:101901/700 state:started attr:AudioAttributes: usage=USAGE_MEDIA sessionId:99 mutedState:none`;

describe('the buttons of the headphones', () => {
  it('are asked for in what Android knows, and other apps do not count', () => {
    expect(sessions(SESSIONS, APP)).toBe(2);
    expect(sessions(SESSIONS, 'com.example')).toBe(0);
    expect(sounds(SOUNDS, '10190')).toBe(1);
  });

  it('are lost in one moment, too, and that stands in the log', () => {
    const line = (app: string) =>
      `12-30 11:20:44.325   600   820 I MediaSessionStack: addSession to bottom of stack | record: ${app}/some.tag/7 (userId=0)`;
    expect(begun([line(APP), line(`${APP}.dev`), line('com.example.podcast'), 'something else'], APP)).toBe(1);
  });

  it('belong to the family only when the game was heard and had no session', () => {
    expect(verdict({ sessions: 0, begun: 0, sounds: 3 })).toMatchObject({ well: true });
    expect(verdict({ sessions: 1, begun: 1, sounds: 3 }).words).toContain('1 media sessions of ours');
    expect(verdict({ sessions: 0, begun: 4, sounds: 3 }).well, 'one that was closed at once').toBe(false);
    expect(verdict({ sessions: 0, begun: 0, sounds: 0 }).well, 'a silent game proves nothing').toBe(false);
  });
});
