const WIDTH = 120;

const oneLine = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(oneLine).join(', ')}]`;
  if (value !== null && typeof value === 'object') {
    const inside = Object.entries(value).map(([key, v]) => `${JSON.stringify(key)}: ${oneLine(v)}`);
    return inside.length ? `{ ${inside.join(', ')} }` : '{}';
  }
  return JSON.stringify(value);
};

/** Writes a recipe the way people like to read it: one part per line, broken up only when it does not fit. */
export function tidy(value: unknown, indent = 0, before = 0): string {
  const flat = oneLine(value);
  const wide = value !== null && typeof value === 'object';
  // the outermost object is always a list of lines
  if (!wide || (indent > 0 && indent * 2 + before + flat.length < WIDTH)) return flat;
  const pad = '  '.repeat(indent + 1);
  const end = `\n${'  '.repeat(indent)}`;
  if (Array.isArray(value))
    return `[\n${rows(value, indent)
      .map((v) => pad + v)
      .join(',\n')}${end}]`;
  const lines: string[] = [];
  let line = '';
  for (const [key, v] of Object.entries(value)) {
    const start = `${JSON.stringify(key)}: `;
    const text = start + tidy(v, indent + 1, start.length);
    const single = !text.includes('\n');
    // short values share a line
    if (indent > 0 && single && line && pad.length + line.length + text.length + 3 < WIDTH) line += `, ${text}`;
    else {
      if (line) lines.push(line);
      line = text;
    }
    if (!single) {
      lines.push(line);
      line = '';
    }
  }
  if (line) lines.push(line);
  return `{\n${lines.map((l) => pad + l).join(',\n')}${end}}`;
}

/** Points fill the lines, parts get a line of their own. */
function rows(list: readonly unknown[], indent: number): string[] {
  if (!list.every((v) => Array.isArray(v) && v.every((n) => typeof n !== 'object'))) {
    return list.map((v) => tidy(v, indent + 1));
  }
  const out: string[] = [];
  for (const text of list.map(oneLine)) {
    const last = out.at(-1);
    if (last !== undefined && indent * 2 + last.length + text.length + 5 < WIDTH)
      out[out.length - 1] = `${last}, ${text}`;
    else out.push(text);
  }
  return out;
}
