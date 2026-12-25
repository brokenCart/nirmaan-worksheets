// Counting, number order, place value, comparing and sharing.
import { lineUp } from '../../core/stream.ts';
import type { Rng } from '../../core/rng.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { COUNTABLE, range } from './facts.ts';

export interface CountItem extends Item { n: number; pic: string; choices: number[]; other: number }
export interface RowItem extends Item { row: number[]; gaps: number[] }
/** "at" is the digit asked about, counted from the left. */
export interface PlaceItem extends Item { n: number; at: number }
export interface CompareItem extends Item { sides: [number[], number[]] }
export interface ShareItem extends Item { total: number; plates: number; pic: string }

export const base = (kind: string, key: string): Item => ({ kind, key, reads: [], reviewed: true });

/** Goes round a shuffled list for ever, so nothing repeats until everything has been used. */
export function rounds<T>(rng: Rng, list: T[]): () => T {
  let left: T[] = [];
  return () => { if (!left.length) left = rng.shuffle(list); return left.pop()!; };
}

export function count(ctx: Ctx): Stream {
  const rng = ctx.rng('count');
  const [lo, hi] = ctx.range('num');
  const number = rounds(rng, range(lo, hi));
  const pic = rounds(rng, COUNTABLE);
  return lineUp(ctx, (kind): CountItem => {
    const n = number();
    const p = pic();
    const near = rng.shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x > 0)).slice(0, 2);
    const others = [n - 3, n - 2, n - 1, n + 1, n + 2, n + 3].filter((x) => x >= Math.max(1, lo - 1) && x <= Math.max(hi, lo + 1));
    const other = rng.one(others);
    return {
      ...base(kind, `${kind}${n}${kind === 'draw' ? '' : p}`), n, pic: p,
      choices: [n, ...near].sort((a, b) => a - b), other,
      tall: kind === 'draw' ? (n > 10 ? 52 : 40) : kind === 'more' ? Math.max(38, Math.ceil(Math.max(n, other) / 6) * 12.5 + 6) : undefined,
    };
  });
}

export function numbers(ctx: Ctx): Stream {
  const rng = ctx.rng('numbers');
  const [lo, hi] = ctx.range('num');
  const step = Number(ctx.one('step'));
  const way = ctx.one('way');
  const single = rounds(rng, range(lo, hi));
  /** Counting in 5s means 5, 10, 15, so start on the table. */
  const onStep = range(lo, hi).filter((n) => n % step === 0);
  const start = rounds(rng, onStep);
  /** Numbers close enough together that they have to be read carefully. */
  const cluster = (n: number) => {
    const from = rng.int(lo, Math.max(lo, hi - 14));
    return rng.shuffle(range(from, Math.min(hi, from + 14))).slice(0, n);
  };
  return lineUp(ctx, (kind): RowItem | undefined => {
    if (kind === 'trace') { const n = single(); return { ...base(kind, `t${n}`), row: [n], gaps: [] }; }
    if (kind === 'gaps') {
      const length = Math.min(6, onStep.length);
      if (length < 4) return undefined;
      for (let tries = 0; tries < 40; tries++) {
        const from = start();
        if (from + (length - 1) * step > hi) continue;
        const up = range(0, length - 1).map((i) => from + i * step);
        const row = way === 'down' || (way === 'both' && rng.next() < 0.5) ? up.reverse() : up;
        // The first two are always given, so the pattern and its direction are clear.
        const gaps = rng.shuffle(range(2, length - 1)).slice(0, length - 3).sort((a, b) => a - b);
        return { ...base(kind, `g${row[0]},${row[1]}`), row, gaps };
      }
      return undefined;
    }
    if (kind === 'around') {
      if (hi - lo < 2 * step) return undefined;
      let n = start();
      for (let tries = 0; tries < 40 && (n - step < lo || n + step > hi); tries++) n = start();
      return n - step < lo || n + step > hi ? undefined : { ...base(kind, `a${n}`), row: [n - step, n, n + step], gaps: [0, 2] };
    }
    const row = cluster(4);
    if (row.length < 4) return undefined;
    if (row.every((n, i) => !i || n > row[i - 1])) row.reverse();
    // The same numbers in another order would be the same question again.
    return { ...base(kind, `set${[...row].sort((a, b) => a - b)}`), row, gaps: [] };
  });
}

/** Hundred squares stand in rows of three. */
const blocksTall = (n: number) => Math.max(28, Math.ceil(Math.floor(n / 100) / 3) * 18.5 + 6);

/** Tens and ones, or with params.hundreds, hundreds as well. */
export function tens(ctx: Ctx): Stream {
  const rng = ctx.rng('tens');
  const [lo, hi] = ctx.range('num');
  const plain = range(lo, hi).filter((n) => n % (ctx.params.hundreds ? 100 : 10));
  const next = rounds(rng, plain.length ? plain : range(lo, hi));
  return lineUp(ctx, (kind): RowItem => { const n = next(); return { ...base(kind, `${n}`), row: [n], gaps: [], ...(kind === 'blocks' && { tall: blocksTall(n) }) }; });
}

/** Numbers in the thousands. There can be too many to list, so a wide range is drawn from at random. */
export function places(ctx: Ctx): Stream {
  const rng = ctx.rng('places');
  // Past a lakh the limit is chosen from a list, as nobody wants to tap their way up to a crore.
  const [lo, hi] = ctx.params.big ? [100000, Number(ctx.one('max'))] : ctx.range('num');
  const dull = (n: number) => n % 1000 === 0;
  const few = hi - lo < 1000 ? range(lo, hi) : undefined;
  const mixed = few?.filter((n) => !dull(n));
  const next = few ? rounds(rng, mixed!.length ? mixed! : few) : () => { let n = rng.int(lo, hi); while (dull(n)) n = rng.int(lo, hi); return n; };
  return lineUp(ctx, (kind): PlaceItem => {
    let n = next();
    if (ctx.params.big) {
      // As many short numbers as long ones, and zeros in the middle, which are what children leave out.
      n = Math.max(lo, Math.floor(n / 10 ** rng.int(0, String(hi).length - 6)));
      for (let zeros = rng.int(0, 2); zeros > 0; zeros--) { const at = 10 ** rng.int(1, 4); n -= (Math.floor(n / at) % 10) * at; }
    }
    // A 0 is worth nothing wherever it stands.
    return { ...base(kind, `${n}`), n, at: rng.one([...String(n)].flatMap((d, at) => (d === '0' ? [] : [at]))), ...(ctx.params.big && { cols: 1 }) };
  });
}

export function compare(ctx: Ctx): Stream {
  const rng = ctx.rng('compare');
  const [lo, hi] = ctx.range('num');
  /** A different number close to this one. */
  const near = (n: number, by: number) => rng.one(range(Math.max(lo, n - by), Math.min(hi, n + by)).filter((x) => x !== n));
  /** Splits a number into two parts, neither of them tiny. */
  const parts = (n: number) => { const x = rng.int(Math.max(1, Math.ceil(n / 4)), Math.max(1, Math.floor((n * 3) / 4))); return [x, n - x]; };
  if (lo === hi) return { items: [], examples: [], blocked: { text: 'Choose a wider range of numbers.' } };
  return lineUp(ctx, (kind): CompareItem | undefined => {
    const a = rng.int(lo, hi);
    // One in eight is equal. The rest are close, or the same digits turned round, like 34 and 43.
    const equal = rng.next() < 0.125;
    if (kind === 'compare') {
      const turned = Number([...String(a)].reverse().join(''));
      const b = equal ? a : rng.next() < 0.25 && turned !== a && turned > 9 && turned >= lo && turned <= hi ? turned : near(a, Math.max(3, Math.round((hi - lo) / 6)));
      // 18 ○ 20 and 20 ○ 18 are the same question.
      return { ...base(kind, [a, b].sort((p, q) => p - q).join('?')), sides: [[a], [b]] };
    }
    if (hi < 4) return undefined;
    const x = Math.max(4, a);
    const b = equal ? x : Math.max(2, near(x, 4) ?? x);
    const [left, right] = [parts(x), rng.next() < 0.5 && b > 3 ? parts(b) : [b]];
    // 13 + 8 ○ 13 + 8 is no question at all.
    if ([...left].sort().join() === [...right].sort().join()) right.splice(0, 2, b);
    const same = [left, right].map((side) => [...side].sort((p, q) => p - q).join('+')).sort().join('?');
    return { ...base(kind, same), sides: [left, right] };
  });
}

export function share(ctx: Ctx): Stream {
  const rng = ctx.rng('share');
  const [lo, hi] = ctx.range('total');
  const facts = range(...ctx.range('plates')).flatMap((plates) => range(2, 6).map((each) => ({ plates, total: each * plates }))).filter((f) => f.total >= lo && f.total <= hi);
  const line = rng.shuffle(facts);
  const pic = rounds(rng, ['laddu', 'aam', 'kela', 'seb']);
  return lineUp(ctx, (kind): ShareItem | undefined => {
    const f = line.pop();
    return f && { ...base(kind, `${f.total}/${f.plates}`), ...f, pic: pic() };
  });
}
