/** Something an artist should know about a recipe. Errors stop the build of this one recipe. */
export interface Problem {
  level: 'error' | 'warning';
  message: string;
  /** The message without its advice and details: so much has to stand in "meant" when somebody wants it like that. */
  finding?: string;
}

export const error = (message: string): Problem => ({ level: 'error', message });
export const warning = (finding: string, more = ''): Problem => ({
  level: 'warning',
  message: finding + more,
  finding,
});
export const percent = (share: number): string => `${Math.round(share * 100)} %`;

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** "Unknown paint "strips": did you mean "stripes"?", or the whole list when nothing is close. */
export function unknown(what: string, word: string, known: readonly string[]): string {
  const near = known
    .map((k) => ({ k, d: distance(word.toLowerCase(), k.toLowerCase()) }))
    .filter(({ k, d }) => d <= Math.max(1, Math.floor(k.length / 3)) || (word.length > 2 && k.startsWith(word)))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map(({ k }) => `"${k}"`);
  if (near.length) return `Unknown ${what} "${word}": did you mean ${near.join(' or ')}?`;
  const list = known.length > 30 ? 'see the list in packages/content/looks/README.md' : `known are ${known.join(', ')}`;
  return `Unknown ${what} "${word}": ${list}`;
}
