// Expressions such as 3x² − 2xy + 5, kept as numbers so that every answer is worked out.
/** How many of a term there are, and the power of each letter in it. */
export interface Term { n: number; of: Record<string, number> }
export type Poly = Term[];

const nameOf = (of: Record<string, number>) => Object.keys(of).filter((l) => of[l]).sort().map((l) => `${l}${of[l] === 1 ? '' : of[l] > 9 ? `^{${of[l]}}` : `^${of[l]}`}`).join('');
const degree = ({ of }: Term) => Object.values(of).reduce((a, b) => a + b, 0);
/** Like terms put together, highest power first, then in order of the alphabet. */
export function tidyUp(p: Poly): Poly {
  const all = new Map<string, Term>();
  for (const t of p) { const id = nameOf(t.of); const had = all.get(id); all.set(id, { n: (had?.n ?? 0) + t.n, of: t.of }); }
  return [...all.values()].filter((t) => t.n).sort((a, b) => degree(b) - degree(a) || [...new Set([...Object.keys(a.of), ...Object.keys(b.of)])].sort().reduce((d, l) => d || (b.of[l] ?? 0) - (a.of[l] ?? 0), 0));
}
export const term = (n: number, letters = ''): Term => { const of: Record<string, number> = {}; for (const l of letters) of[l] = (of[l] ?? 0) + 1; return { n, of }; };
export const plus = (a: Poly, b: Poly, by = 1): Poly => tidyUp([...a, ...b.map((t) => ({ ...t, n: t.n * by }))]);
export const times = (a: Poly, b: Poly): Poly => tidyUp(a.flatMap((s) => b.map((t) => {
  const of = { ...s.of };
  for (const [l, k] of Object.entries(t.of)) of[l] = (of[l] ?? 0) + k;
  return { n: s.n * t.n, of };
})));
/** As it is written, in the order given. */
export const show = (p: Poly): string => (p.length ? p.map(({ n, of }, k) => {
  const [name, size] = [nameOf(of), Math.abs(n)];
  return `${k ? (n < 0 ? ' - ' : ' + ') : n < 0 ? '-' : ''}${size === 1 && name ? '' : size}${name}`;
}).join('') : '0');
export const valueOf = (p: Poly, at: Record<string, number>) => p.reduce((sum, { n, of }) => sum + Object.entries(of).reduce((r, [l, k]) => r * at[l] ** k, n), 0);
