// Decimals and percentages.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { carries, range } from './facts.ts';
import type { Fraction, Sign } from './fractions.ts';
import { base, rounds } from './numbers.ts';

/** A number and how many digits come after its point: 2.50 is { n: 250, places: 2 }. */
export interface Decimal { n: number; places: number }
/** 3 out of 10 parts, or 45 out of 100. */
export interface PartItem extends Item, Fraction {}
export interface DecimalPair extends Item { a: Decimal; b: Decimal; sign: Sign }
/** pct% of "of" is r. */
export interface PercentItem extends Item { pct: number; of: number; r: number }

/** As a whole number of hundredths. */
export const hundredths = ({ n, places }: Decimal) => (places === 1 ? n * 10 : n);

export function decimals(ctx: Ctx): Stream {
  const rng = ctx.rng('decimals');
  const parts = ctx.many('places').map(Number);
  // Each kind goes round tenths and hundredths by itself.
  const turns: Record<string, () => number> = {};
  const decks: Record<string, () => number> = {};
  return lineUp(ctx, (kind): PartItem | DecimalPair => {
    const of = (turns[kind] ??= rounds(rng, parts))();
    if (kind !== 'decBigger') {
      const top = (decks[kind + of] ??= rounds(rng, range(1, of - 1)))();
      // 3/10 as a decimal gives away 0.3 as a fraction.
      return { ...base(kind, `${kind === 'decName' ? 'n' : 'w'}${top}/${of}`), top, parts: of };
    }
    const whole = 100 * rng.int(0, 9);
    const make = (p: number): Decimal => (p === 10 ? { n: whole / 10 + rng.int(1, 9), places: 1 } : { n: whole + rng.int(1, 99), places: 2 });
    let [a, b] = [make(of), make(rng.one(parts))];
    while (a.places === b.places && a.n === b.n) b = make(b.places === 1 ? 10 : 100);
    if (a.places !== b.places && rng.next() < 0.3) {
      // 2.5 and 2.50 are equal, which has to be asked about now and then.
      const tenths = a.places === 1 ? a : b;
      [a, b] = rng.shuffle([tenths, { n: tenths.n * 10, places: 2 }]);
    }
    return { ...base(kind, `?${[a, b].map((d) => `${d.n}/${d.places}`).sort()}`), a, b, sign: '+' };
  });
}

/** Written one below the other when "row" is asked for, or side by side. */
export function decimalSums(ctx: Ctx): Stream {
  const rng = ctx.rng('decimalSums');
  const [lo, hi] = ctx.range('num');
  const carry = ctx.one('carry');
  const places = ctx.one('places');
  const turns: Record<string, () => string> = {};
  return lineUp(ctx, (kind): DecimalPair | undefined => {
    const next = turns[kind] ??= rounds(rng, ctx.many('ops'));
    for (let tries = 0; tries < 300; tries++) {
      const sign = next() as Sign;
      const [p, q] = places === 'mix' ? rng.shuffle([1, 2]) : [Number(places), Number(places)];
      const make = (at: number): Decimal => { const n = 10 ** at * rng.int(lo, hi) + rng.int(1, 10 ** at - 1); return { n, places: at }; };
      let [a, b] = [make(p), make(q)];
      if ([a, b].some((d) => d.n % 10 === 0)) continue;
      if (sign === '-' && hundredths(a) < hundredths(b)) [a, b] = [b, a];
      const nums = [hundredths(a), hundredths(b)];
      if (nums[0] === nums[1] || (carry !== 'any' && carries(nums, sign) !== (carry === 'yes'))) continue;
      const digits = String(Math.floor(Math.max(...nums) / 100)).length + Math.max(p, q);
      const long = String(a.n).length + String(b.n).length;
      return { ...base(kind, `${sign}${sign === '+' ? nums.sort((x, y) => x - y) : nums}`), a, b, sign, cols: kind === 'decColumn' ? (digits > 3 ? 2 : undefined) : long > 6 ? 1 : undefined };
    }
    return undefined;
  });
}

export function percents(ctx: Ctx): Stream {
  const rng = ctx.rng('percents');
  const [lo, hi] = ctx.range('of');
  const step = Number(ctx.one('step'));
  const decks: Record<string, () => number> = {};
  return lineUp(ctx, (kind): PercentItem | undefined => {
    const pct = decks[kind] ??= rounds(rng, range(1, Math.floor(99 / step)).map((n) => n * step));
    if (kind !== 'pctOf') { const p = pct(); return { ...base(kind, `${kind}${p}`), pct: p, of: 100, r: p }; }
    for (let tries = 0; tries < 200; tries++) {
      const [p, of] = [pct(), 10 * rng.int(Math.ceil(lo / 10), Math.floor(hi / 10))];
      if ((p * of) % 100 === 0) return { ...base(kind, `${p}of${of}`), pct: p, of, r: (p * of) / 100 };
    }
    return undefined;
  });
}
