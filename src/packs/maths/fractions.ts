// Parts of a shape, and parts of a number of things.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { COUNTABLE, range } from './facts.ts';
import { hcf, lcm } from './factors.ts';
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
/** Two fractions: equal ones, or ones to compare. */
export interface TwoFractions extends Item { a: Fraction; b: Fraction; gap?: 'top' | 'parts' }

/** More parts than this are too thin to shade. */
const THINNEST = 12;
const below = (parts: number): Fraction[] => range(1, parts - 1).map((top) => ({ top, parts }));
const name = ({ top, parts }: Fraction) => `${top}/${parts}`;

/** Takes from each list in turn. Each kind of question has turns of its own, or one kind could get all the adding and another all the taking away. */
function inTurn<T>(lines: { pop(): T | undefined }[]): (kind: string) => T | undefined {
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

export type Sign = '+' | '-';
/** Two or three fractions. The first sign stands between the first two. */
export interface FractionSum extends Item { terms: Fraction[]; signs: Sign[] }

/** The answer, over the smallest bottom number they all go into. */
export function sumOf({ terms, signs }: Pick<FractionSum, 'terms' | 'signs'>): Fraction {
  const parts = lcm(terms.map((t) => t.parts));
  return { top: terms.reduce((n, t, i) => n + (i && signs[i - 1] === '-' ? -1 : 1) * t.top * (parts / t.parts), 0), parts };
}
/** Never less than nothing on the way: a child who works from left to right must always be able to go on. */
const workable = (terms: Fraction[], signs: Sign[]) => signs.every((_, i) => sumOf({ terms: terms.slice(0, i + 2), signs }).top > 0);
const shaded = (terms: Fraction[], signs: Sign[]) => terms.reduce((n, t, i) => n + (i && signs[i - 1] === '-' ? 0 : t.top), 0);

/** Every way to put the chosen signs between them. Two and three take turns when both are wanted. */
function signTurns(ctx: Ctx): Sign[][] {
  const ops = ctx.many('ops') as Sign[];
  const two = ops.map((a) => [a]);
  // A plus and a minus in one sum comes first, as that is what three fractions are most useful for.
  const three = [...ops.flatMap((a) => ops.filter((b) => b !== a).map((b) => [a, b])), ...ops.map((a) => [a, a])];
  const terms = ctx.one('terms');
  return terms === '2' ? two : terms === '3' ? three : three.flatMap((t, i) => [two[i % two.length], t]);
}
/** The same for 1/5 + 2/5 and 2/5 + 1/5, and wherever the one taken away stands. */
const sumKey = (terms: Fraction[], signs: Sign[]) => ['+', '-'].map((sign) => terms.filter((_, i) => (i ? signs[i - 1] : '+') === sign).map(name).sort()).join('-');

/** All with the same number of parts. */
export function addFractions(ctx: Ctx): Stream {
  const rng = ctx.rng('addFractions');
  const upToOne = ctx.one('most') === 'one';
  const lists = new Map<string, FractionSum['terms'][]>();
  const turnsFor = (bars: boolean) => inTurn(signTurns(ctx).map((signs) => {
    const id = `${bars}${signs}`;
    if (!lists.has(id)) {
      lists.set(id, rng.shuffle(ctx.many('parts').map(Number).flatMap((parts) => {
        const one = below(parts);
        const sums = signs.reduce((all: Fraction[][], _) => all.flatMap((t) => one.map((f) => [...t, f])), one.map((f) => [f]));
        // One bar is all there is to shade.
        return sums.filter((terms) => workable(terms, signs) && (bars ? shaded(terms, signs) <= parts : !upToOne || sumOf({ terms, signs }).top <= parts));
      })));
    }
    return { signs, left: lists.get(id)! };
  }).map(({ signs, left }) => ({ pop: () => { const terms = left.pop(); return terms && { terms, signs }; } })));
  const next: Record<string, (kind: string) => Pick<FractionSum, 'terms' | 'signs'> | undefined> = { addBars: turnsFor(true), addNums: turnsFor(false) };
  return lineUp(ctx, (kind): FractionSum | undefined => {
    const f = next[kind](kind);
    return f && { ...base(kind, sumKey(f.terms, f.signs)), ...f };
  });
}

/** More than this is too much for one line of a sheet. */
const MOST_PARTS = 60;

/** With bottom numbers that have to be made the same first. */
export function unlikeFractions(ctx: Ctx): Stream {
  const rng = ctx.rng('unlikeFractions');
  const into = ctx.one('like') === 'into';
  const upToOne = ctx.one('most') === 'one';
  const simplest = range(...ctx.range('parts')).flatMap(below).filter((f) => hcf([f.top, f.parts]) === 1);
  const turns = signTurns(ctx);
  const at: Record<string, number> = {};
  const find = (signs: Sign[]): Fraction[] | undefined => {
    for (let tries = 0; tries < 150 && simplest.length; tries++) {
      const terms = range(0, signs.length).map(() => rng.one(simplest));
      const parts = terms.map((t) => t.parts);
      const { top, parts: common } = sumOf({ terms, signs });
      if (new Set(parts).size < 2 || common > MOST_PARTS || (into && common !== Math.max(...parts))) continue;
      if (workable(terms, signs) && (!upToOne || top <= common)) return terms;
    }
    return undefined;
  };
  return lineUp(ctx, (kind): FractionSum | undefined => {
    for (let tries = 0; tries < turns.length; tries++) {
      const signs = turns[at[kind] = ((at[kind] ?? -1) + 1) % turns.length];
      const terms = find(signs);
      if (terms) return { ...base(kind, sumKey(terms, signs)), terms, signs };
    }
    return undefined;
  });
}
