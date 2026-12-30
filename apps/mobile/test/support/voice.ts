/** A player that remembers what it was told. */
import type { AssetSource } from '../../src/contracts/services.ts';
import type { Voice } from '../../src/services/shared/mixer.ts';

export class PretendVoice implements Voice {
  readonly source: AssetSource;
  readonly loop: boolean;
  level = 1;
  speed = 1;
  on = false;
  released = false;
  constructor(source: AssetSource, loop: boolean) {
    this.source = source;
    this.loop = loop;
  }
  play = (): void => void (this.on = true);
  pause = (): void => void (this.on = false);
  rewind = (): void => undefined;
  volume = (value: number): void => void (this.level = value);
  rate = (value: number): void => void (this.speed = value);
  playing = (): boolean => this.on && !this.released;
  release = (): void => void (this.released = true);
}
