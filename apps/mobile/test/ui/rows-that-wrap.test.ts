/**
 * On a phone a row with flexWrap never wraps when exactly one thing in it may both grow and shrink. Yoga counts that thing as nothing wide then
 * (singleFlexChild in its CalculateLayout.cpp), so everything fits, and with large letters the words beside a button get one letter per line.
 * A browser wraps, so no picture shows it (docs/guides/ADD_A_SCREEN.md, section 15).
 */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { types as t } from '@babel/core';
import * as babel from '@babel/core';
import { describe, expect, it } from 'vitest';

const { types: is, traverse } = babel;
const SOURCE = resolve(import.meta.dirname, '../../src');

/** Found, but somebody is working on the file: it stands in "Where it stands" of this task. Whoever repairs it deletes the line. */
const WAITS: Record<string, string> = {
  'features/garden/GardenScreen.tsx': 'T-268',
  'ui/surfaces/Row.tsx': 'T-104',
  'ui/surfaces/Trouble.tsx': 'T-062',
};

type Style = Map<string, string | number>;
interface Rows {
  /** So many of them wrap. */
  wrap: number;
  /** Lines of those that never do on a phone. */
  never: number[];
}

/** Reads the rows of one file. What a row gets from outside (`{children}`), and what a part wears by its own nature, only e2e/phone-layout.spec.ts can see. */
function rowsIn(source: string): Rows {
  const tree = babel.parseSync(source, {
    filename: 'screen.tsx',
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ['typescript', 'jsx'] },
  })!;
  const styles = new Map<string, Style>();
  const pieces = new Map<string, t.Expression>();
  const nameOf = (key: t.Node): string => (is.isIdentifier(key) ? key.name : is.isStringLiteral(key) ? key.value : '');
  const read = (object: t.ObjectExpression): Style =>
    new Map(
      object.properties.flatMap((one) => {
        if (!is.isObjectProperty(one)) return [];
        const { value } = one;
        // whatever is calculated may be more than nothing
        return [[nameOf(one.key), is.isNumericLiteral(value) || is.isStringLiteral(value) ? value.value : 1] as const];
      }),
    );
  traverse(tree, {
    VariableDeclarator({ node: { id, init } }) {
      if (init && is.isIdentifier(id)) pieces.set(id.name, init);
    },
    ObjectProperty({ node: { key, value }, parentPath }) {
      const call = parentPath.parentPath?.node;
      const isStyle =
        is.isCallExpression(call) && is.isMemberExpression(call.callee) && nameOf(call.callee.property) === 'create';
      if (isStyle && is.isObjectExpression(value)) styles.set(nameOf(key), read(value));
    },
  });

  /** Everything that an element may ever wear, laid over each other. */
  function styleOf(element: t.JSXElement): Style {
    const worn: Style = new Map();
    const wear = (style: Style | undefined) => style?.forEach((value, name) => void worn.set(name, value));
    const look = (node: t.Node | null | undefined): void => {
      if (is.isMemberExpression(node)) wear(styles.get(nameOf(node.property)));
      else if (is.isObjectExpression(node)) wear(read(node));
      else if (is.isIdentifier(node)) look(pieces.get(node.name));
      else if (is.isArrayExpression(node)) node.elements.forEach(look);
      else if (is.isLogicalExpression(node)) look(node.right);
      else if (is.isConditionalExpression(node)) [node.consequent, node.alternate].forEach(look);
      else if (is.isArrowFunctionExpression(node)) look(node.body);
      else if (is.isJSXExpressionContainer(node)) look(node.expression);
    };
    for (const one of element.openingElement.attributes)
      if (is.isJSXAttribute(one) && /style$/i.test(String(one.name.name))) look(one.value);
    return worn;
  }

  /** What lies in it, also what is there only sometimes. */
  function inside(node: t.Node | null | undefined): t.JSXElement[] {
    if (is.isJSXElement(node)) return [node];
    if (is.isJSXFragment(node)) return node.children.flatMap(inside);
    if (is.isJSXExpressionContainer(node)) return inside(node.expression);
    if (is.isIdentifier(node)) return inside(pieces.get(node.name));
    if (is.isLogicalExpression(node)) return [node.left, node.right].flatMap(inside);
    if (is.isConditionalExpression(node)) return [node.consequent, node.alternate].flatMap(inside);
    return [];
  }

  const rows: Rows = { wrap: 0, never: [] };
  const may = (style: Style, how: 'flexGrow' | 'flexShrink') => !!(style.get(how) ?? style.get('flex'));
  traverse(tree, {
    JSXElement({ node }) {
      if (!String(styleOf(node).get('flexWrap') ?? '').startsWith('wrap')) return;
      rows.wrap++;
      const things = node.children.flatMap(inside).map(styleOf);
      const flexible = things.filter((style) => may(style, 'flexGrow') || may(style, 'flexShrink'));
      const [only] = flexible;
      if (things.length > 1 && flexible.length === 1 && only && may(only, 'flexGrow') && may(only, 'flexShrink'))
        rows.never.push(node.loc!.start.line);
    },
  });
  return rows;
}

describe('a row that wraps', () => {
  const files = globSync('**/*.tsx', { cwd: SOURCE }).filter((file) => !file.startsWith('debug/'));
  const found = files
    .map((file) => ({ file: file.replaceAll('\\', '/'), source: readFileSync(resolve(SOURCE, file), 'utf8') }))
    .filter(({ source }) => source.includes('flexWrap'))
    .map(({ file, source }) => ({ file, ...rowsIn(source) }));

  it('also wraps on a phone', () => {
    expect(
      found.reduce((all, { wrap }) => all + wrap, 0),
      'this test still finds the rows',
    ).toBeGreaterThan(40);
    const never = found
      .filter(({ file }) => !WAITS[file])
      .flatMap(({ file, never }) => never.map((line) => `${file}:${line}`));
    expect(never, 'give the thing beside the one that grows flexShrink: 1 as well').toEqual([]);
  });

  it('is found when it would not', () => {
    const row = (beside: string, more = '') => `
      const words = { flexBasis: 170 };
      const inside = <><Icon name="bell" /><View style={[styles.words, words]} />${more}</>;
      const Row = () => <View style={[styles.row, crowded && styles.wraps]}>{inside}<Button style={styles.end} /></View>;
      const styles = StyleSheet.create({
        row: { flexDirection: 'row' }, wraps: { flexWrap: 'wrap' }, words: { flexGrow: 1, flexShrink: 1 }, end: { ${beside} },
      });`;
    expect(rowsIn(row("marginLeft: 'auto'"))).toEqual({ wrap: 1, never: [4] });
    expect(rowsIn(row("marginLeft: 'auto', flexShrink: 1"))).toEqual({ wrap: 1, never: [] });
    // `flex: 1` is both, and nothing else in the row may give way
    expect(rowsIn(row('flexGrow: 0').replace('flexGrow: 1, flexShrink: 1', 'flex: 1'))).toEqual({
      wrap: 1,
      never: [4],
    });
    // two that grow and shrink are measured, and so is one that only grows
    expect(rowsIn(row('width: 72', '{says ? <View style={{ flex: 1 }} /> : null}')).never).toEqual([]);
    expect(rowsIn(row('width: 72').replace('flexGrow: 1, flexShrink: 1', 'flexGrow: 1')).never).toEqual([]);
    // without flexWrap nobody expects it to
    expect(rowsIn(row('width: 72').replace("flexWrap: 'wrap'", "flexWrap: 'nowrap'"))).toEqual({ wrap: 0, never: [] });
  });
});
