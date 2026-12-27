// Multiples, factors, prime numbers, HCF and LCM.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import { base, rounds } from './numbers.ts';

const two = (a: number, b: number): number => (b ? two(b, a % b) : a);
export const hcf = (nums: number[]) => nums.reduce(two);
export const lcm = (nums: number[]) => nums.reduce((a, b) => (a / two(a, b)) * b);
export const factorsOf = (n: number) => range(1, n).filter((d) => n % d === 0);
const isPrime = (n: number) => factorsOf(n).length === 2;

/** "found" is what the child writes, or which of "among" to circle. */
export interface FactorItem extends Item { n: number; found: number[]; among: number[] }
/** Two or three numbers, and the number asked for. */
export interface SharedItem extends Item { nums: number[]; r: number }

export function factors(ctx: Ctx): Stream {
  const rng = ctx.rng('factors');
  const [lo, hi] = ctx.range('num');
  const number = rounds(rng, range(lo, hi));
  // Those with only two factors are worth asking about, but not over and over.
  const rich = rounds(rng, range(lo, hi).filter((n) => !isPrime(n) || rng.next() < 0.3));
  const table = rounds(rng, range(...ctx.range('of')));
  /** Two to four that are right, among six. */
  const mixed = (right: number[], wrong: number[]) => {
    const some = rng.shuffle(right).slice(0, rng.int(2, 4));
    const rest = rng.shuffle(wrong).slice(0, 6 - some.length);
    return some.length > 1 && some.length + rest.length === 6 ? { found: some.sort((a, b) => a - b), among: rng.shuffle([...some, ...rest]) } : undefined;
  };
  return lineUp(ctx, (kind): FactorItem | undefined => {
    if (kind === 'multiplesOf') { const n = table(); return { ...base(kind, `m${n}`), n, found: range(1, 5).map((k) => k * n), among: [] }; }
    if (kind === 'factorsOf') { const n = rich(); return n ? { ...base(kind, `f${n}`), n, found: factorsOf(n), among: [] } : undefined; }
    if (kind === 'multiplePick') {
      const n = table();
      const all = range(2, 10 * n);
      // The wrong ones are close by, so they have to be worked out.
      const pick = mixed(all.filter((x) => x % n === 0), all.filter((x) => x > n && x % n));
      return pick && { ...base(kind, `p${n}:${[...pick.among].sort()}`), n, ...pick };
    }
    const from = number();
    const near = range(Math.max(lo, Math.min(from, hi - 25)), hi).slice(0, 26);
    const pick = mixed(near.filter(isPrime), near.filter((x) => !isPrime(x)));
    return pick && { ...base(kind, `c${[...pick.among].sort()}`), n: 0, ...pick };
  });
}

/** Bigger than this is a long sum for its own sake. */
const BIGGEST_LCM = 240;

/** "story" gives word problems, for those who ask for them. */
export function sharedFactors(ctx: Ctx, story?: () => Item | undefined): Stream {
  const rng = ctx.rng('sharedFactors');
  const [lo, hi] = ctx.range('num');
  const many = Number(ctx.one('terms'));
  const pool = range(lo, hi);
  return lineUp(ctx, (kind): SharedItem | Item | undefined => {
    if (kind === 'problem') return story?.();
    for (let tries = 0; tries < 400 && pool.length >= many; tries++) {
      const nums = rng.shuffle(pool).slice(0, many).sort((a, b) => a - b);
      const r = (kind === 'hcf' ? hcf : lcm)(nums);
      if (kind === 'hcf' ? r === 1 : r > BIGGEST_LCM) continue;
      // 16 and 21 share nothing, so all there is to do is a long multiplication.
      if (kind === 'lcm' && many === 2 && nums[0] > 10 && hcf(nums) === 1) continue;
      // When one number is the answer already there is little to work out, so that comes up less often.
      if (nums.includes(r) && rng.next() < 0.7) continue;
      return { ...base(kind, `${kind}${nums}`), nums, r };
    }
    return undefined;
  });
}
