/**
 * Two threads draw this app. One runs the app, the other moves the pictures (Reanimated calls it the UI thread), and what is marked as
 * 'worklet' or handed to an animation is copied over there. Whatever it uses comes along as a copy. A function without that mark
 * stays at home: when the drawing thread calls it, the app ends. The browser has one thread only and never shows anything of this.
 *
 * So the app goes through the same plugin as for a phone, and every call on the drawing thread is followed to where it comes from.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import type { NodePath, types as t } from '@babel/core';
import * as babel from '@babel/core';

const { types: is, traverse } = babel;
const plugin = createRequire(import.meta.url).resolve('react-native-worklets/plugin');

type Path<Node extends t.Node = t.Node> = NodePath<Node>;
type Scope = Path['scope'];
type Binding = NonNullable<ReturnType<Scope['getBinding']>>;

/** What somebody would find who follows a name home. */
interface Home {
  /** `guest`: a parameter or something out of a hook. Nobody can see from here whether it may be called over there. */
  is: 'worklet' | 'plain' | 'library' | 'guest' | 'ref' | 'global' | 'data';
  where?: string;
}

export interface Code {
  /** The text of a file. */
  read(file: string): string;
  /** Where an import leads, or null when it leaves this repository. */
  find(from: string, source: string): string | null;
}

/** Functions that take worklets, and which of their arguments. An inline function gets the mark by itself, a name does not always. */
const TAKES: Record<string, readonly number[]> = {
  withTiming: [2],
  withSpring: [2],
  withDecay: [1],
  withRepeat: [3],
  scheduleOnUI: [0],
  useFrameCallback: [0],
  useAnimatedStyle: [0],
  useAnimatedProps: [0],
  useDerivedValue: [0],
  useAnimatedReaction: [0, 1],
};
/** Our own hooks that promise the same for every function in one of their arguments. */
const TAKES_HANDS: Record<string, number> = { useFinger: 1 };
/** Functions that travel in an object, and the file in which all of this name have to carry the mark. */
const TRAVELS: Record<string, string> = { move: 'apps/mobile/src/fx/recipes.ts' };
/** These carry the mark in their own library, or live in the engine on both sides. */
export const MARKED = {
  'react-native-reanimated': [
    ...['cancelAnimation', 'clamp', 'interpolate', 'interpolateColor'],
    ...['withDecay', 'withDelay', 'withRepeat', 'withSequence', 'withSpring', 'withTiming'],
  ],
  'react-native-worklets': ['scheduleOnRN'],
  '@shopify/react-native-skia': ['notifyChange', 'rect', 'rrect', 'vec'],
} as const;
const LIBRARY = new Set<string>([...Object.values(MARKED).flat(), 'Easing', 'Skia']);
/** Lists, texts and numbers bring these along. */
const OF_DATA =
  /^(at|concat|endsWith|entries|every|filter|find|findIndex|findLast|flat|flatMap|forEach|has|get|includes|indexOf|join|keys|map|padStart|pop|push|reduce|set|slice|some|sort|split|startsWith|toFixed|toString|values|\[\]|\(\))$/;

const isCopied = (node: t.Node | null | undefined): boolean =>
  is.isCallExpression(node) && is.isFunctionExpression(node.callee) && /Factory$/.test(node.callee.id?.name ?? '');

const nameOf = (node: t.Node | null | undefined): string => {
  if (is.isIdentifier(node)) return node.name;
  if (is.isStringLiteral(node)) return node.value;
  if (is.isMemberExpression(node) || is.isOptionalMemberExpression(node))
    return node.computed ? '[]' : nameOf(node.property);
  return '';
};

/** `hands.value.map` = hands, and the way from it: value, map. */
function chainOf(node: t.Node): { root: string | null; way: string[] } {
  const way: string[] = [];
  let now = node;
  for (;;) {
    if (is.isTSNonNullExpression(now)) now = now.expression;
    else if (is.isCallExpression(now) || is.isOptionalCallExpression(now)) {
      way.unshift('()');
      now = now.callee as t.Node;
    } else if (is.isMemberExpression(now) || is.isOptionalMemberExpression(now)) {
      way.unshift(nameOf(now));
      now = now.object;
    } else return { root: is.isIdentifier(now) ? now.name : null, way };
  }
}

/** Where a name comes from. The plugin hands every name over once more, and those stations are passed. */
function origin(name: string, from: Scope): Binding | null {
  for (let scope: Scope | undefined = from; scope; ) {
    const binding: Binding | undefined = scope.getBinding(name);
    if (!binding) return null;
    const block: Path = binding.scope.path;
    if (binding.kind !== 'param' || !block.isFunctionExpression() || !isCopied(block.parent)) return binding;
    scope = block.parentPath?.scope;
  }
  return null;
}

const within = (binding: Binding, worklet: Path): boolean => {
  for (let scope: Scope | undefined = binding.scope; scope; scope = scope.parent)
    if (scope.path.node === worklet.node) return true;
  return false;
};

/** Reads files and says what would end the app on a phone, or would only work in the browser. */
export function createThreads(code: Code) {
  const trees = new Map<string, t.File>();
  const treeOf = (file: string): t.File => {
    const known = trees.get(file);
    if (known) return known;
    const made = babel.transformSync(code.read(file), {
      filename: file,
      configFile: false,
      babelrc: false,
      ast: true,
      code: false,
      parserOpts: { plugins: file.endsWith('x') ? ['typescript', 'jsx'] : ['typescript'] },
      plugins: [[plugin, { disableSourceMaps: true, omitNativeOnlyData: true }]],
    })!.ast!;
    trees.set(file, made);
    return made;
  };

  /** What a file gives away under this name. */
  function exported(file: string, name: string, seen: ReadonlySet<string>): Home {
    const key = `${file}#${name}`;
    if (seen.has(key)) return { is: 'data', where: key };
    const next = new Set([...seen, key]);
    let home: Home | null = null;
    const others: string[] = [];
    traverse(treeOf(file), {
      Program(program) {
        for (const part of program.node.body) {
          if (is.isExportAllDeclaration(part)) others.push(part.source.value);
          if (!is.isExportNamedDeclaration(part)) continue;
          for (const one of part.specifiers)
            if (is.isExportSpecifier(one) && nameOf(one.exported) === name)
              home = part.source
                ? imported(file, part.source.value, one.local.name, next)
                : homeOf(origin(one.local.name, program.scope), file, next);
          const said = is.isVariableDeclaration(part.declaration)
            ? part.declaration.declarations.some((one) => nameOf(one.id) === name)
            : part.declaration && 'id' in part.declaration && nameOf(part.declaration.id) === name;
          if (said) home = homeOf(origin(name, program.scope), file, next);
        }
        program.stop();
      },
    });
    for (const other of others) home ??= imported(file, other, name, next);
    return home ?? { is: 'data', where: key };
  }

  function imported(file: string, source: string, name: string, seen: ReadonlySet<string>): Home {
    const there = code.find(file, source);
    if (there) return exported(there, name, seen);
    return { is: LIBRARY.has(name) ? 'worklet' : 'library', where: source };
  }

  function homeOfValue(value: t.Node | null | undefined, file: string, scope: Scope, seen: ReadonlySet<string>): Home {
    if (is.isTSAsExpression(value) || is.isTSSatisfiesExpression(value) || is.isTSNonNullExpression(value))
      return homeOfValue(value.expression, file, scope, seen);
    if (isCopied(value)) return { is: 'worklet' };
    if (is.isArrowFunctionExpression(value) || is.isFunctionExpression(value)) return { is: 'plain' };
    if (is.isIdentifier(value)) return homeOf(origin(value.name, scope), file, seen);
    if (is.isCallExpression(value)) {
      const hook = nameOf(value.callee);
      if (hook === 'useRef') return { is: 'ref' };
      if (hook === 'useCallback') return homeOfValue(value.arguments[0], file, scope, seen);
      return { is: 'guest', where: `${hook}()` };
    }
    if (is.isMemberExpression(value)) return partOf(value, file, scope, seen);
    if (is.isConditionalExpression(value)) return { is: 'guest', where: 'a part of something' };
    return { is: 'data' };
  }

  /** `latest.current` is what the ref has begun with. */
  function partOf(value: t.MemberExpression, file: string, scope: Scope, seen: ReadonlySet<string>): Home {
    const ref = is.isIdentifier(value.object) ? origin(value.object.name, scope) : null;
    const made = ref?.path.isVariableDeclarator() ? ref.path.node.init : null;
    if (ref && nameOf(value) === 'current' && is.isCallExpression(made) && nameOf(made.callee) === 'useRef')
      return homeOfValue(made.arguments[0], file, ref.path.scope, seen);
    return { is: 'guest', where: 'a part of something' };
  }

  /** The functions with this name in the objects of a file, and whether all of them carry the mark. */
  function allMarked(file: string, name: string): boolean {
    const marks: boolean[] = [];
    traverse(treeOf(file), {
      ObjectProperty: ({ node }) => {
        if (nameOf(node.key) === name) marks.push(isCopied(node.value));
      },
      ObjectMethod: ({ node }) => {
        if (nameOf(node.key) === name) marks.push(false);
      },
    });
    return marks.length > 0 && marks.every(Boolean);
  }

  /** A parameter that is a worklet, because everybody who calls this hook is asked for one. */
  function promised({ path, scope }: Binding): boolean {
    const hook = scope.path;
    return hook.isFunctionDeclaration() && path.listKey === 'params' && path.key === TAKES_HANDS[nameOf(hook.node.id)];
  }

  function homeOf(binding: Binding | null, file: string, seen: ReadonlySet<string> = new Set()): Home {
    if (!binding) return { is: 'global' };
    const { path } = binding;
    if (binding.kind === 'param' && promised(binding)) return { is: 'worklet' };
    if (binding.kind === 'module') {
      const from = (path.parent as t.ImportDeclaration).source.value;
      return imported(file, from, is.isImportSpecifier(path.node) ? nameOf(path.node.imported) : '*', seen);
    }
    if (path.isFunctionDeclaration()) return { is: 'plain' };
    if (path.isVariableDeclarator() && is.isIdentifier(path.node.id))
      return homeOfValue(path.node.init, file, path.scope, seen);
    const travels = TRAVELS[binding.identifier.name];
    if (travels && binding.kind !== 'param' && allMarked(travels, binding.identifier.name)) return { is: 'worklet' };
    return { is: 'guest', where: binding.kind === 'param' ? 'a parameter' : 'a part of something' };
  }

  /** A gesture that says `runOnJS: true` stays at home with all its callbacks. */
  const isAtHome = (inside: Path | null | undefined): boolean =>
    !!inside?.isObjectExpression() &&
    inside.node.properties.some(
      (one) =>
        is.isObjectProperty(one) && nameOf(one.key) === 'runOnJS' && is.isBooleanLiteral(one.value, { value: true }),
    );
  const staysHome = (worklet: Path): boolean => {
    const named = worklet.parentPath;
    if (!named?.isVariableDeclarator()) return isAtHome(named?.parentPath);
    const uses = origin(nameOf(named.node.id), named.scope)?.referencePaths ?? [];
    // a touch, and the double tap of a screen reader, are both answered at home
    const pressed = ({ parent }: Path): boolean =>
      is.isJSXExpressionContainer(parent) || (is.isCallExpression(parent) && nameOf(parent.callee) === 'doubleTap');
    return (
      uses.some((use) => isAtHome(use.parentPath?.parentPath)) &&
      uses.every((use) => isAtHome(use.parentPath?.parentPath) || pressed(use))
    );
  };

  function faultsIn(file: string): string[] {
    const faults: string[] = [];
    const lineOf = (path: Path): number => {
      for (let one: Path | null = path; one; one = one.parentPath) if (one.node.loc) return one.node.loc.start.line;
      return 0;
    };
    const fault = (path: Path, what: string): void => void faults.push(`${file}:${lineOf(path)} ${what}`);

    /** A name that is handed over as a worklet. */
    function handed(value: t.Node | null | undefined, path: Path): void {
      if (!is.isIdentifier(value)) return;
      const home = homeOf(origin(value.name, path.scope), file);
      if (home.is !== 'worklet' && !(home.is === 'global' && value.name === 'undefined'))
        fault(path, `hands over ${value.name}, and nothing says that it is a worklet`);
    }

    function read(copied: Path<t.CallExpression>): void {
      const worklet = (copied.get('callee') as Path<t.FunctionExpression>)
        .get('body')
        .get('body')
        .flatMap((line) => (line.isVariableDeclaration() ? line.get('declarations') : []))
        .map((one) => one.get('init') as Path)
        .find((init) => init.isFunctionExpression());
      if (!worklet) return;
      const [closure] = copied.node.arguments;
      for (const one of is.isArrayExpression(closure) ? closure.elements : [])
        if (homeOf(origin(nameOf(one), copied.scope), file).is === 'ref')
          fault(worklet, `takes ${nameOf(one)} along. A ref is copied once and never hears of changes: useSharedValue`);

      const changed = (path: Path, left: t.Node): void => {
        const { root, way } = chainOf(left);
        const binding = root ? origin(root, path.scope) : null;
        if (!root || way[0] === 'value' || (binding && within(binding, worklet))) return;
        fault(path, `changes ${[root, ...way].join('.')}. That is only a copy: useSharedValue`);
      };
      const called = (path: Path<t.CallExpression> | Path<t.OptionalCallExpression>): void => {
        const { root, way } = chainOf(path.node.callee as t.Node);
        const binding = root ? origin(root, path.scope) : null;
        if (!root || !binding) return;
        const [first] = path.node.arguments;
        if (root === 'scheduleOnRN' && first) {
          const { root: name } = chainOf(first);
          const goes = name ? origin(name, path.scope) : null;
          if (!goes || (within(goes, worklet) && homeOf(goes, file).is !== 'worklet'))
            fault(path, 'sends a function home that was made here. Make it outside');
          return;
        }
        if (within(binding, worklet)) return;
        const home = homeOf(binding, file);
        if (home.is === 'worklet') return;
        if (!way.length) fault(path, `calls ${root}, and nothing says that it is a worklet`);
        else if (way[0] !== 'value' && !(home.is !== 'library' && OF_DATA.test(way.at(-1)!)))
          fault(path, `calls ${[root, ...way].join('.')}, and nothing says that it is a worklet`);
      };
      worklet.traverse({
        CallExpression(path) {
          if (isCopied(path.node)) path.skip();
          else called(path);
        },
        OptionalCallExpression: called,
        AssignmentExpression: (path) => changed(path, path.node.left),
        UpdateExpression: (path) => changed(path, path.node.argument),
      });
    }

    traverse(treeOf(file), {
      CallExpression(path) {
        if (isCopied(path.node)) {
          if (!staysHome(path)) read(path);
          return;
        }
        const name = nameOf(path.node.callee);
        for (const place of TAKES[name] ?? []) handed(path.node.arguments[place], path);
        const hands = path.node.arguments[TAKES_HANDS[name] ?? -1];
        if (!is.isObjectExpression(hands)) return;
        for (const part of hands.properties)
          if (!is.isObjectProperty(part)) fault(path, 'hands over something that nobody can see from here');
          else if (is.isIdentifier(part.value)) handed(part.value, path);
          else if (!isCopied(part.value)) fault(path, `hands over ${nameOf(part.key)}, and it has no mark 'worklet'`);
      },
    });
    return faults;
  }

  return { faultsIn };
}

const ROOT = resolve(import.meta.dirname, '../../../..');
/** The files of this repository. Imports name their ending here, only the packages do not. */
export const ourCode: Code = {
  read: (file) => readFileSync(join(ROOT, file), 'utf8'),
  find(from, source) {
    if (source.startsWith('.')) return join(dirname(from), source);
    const [, name, ...rest] = /^@game\/([\w-]+)(.*)$/.test(source) ? source.split('/') : [];
    if (!name) return null;
    const folder = join('packages', name);
    const { exports } = JSON.parse(readFileSync(join(ROOT, folder, 'package.json'), 'utf8')) as {
      exports?: string | Record<string, string | { default?: string }>;
    };
    const entry = typeof exports === 'string' ? exports : exports?.[rest.length ? `./${rest.join('/')}` : '.'];
    const file = typeof entry === 'string' ? entry : entry?.default;
    return file && existsSync(join(ROOT, folder, file)) ? join(folder, file) : null;
  },
};
