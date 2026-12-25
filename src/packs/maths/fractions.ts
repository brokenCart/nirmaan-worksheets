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

export interface Fraction { top: number; parts: number }
/** Two fractions: equal ones, ones to compare, or ones to add or take away. */
export interface TwoFractions extends Item { a: Fraction; b: Fraction; sign?: '+' | '-'; gap?: 'top' | 'parts' }

/** More parts than this are too thin to shade. */
const THINNEST = 12;
const below = (parts: number): Fraction[] => range(1, parts - 1).map((top) => ({ top, parts }));
const name = ({ top, parts }: Fraction) => `${top}/${parts}`;

/** Takes from each list in turn. Each kind of question has turns of its own, or one kind could get all the adding and another all the taking away. */
function inTurn<T>(lines: T[][]): (kind: string) => T | undefined {
  const turns: Record<string, number> = {};
  return (kind) => {
    for (let tries = 0; tries < lines.length; tries++) {
      const at = turns[kind] = (turns[kind] ?? -1) + 1;
      const f = lines[at % lines.length].pop();
      if (f) return f;
    }
    return undefined;
  };
}

export function equalFractions(ctx: Ctx): Stream {
  const rng = ctx.rng('equal');
  const all = ctx.many('parts').map(Number).flatMap(below)
    .flatMap((a) => range(...ctx.range('by')).map((by) => ({ a, b: { top: a.top * by, parts: a.parts * by } })));
  // One line for all kinds, so that 1/2 = 2/4 is asked only once.
  const line = rng.shuffle(all);
  return lineUp(ctx, (kind): TwoFractions | undefined => {
    const at = line.findIndex((f) => kind === 'equalNums' || f.b.parts <= THINNEST);
    if (at < 0) return undefined;
    const [f] = line.splice(at, 1);
    return { ...base(kind, `${name(f.a)}=${name(f.b)}`), ...f, gap: kind === 'equalBars' || rng.next() < 0.6 ? 'top' : 'parts' };
  });
}

export function compareFractions(ctx: Ctx): Stream {
  const rng = ctx.rng('compareFractions');
  const all = ctx.many('parts').map(Number).flatMap(below);
  const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => ({ a, b })));
  const fits: Record<string, (a: Fraction, b: Fraction) => boolean> = {
    parts: (a, b) => a.parts === b.parts,
    top: (a, b) => a.top === b.top,
    other: (a, b) => a.parts !== b.parts && a.top !== b.top,
  };
  const lines = ctx.many('like').map((id) => rng.shuffle(pairs.filter(({ a, b }) => fits[id](a, b))));
  const next = inTurn(lines);
  return lineUp(ctx, (kind): TwoFractions | undefined => {
    const f = next(kind);
    if (!f) return undefined;
    const [a, b] = rng.next() < 0.5 ? [f.a, f.b] : [f.b, f.a];
    return { ...base(kind, `${name(f.a)}?${name(f.b)}`), a, b };
  });
}

/** With the same number of parts, and never more than one whole. */
export function addFractions(ctx: Ctx): Stream {
  const rng = ctx.rng('addFractions');
  const pairs = ctx.many('parts').map(Number).flatMap((parts) => below(parts).flatMap((a) => below(parts).map((b) => ({ a, b }))));
  const lines = ctx.many('ops').map((sign) => rng.shuffle(pairs.filter(({ a, b }) => (sign === '+' ? a.top + b.top <= a.parts : a.top > b.top)).map((f) => ({ ...f, sign: sign as '+' | '-' }))));
  const next = inTurn(lines);
  return lineUp(ctx, (kind): TwoFractions | undefined => {
    const f = next(kind);
    // 1/5 + 2/5 and 2/5 + 1/5 are the same question.
    return f && { ...base(kind, `${f.sign}${f.a.parts}:${f.sign === '+' ? [f.a.top, f.b.top].sort((x, y) => x - y) : [f.a.top, f.b.top]}`), ...f };
  });
}
