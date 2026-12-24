import { spawn } from 'node:child_process';

const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg';

/** Feeds ffmpeg with bytes and collects what it writes to its output. */
export function ffmpeg(options: readonly string[], input?: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, ['-hide_banner', '-nostdin', '-v', 'error', ...options]);
    const out: Buffer[] = [];
    let complaints = '';
    child.stdout.on('data', (part: Buffer) => out.push(part));
    child.stderr.on('data', (part: Buffer) => {
      complaints += part.toString();
    });
    child.on('error', (error: NodeJS.ErrnoException) =>
      reject(
        error.code === 'ENOENT'
          ? new Error('ffmpeg is missing. Install it (apt install ffmpeg, brew install ffmpeg) or set FFMPEG_PATH.')
          : error,
      ),
    );
    child.on('close', (code) =>
      code === 0
        ? resolve(Buffer.concat(out))
        : reject(new Error(`ffmpeg stopped with code ${code}: ${complaints.trim()}`)),
    );
    // ffmpeg may close its input early when it fails; the exit code tells the story
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}

/** The version is part of the cache key: another encoder writes other files. */
export async function ffmpegVersion(): Promise<string> {
  const text = (await ffmpeg(['-version'])).toString();
  return /version (\S+)/.exec(text)?.[1] ?? 'unknown';
}
