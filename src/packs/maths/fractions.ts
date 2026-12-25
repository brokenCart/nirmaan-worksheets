// Parts of a shape, and parts of a number of things.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { COUNTABLE, range } from './facts.ts';
import { base, rounds } from './numbers.ts';

export type Shape = 'bar' | 'pie' | 'rows';
export interface FractionItem extends Item { top: number; parts: number; shape: Shape; total: number; pic: string }

/** Two rows need an even number of parts, and are only a cross-shaped square with 2. */
const shapesFor = (parts: number): Shape[] => (parts > 2 && parts % 2 === 0 ? ['bar', 'pie', 'rows'] : ['bar', 'pie']);

export function fractions(ctx: Ctx): Stream {
  const rng = ctx.rng('fractions');
  const [lo, hi] = ctx.range('total');
  const all = ctx.many('parts').map(Number).flatMap((parts) => range(1, ctx.one('top') === 'one' ? 1 : parts - 1).map((top) => ({ top, parts })));
  const drawn = all.flatMap((f) => shapesFor(f.parts).map((shape) => ({ ...f, shape })));
  const next: Record<string, () => typeof drawn[number]> = { fracName: rounds(rng, drawn), fracShade: rounds(rng, drawn) };
  // At least two in each part, or finding a part is only counting to 1.
  const things = rng.shuffle(all.flatMap((f) => range(lo, hi).filter((n) => n % f.parts === 0 && n >= 2 * f.parts).map((total) => ({ ...f, total }))));
  const pic = rounds(rng, COUNTABLE);
  return lineUp(ctx, (kind): FractionItem | undefined => {
    if (kind === 'fracOf') {
      const f = things.pop();
      return f && { ...base(kind, `${f.top}/${f.parts} of ${f.total}`), ...f, shape: 'bar', pic: pic() };
    }
    const f = next[kind]();
    return { ...base(kind, `${kind}${f.top}/${f.parts}${f.shape}`), ...f, total: 0, pic: '' };
  });
}
