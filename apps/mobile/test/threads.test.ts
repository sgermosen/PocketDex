import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createThreads, MARKED, ourCode } from './support/threads.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const MOVES = /worklet|reanimated|gesture-handler|react-native-skia/;

describe('the thread that draws', () => {
  it('calls nothing that only the app knows', { timeout: 60_000 }, () => {
    const files = globSync('apps/mobile/src/**/*.{ts,tsx}', { cwd: root }).filter((file) =>
      MOVES.test(ourCode.read(file)),
    );
    expect(files.length).toBeGreaterThan(150);
    const threads = createThreads(ourCode);
    expect(files.flatMap((file) => threads.faultsIn(file))).toEqual([]);
  });

  it('gets from the libraries only what carries the mark there', () => {
    const missing = Object.entries(MARKED).flatMap(([library, names]) => {
      const files = globSync(`node_modules/${library}/src/**/*.{ts,tsx}`, { cwd: root }).map((file) =>
        readFileSync(join(root, file), 'utf8'),
      );
      // some of them are described several times before they are written
      const marked = (name: string): boolean =>
        files
          .flatMap((file) => file.split(new RegExp(`export (?:const|function) ${name}\\b`)).slice(1))
          .some((after) => /['"]worklet['"]/.test(after.split(/\nexport /)[0]!));
      return names.filter((name) => !marked(name)).map((name) => `${library}: ${name}`);
    });
    expect(missing).toEqual([]);
  });
});

describe('a file that would end the app on a phone', () => {
  const HEAD = `
    import { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
    import { scheduleOnRN } from 'react-native-worklets';
    import { usePanGesture } from 'react-native-gesture-handler';
  `;
  const faults = (body: string, others: Record<string, string> = {}): string[] => {
    const files: Record<string, string> = { 'a.tsx': HEAD + body, ...others };
    const threads = createThreads({
      read: (file) => files[file]!,
      find: (_from, source) => (source.startsWith('./') ? source.slice(2) : null),
    });
    return threads.faultsIn('a.tsx').map((fault) => fault.replace(/^a\.tsx:\d+ /, ''));
  };

  it('is noticed when a spring calls what somebody has given it', () => {
    // this ended the app at every sheet that was closed, on 30 December 2026
    const spring = (end: string): string => `
      export function glide(to: number, done?: () => void): number {
        'worklet';
        const finish = (finished?: boolean) => {
          'worklet';
          if (finished && done) ${end};
        };
        return withSpring(to, {}, finish);
      }`;
    expect(faults(spring('done()'))).toEqual(['calls done, and nothing says that it is a worklet']);
    expect(faults(spring('scheduleOnRN(done)'))).toEqual([]);
  });

  it('is noticed when a function without the mark comes from another file, also around a corner', () => {
    const body = `
      import { half } from './corner.ts';
      export const Box = () => useAnimatedStyle(() => ({ opacity: half(1) }));`;
    const corner = { 'corner.ts': `export { half } from './half.ts';` };
    const plain = { ...corner, 'half.ts': 'export const half = (n: number) => n / 2;' };
    const marked = { ...corner, 'half.ts': `export function half(n: number) { 'worklet'; return n / 2; }` };
    expect(faults(body, plain)).toEqual(['calls half, and nothing says that it is a worklet']);
    expect(faults(body, marked)).toEqual([]);
  });

  it('is noticed when an animation gets a name that is no worklet', () => {
    const body = (done: string): string => `
      export function Fade({ onEnd }: { onEnd: () => void }) {
        const seen = useSharedValue(0);
        const end = () => scheduleOnRN(onEnd);
        seen.value = withTiming(1, {}, ${done});
      }`;
    expect(faults(body('onEnd'))).toEqual(['hands over onEnd, and nothing says that it is a worklet']);
    // the plugin finds the function behind a name in the same file
    expect(faults(body('end'))).toEqual([]);
  });

  it('is noticed when a gesture calls the app, unless it stays with the app', () => {
    const body = (where: string): string => `
      export const Drag = ({ tell }: { tell: { move(x: number): void } }) =>
        usePanGesture({ ${where} onUpdate: (event) => { tell.move(event.x); } });`;
    expect(faults(body(''))).toEqual(['calls tell.move, and nothing says that it is a worklet']);
    expect(faults(body('runOnJS: true,'))).toEqual([]);
  });

  it('is noticed when it keeps something where nobody sees it, or sends a function home that was made there', () => {
    const body = (inside: string): string => `
      import { useRef } from 'react';
      export function Count({ onEnd }: { onEnd: () => void }) {
        const times = useRef(0);
        const all = useSharedValue(0);
        const seen = { times: 0 };
        return useAnimatedStyle(() => { ${inside} return {}; });
      }`;
    expect(faults(body('all.value += times.current;'))).toEqual([
      'takes times along. A ref is copied once and never hears of changes: useSharedValue',
    ]);
    expect(faults(body('seen.times += 1;'))).toEqual(['changes seen.times. That is only a copy: useSharedValue']);
    expect(faults(body('scheduleOnRN(() => onEnd());'))).toContain(
      'sends a function home that was made here. Make it outside',
    );
    expect(faults(body('let n = 0; n += 1; all.value = n; scheduleOnRN(onEnd);'))).toEqual([]);
  });

  it('is noticed when a hook that asks for worklets gets something else', () => {
    const body = (down: string): string => `
      import { useFinger } from './finger.ts';
      export const Toy = ({ poke }: { poke: () => void }) => useFinger({}, { down: ${down} }, null);`;
    const finger = {
      'finger.ts': `export function useFinger(room: object, { down }: { down: () => void }, aim: null) { return () => { 'worklet'; down(); }; }`,
    };
    expect(faults(body('poke'), finger)).toEqual(['hands over poke, and nothing says that it is a worklet']);
    expect(faults(body('() => scheduleOnRN(poke)'), finger)).toEqual(["hands over down, and it has no mark 'worklet'"]);
    expect(faults(body(`() => { 'worklet'; scheduleOnRN(poke); }`), finger)).toEqual([]);
  });
});
