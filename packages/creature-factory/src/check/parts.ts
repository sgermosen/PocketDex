import type { Assembly, Piece } from '../assemble.ts';

/** What a part is called in a message. */
export const nameOf = (p: Piece): string =>
  p.name && p.group && p.group !== p.name ? `${p.group}/${p.name}` : p.name || p.group || p.spec.shape || 'a part';

/** Nameless joints are called after the part that they move. */
export function partOf({ pieces }: Assembly, bone: string): string {
  if (!/^(joint|chain)\d/.test(bone)) return bone.replace(/_\d+$/, '');
  const piece = pieces.find((p) => p.bone === bone || p.chain?.includes(bone));
  return piece?.group ?? piece?.name ?? piece?.spec.shape ?? bone;
}
