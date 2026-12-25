// Rounding numbers, and using that to guess an answer.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import { box, comma } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { base, rounds } from './numbers.ts';
import { op, SIGN, view } from './views.ts';

/** Each of "nums" is rounded to the nearest "to". */
export interface RoundItem extends Item { nums: number[]; to: number; sign: '+' | '-' }

/** Halfway goes up. */
export const nearest = (n: number, to: number) => Math.floor(n / to + 0.5) * to;

export function rounding(ctx: Ctx): Stream {
  const rng = ctx.rng('rounding');
  const [lo, hi] = ctx.range('num');
  const turns: Record<string, () => number> = {};
  return lineUp(ctx, (kind): RoundItem | undefined => {
    const next = turns[kind] ??= rounds(rng, ctx.many('to').map(Number));
    for (let tries = 0; tries < 100; tries++) {
      const to = next();
      const nums = range(1, kind === 'roundSum' ? 2 : 1).map(() => rng.int(lo, hi)).sort((a, b) => b - a);
      const near = nums.map((n) => nearest(n, to));
      // Smaller than what it is rounded to, 7 to the nearest 100, is a trick and not a question.
      if (nums.some((n) => n < to || n % to === 0) || (nums.length > 1 && near[0] === near[1])) continue;
      const sign = nums.length > 1 && rng.next() < 0.5 ? '-' : '+';
      return { ...base(kind, `${sign}${nums}:${to}`), nums, to, sign };
    }
    return undefined;
  });
}

const big = (n: number, f: Fmt) => f.n(comma(n));
const near = (to: number, f: Fmt) => `<small>निकटतम ${big(to, f)}</small>`;
/** From one round number to the next, with the number between them. */
const between = ({ nums: [n], to }: RoundItem, f: Fmt) => {
  const from = Math.floor(n / to) * to;
  const x = (k: number) => 14 + k * 8.4;
  return `<svg class="numline" viewBox="0 0 112 20"><path d="M8 11H104"/>${range(0, 10).map((k) => `<path d="M${x(k)} ${k % 5 ? 9.5 : 8.5}V${k % 5 ? 12.5 : 13.5}"/>`).join('')}${
    [0, 10].map((k) => `<text x="${x(k)}" y="19">${big(from + (k * to) / 10, f)}</text>`).join('')}<circle cx="${x((10 * (n - from)) / to).toFixed(2)}" cy="11" r="1.5"/><text x="${x((10 * (n - from)) / to).toFixed(2)}" y="6.5">${big(n, f)}</text></svg>`;
};
const totalOf = ({ nums: [a, b], to, sign }: RoundItem) => nearest(a, to) + (sign === '+' ? 1 : -1) * nearest(b, to);
const key = ({ nums: [n], to }: RoundItem, f: Fmt) => `<b>${big(nearest(n, to), f)}</b> <small>${big(n, f)}, nearest ${big(to, f)}</small>`;

export const roundingViews: Record<string, KindView> = {
  roundLine: view<RoundItem>((i, f, s) => `<div class="rounding">${between(i, f)}<span class="roundto">${near(i.to, f)}${box(s ? big(nearest(i.nums[0], i.to), f) : '', 'giant')}</span></div>`, key),
  roundTo: view<RoundItem>((i, f, s) => `<div class="rounding"><b>${big(i.nums[0], f)}</b><span class="roundto">${near(i.to, f)}${box(s ? big(nearest(i.nums[0], i.to), f) : '', 'giant')}</span></div>`, key),
  roundSum: view<RoundItem>((i, f, s) => {
    const put = (n: number) => box(s ? big(n, f) : '', 'giant');
    return `<div class="roundsum"><p class="sum"><b>${big(i.nums[0], f)}</b>${op(SIGN[i.sign])}<b>${big(i.nums[1], f)}</b>${near(i.to, f)}</p><p class="sum">${i.nums.map((n) => put(nearest(n, i.to))).join(op(SIGN[i.sign]))}${op('=')}${put(totalOf(i))}</p></div>`;
  }, (i, f) => `${i.nums.map((n) => big(nearest(n, i.to), f)).join(` ${SIGN[i.sign]} `)} = ${big(totalOf(i), f)} <small>${i.nums.map((n) => big(n, f)).join(` ${SIGN[i.sign]} `)}</small>`),
};
