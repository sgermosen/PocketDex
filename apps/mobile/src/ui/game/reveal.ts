/** Where a text that is being told may stop for a moment: after whole words only, so that nothing jumps. */
export function revealed(text: string, letters: number): number {
  if (letters >= text.length) return text.length;
  const end = text.indexOf(' ', letters);
  return end < 0 ? text.length : end;
}
