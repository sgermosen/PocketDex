/** One small game for each feeling. It fills its parent, lies over the 3D picture and leaves the middle third free for the creature. */
import type { MiniGameId, MiniGameSpec } from '@game/core';
import { MODELS } from './models/index.ts';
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
    <Play {...props} model={MODELS['big-breaths']} Toys={BigBreaths} say={() => 'games.big-breaths.say'} />
  ),
  'warm-heart': (props) => (
    <Play {...props} model={MODELS['warm-heart']} Toys={WarmHeart} say={() => 'games.warm-heart.say'} />
  ),
  statue: (props) => (
    <Play
      {...props}
      model={MODELS.statue}
      Toys={Statue}
      say={(_, big) => (big ? 'games.statue.look' : 'games.statue.say')}
    />
  ),
  'night-lights': (props) => (
    <Play
      {...props}
      model={MODELS['night-lights']}
      Toys={NightLights}
      say={({ showing }) => (showing === null ? 'games.night-lights.turn' : 'games.night-lights.say')}
    />
  ),
  'tickle-bubbles': (props) => (
    <Play {...props} model={MODELS['tickle-bubbles']} Toys={TickleBubbles} say={() => 'games.tickle-bubbles.say'} />
  ),
  'tippy-tap': (props) => (
    <Play
      {...props}
      model={MODELS['tippy-tap']}
      Toys={TippyTap}
      say={(_, big) => (big ? 'games.tippy-tap.dots' : 'games.tippy-tap.say')}
    />
  ),
  copycat: (props) => (
    <Play
      {...props}
      model={MODELS.copycat}
      Toys={Copycat}
      say={({ showing }) => (showing === null ? 'games.copycat.turn' : 'games.copycat.say')}
    />
  ),
  lullaby: (props) => (
    <Play
      {...props}
      model={MODELS.lullaby}
      Toys={Lullaby}
      // the same in other words, whenever somebody is in a hurry. What nobody has to hear again only stays there
      say={({ hasty }) => (hasty % 2 ? 'games.slowly' : 'games.lullaby.say')}
    />
  ),
};

/** A new round is a new `key`. */
export const SoothingGame = (props: SoothingGameProps): React.ReactNode => GAMES[props.spec.id](props);
