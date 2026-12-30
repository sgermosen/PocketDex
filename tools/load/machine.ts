/** How busy everybody is while the phones play: the containers of the rehearsal, the machine, and the tool itself. */
import { execFile } from 'node:child_process';
import { cpus } from 'node:os';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { promisify } from 'node:util';
import type { Sample, Use } from './report.ts';

const EVERY_MS = 10_000;
const run = promisify(execFile);

/** '512.3MiB / 768MiB' → [512.3, 768] */
export function megabytes(text: string): number[] {
  const units: Record<string, number> = { B: 1 / 1024 ** 2, KiB: 1 / 1024, MiB: 1, GiB: 1024 };
  return [...text.matchAll(/([\d.]+)\s*(B|KiB|MiB|GiB)/g)].map(([, n, unit]) => Number(n) * units[unit!]!);
}

/** One line of `docker stats --format json`. `processors`: how many of them this container may use. */
export function readUse(line: { CPUPerc: string; MemUsage: string }, processors: number): Use {
  const [used = 0, allowed = 0] = megabytes(line.MemUsage);
  return {
    processor: Number.parseFloat(line.CPUPerc) / 100 / processors,
    memory: allowed ? used / allowed : 0,
    megabytes: used,
  };
}

async function allowances(project: string): Promise<Map<string, number>> {
  const { stdout: ids } = await run('docker', [
    'ps',
    '--quiet',
    '--filter',
    `label=com.docker.compose.project=${project}`,
  ]);
  if (!ids.trim()) return new Map();
  const { stdout } = await run('docker', [
    'inspect',
    '--format',
    '{{.Name}} {{.HostConfig.NanoCpus}}',
    ...ids.trim().split('\n'),
  ]);
  return new Map(
    stdout
      .trim()
      .split('\n')
      .map((line) => line.replace(/^\//, '').split(' ') as [string, string])
      .map(([name, nano]) => [name, Number(nano) / 1e9 || cpus().length]),
  );
}

async function look(project: string): Promise<Record<string, Use>> {
  // asked anew every time: a server that was started again is another container
  const names = await allowances(project);
  if (!names.size) return {};
  const { stdout } = await run('docker', ['stats', '--no-stream', '--format', 'json', ...names.keys()]);
  const lines = stdout
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as { Name: string; CPUPerc: string; MemUsage: string });
  return Object.fromEntries(
    lines.map((line) => [
      line.Name.slice(project.length + 1).replace(/-1$/, ''),
      readUse(line, names.get(line.Name) ?? 1),
    ]),
  );
}

const times = (): { busy: number; all: number } => {
  const each = cpus().map(({ times: t }) => ({ idle: t.idle, all: t.user + t.nice + t.sys + t.irq + t.idle }));
  const all = each.reduce((n, t) => n + t.all, 0);
  return { all, busy: all - each.reduce((n, t) => n + t.idle, 0) };
};

/** Looks every ten seconds until stop() is called. Without a project of Docker it only sees the machine and the tool. */
export function watch(project: string | undefined): { samples: Sample[]; stop(): void } {
  const samples: Sample[] = [];
  const delay = monitorEventLoopDelay({ resolution: 20 });
  delay.enable();
  let before = { ...times(), own: process.cpuUsage(), at: Date.now() };
  let isLooking = false;
  const timer = setInterval(async () => {
    if (isLooking) return;
    isLooking = true;
    // somebody is just being started anew: the next look sees everybody again
    const containers = project ? await look(project).catch(() => ({})) : {};
    const now = { ...times(), own: process.cpuUsage(), at: Date.now() };
    const own = now.own.user + now.own.system - before.own.user - before.own.system;
    samples.push({
      at: now.at,
      machine: (now.busy - before.busy) / Math.max(1, now.all - before.all),
      tool: { processors: own / 1_000 / Math.max(1, now.at - before.at), lateMs: delay.max / 1e6 },
      containers,
    });
    delay.reset();
    before = now;
    isLooking = false;
  }, EVERY_MS);
  return {
    samples,
    stop() {
      clearInterval(timer);
      delay.disable();
    },
  };
}
