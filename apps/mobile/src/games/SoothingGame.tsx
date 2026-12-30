/** One small game for each feeling. It fills its parent, lies over the 3D picture and leaves the middle third free for the creature. */
import type { MiniGameId, MiniGameSpec } from '@game/core';
import { bigBreaths } from './models/big-breaths.ts';
import { lullaby } from './models/lullaby.ts';
import { copycat, nightLights } from './models/row.ts';
import { statue } from './models/statue.ts';
import { tickleBubbles } from './models/tickle-bubbles.ts';
import { tippyTap } from './models/tippy-tap.ts';
import { warmHeart } from './models/warm-heart.ts';
import { LULLABY } from './numbers.ts';
import { Play } from './Play.tsx';
import { BigBreaths } from './toys/BigBreaths.tsx';
import { Copycat } from './toys/Copycat.tsx';
import { Lullaby } from './toys/Lullaby.tsx';
import { NightLights } from './toys/NightLights.tsx';
import { Statue } from './toys/Statue.tsx';
import { TickleBubbles } from './toys/TickleBubbles.tsx';
import { TippyTap } from './toys/TippyTap.tsx';
import { WarmHeart } from './toys/WarmHeart.tsx';

export interface SoothingGameProps {
  spec: MiniGameSpec;
  /** Key of the creature on the stage, for its small answers. */
  creature: string;
  /** species.tint */
  tint: readonly [string, string];
  /** The same number gives the same game. Left out: a new one every time. */
  seed?: number;
  /** 0-1, how much is done. The Mist gets a little thinner with it. */
  onProgress?(share: number): void;
  /** Exactly once, 0-1. Afterwards the game shows nothing any more. */
  onDone(score: number): void;
}

/** Every game with its rules and its picture. */
const GAMES: Record<MiniGameId, (props: SoothingGameProps) => React.ReactElement> = {
  'big-breaths': (props) => (
    <Play {...props} model={bigBreaths} Toys={BigBreaths} say={() => 'games.big-breaths.say'} />
  ),
  'warm-heart': (props) => <Play {...props} model={warmHeart} Toys={WarmHeart} say={() => 'games.warm-heart.say'} />,
  statue: (props) => (
    <Play {...props} model={statue} Toys={Statue} say={(_, big) => (big ? 'games.statue.look' : 'games.statue.say')} />
  ),
  'night-lights': (props) => (
    <Play
      {...props}
      model={nightLights}
      Toys={NightLights}
      say={({ showing }) => (showing === null ? 'games.night-lights.turn' : 'games.night-lights.say')}
    />
  ),
  'tickle-bubbles': (props) => (
    <Play {...props} model={tickleBubbles} Toys={TickleBubbles} say={() => 'games.tickle-bubbles.say'} />
  ),
  'tippy-tap': (props) => (
    <Play
      {...props}
      model={tippyTap}
      Toys={TippyTap}
      say={(_, big) => (big ? 'games.tippy-tap.dots' : 'games.tippy-tap.say')}
    />
  ),
  copycat: (props) => (
    <Play
      {...props}
      model={copycat}
      Toys={Copycat}
      say={({ showing }) => (showing === null ? 'games.copycat.turn' : 'games.copycat.say')}
    />
  ),
  lullaby: (props) => (
    <Play
      {...props}
      model={lullaby}
      Toys={Lullaby}
      say={({ time, whispered }) => (time - whispered < LULLABY.whisper ? 'games.slowly' : 'games.lullaby.say')}
    />
  ),
};

/** A new round is a new `key`. */
export const SoothingGame = (props: SoothingGameProps): React.ReactNode => GAMES[props.spec.id](props);
