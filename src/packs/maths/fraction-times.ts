// Mixed numbers, and multiplying and dividing fractions.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import { hcf } from './factors.ts';
import type { Fraction } from './fractions.ts';
import { base, rounds } from './numbers.ts';

/** "whole" and top/parts more, always in its simplest form. */
export interface MixedItem extends Item, Fraction { whole: number }
/** A whole number is one with a bottom of 1. */
export interface FractionTimes extends Item { a: Fraction; b: Fraction; sign: '*' | '/' }

/** Bars that fit side by side with the answer. */
const BARS = 3;
const simplest = (parts: number) => range(1, parts - 1).filter((top) => hcf([top, parts]) === 1).map((top): Fraction => ({ top, parts }));

export function mixedNumbers(ctx: Ctx): Stream {
  const rng = ctx.rng('mixedNumbers');
  const all = rng.shuffle(ctx.many('parts').map(Number).flatMap(simplest).flatMap((f) => range(...ctx.range('whole')).map((whole) => ({ ...f, whole }))));
  // One line for all kinds: 7/5 as 1 2/5 gives away 1 2/5 as 7/5.
  return lineUp(ctx, (kind): MixedItem | undefined => {
    const at = all.findIndex((f) => kind !== 'mixedBars' || f.whole < BARS);
    if (at < 0) return undefined;
    const [f] = all.splice(at, 1);
    return { ...base(kind, `${f.whole} ${f.top}/${f.parts}`), ...f };
  });
}

/** What b becomes when dividing by it. */
export const flipped = ({ top, parts }: Fraction): Fraction => ({ top: parts, parts: top });
export const timesOf = ({ a, b, sign }: Pick<FractionTimes, 'a' | 'b' | 'sign'>): Fraction => {
  const by = sign === '*' ? b : flipped(b);
  return { top: a.top * by.top, parts: a.parts * by.parts };
};

export function fractionTimes(ctx: Ctx): Stream {
  const rng = ctx.rng('fractionTimes');
  const parts = ctx.many('parts').map(Number);
  const fractions = parts.flatMap(simplest);
  const turns: Record<string, () => string> = {};
  return lineUp(ctx, (kind): FractionTimes | undefined => {
    const sign = kind === 'timesFrac' ? '*' : '/';
    const next = turns[kind] ??= rounds(rng, ctx.many('with'));
    for (let tries = 0; tries < 100; tries++) {
      const a = rng.one(fractions);
      const b = next() === 'whole' ? { top: rng.int(2, 9), parts: 1 } : rng.one(fractions);
      // One in three has the whole number first.
      const [p, q] = b.parts === 1 && rng.next() < 0.33 ? [b, a] : [a, b];
      const r = timesOf({ a: p, b: q, sign });
      if (r.parts > 99 || r.top > 99 || (sign === '/' && a.top === b.top && a.parts === b.parts)) continue;
      const names = [p, q].map((f) => `${f.top}/${f.parts}`);
      return { ...base(kind, `${sign}${sign === '*' ? names.sort() : names}`), a: p, b: q, sign };
    }
    return undefined;
  });
}
