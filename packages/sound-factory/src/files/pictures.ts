/** Draws what a file sounds like: a spectrogram from 20 Hz to 20 kHz and the waveform below it. */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { SCRATCH } from './build.ts';
import { ffmpeg } from './ffmpeg.ts';

export async function drawSound(path: string): Promise<string> {
  const folder = join(SCRATCH, 'pictures');
  mkdirSync(folder, { recursive: true });
  const picture = join(folder, `${basename(path, '.m4a')}.png`);
  const drawing = [
    '[0:a]aformat=channel_layouts=mono,asplit[a][b]',
    '[a]showspectrumpic=s=1400x600:legend=0:fscale=log:scale=log:color=magma[spectrum]',
    '[b]showwavespic=s=1400x160:colors=0x8fb8de:scale=sqrt[wave]',
    '[spectrum][wave]vstack',
  ].join(';');
  await ffmpeg(['-y', '-i', path, '-filter_complex', drawing, '-frames:v', '1', picture]);
  return picture;
}
