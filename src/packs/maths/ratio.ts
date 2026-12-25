// Ratio, a table that goes up evenly, averages, and buying and selling.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import { box, pic, ring } from '../../sheet/parts.ts';
import { COUNTABLE, range } from './facts.ts';
import { hcf } from './factors.ts';
import { base, rounds } from './numbers.ts';
import { op, size, view } from './views.ts';

/** a : b, and the same "by" times bigger. */
export interface RatioItem extends Item { a: number; b: number; by: number; pics: string[]; gap: 0 | 1 }
/** "counts" things cost "each" apiece. Only the price under "given" is printed. */
export interface RateItem extends Item { counts: number[]; each: number; given: number }
export interface AverageItem extends Item { nums: number[]; mean: number; gap: number }
export interface TradeItem extends Item { cost: number; sold: number }

export function ratios(ctx: Ctx): Stream {
  const rng = ctx.rng('ratios');
  const [lo, hi] = ctx.range('num');
  const pairs = rng.shuffle(range(lo, hi).flatMap((a) => range(lo, hi).map((b) => [a, b])).filter(([a, b]) => a !== b && hcf([a, b]) === 1));
  const times = rounds(rng, range(...ctx.range('by')));
  const next: Record<string, () => number[]> = {};
  const drawn = rounds(rng, COUNTABLE);
  return lineUp(ctx, (kind): RatioItem | undefined => {
    const take = next[kind] ??= rounds(rng, pairs);
    for (let tries = 0; tries < 60 && pairs.length; tries++) {
      const [a, b] = take();
      const by = kind === 'ratioName' ? rng.int(1, 3) : times();
      // What there is room to draw.
      if (kind === 'ratioName' && Math.max(a, b) * by > 9) continue;
      const first = drawn();
      let second = drawn();
      while (second === first) second = drawn();
      const long = `${a}${b}${a * by}${b * by}`.length > 7;
      return { ...base(kind, `${kind}${a}:${b}x${by}`), a, b, by, pics: [first, second], gap: rng.next() < 0.5 ? 0 : 1, ...(long && { cols: 1 }) };
    }
    return undefined;
  });
}

export function rateTables(ctx: Ctx): () => RateItem {
  const rng = ctx.rng('rateTable');
  return () => {
    const counts = [1, ...rng.shuffle(range(2, 12)).slice(0, 4).sort((a, b) => a - b)];
    const [each, given] = [rng.int(2, 15), rng.int(1, 2)];
    return { ...base('rateTable', `${each}:${counts}`), counts, each, given };
  };
}

export function averages(ctx: Ctx, story?: () => Item | undefined): Stream {
  const rng = ctx.rng('averages');
  const [lo, hi] = ctx.range('num');
  const [least, most] = ctx.range('many');
  return lineUp(ctx, (kind) => {
    if (kind === 'problem') return story?.();
    for (let tries = 0; tries < 200; tries++) {
      const nums = range(1, rng.int(least, most)).map(() => rng.int(lo, hi));
      const mean = nums.reduce((a, b) => a + b) / nums.length;
      if (!Number.isInteger(mean) || new Set(nums).size < Math.min(2, hi - lo + 1)) continue;
      return { ...base(kind, `${kind}${[...nums].sort()}`), nums, mean, gap: kind === 'meanGap' ? rng.int(0, nums.length - 1) : -1 } as AverageItem;
    }
    return undefined;
  });
}

export function trades(ctx: Ctx): () => TradeItem {
  const rng = ctx.rng('trades');
  const max = Number(ctx.one('max'));
  const step = max > 200 ? 10 : 5;
  const gains = rounds(rng, [true, true, false]);
  return () => {
    const cost = step * rng.int(4, Math.floor((max * 0.8) / step));
    const by = step * rng.int(1, Math.max(1, Math.floor(cost / 4 / step)));
    const sold = gains() ? cost + by : cost - by;
    return { ...base('trade', `t${cost}:${sold}`), cost, sold };
  };
}

const colon = '<i class="op">:</i>';
const pair = (a: string, b: string) => `<span class="ratio">${a}${colon}${b}</span>`;
const plain = (a: number, b: number, f: Fmt) => `${f.n(a)} : ${f.n(b)}`;
const bold = (n: number, f: Fmt) => `<b>${f.n(n)}</b>`;
const filled = (n: number, f: Fmt, s: boolean) => box(s ? f.n(n) : '', size(n));
const amount = (n: number, f: Fmt, s: boolean) => box(s ? f.n(n) : '', size(n) || 'wide');
const meanKey = (i: AverageItem, f: Fmt) => `<small>${f.n(i.nums.reduce((a, b) => a + b))} ÷ ${f.n(i.nums.length)} = ${f.n(i.mean)}</small>`;
const nameOf = ({ cost, sold }: TradeItem) => (sold > cost ? 'लाभ' : 'हानि');

export const ratioViews: Record<string, KindView> = {
  ratioName: view<RatioItem>((i, f, s) => {
    const [a, b] = [i.a * i.by, i.b * i.by];
    const group = (n: number, id: string) => `<span class="few">${pic(id).repeat(n)}</span>`;
    return `<div class="sum ratiopics">${group(a, i.pics[0])}${colon}${group(b, i.pics[1])}${op('=')}${pair(filled(a, f, s), filled(b, f, s))}</div>`;
  }, (i, f) => `${plain(i.a * i.by, i.b * i.by, f)}${i.by > 1 ? ` <small>or ${plain(i.a, i.b, f)}</small>` : ''}`),
  ratioSimple: view<RatioItem>((i, f, s) => `<div class="sum tight">${pair(bold(i.a * i.by, f), bold(i.b * i.by, f))}${op('=')}${pair(filled(i.a, f, s), filled(i.b, f, s))}</div>`, (i, f) => `${plain(i.a * i.by, i.b * i.by, f)} = ${plain(i.a, i.b, f)}`),
  ratioEqual: view<RatioItem>((i, f, s) => {
    const more = [i.a * i.by, i.b * i.by].map((n, k) => (k === i.gap ? filled(n, f, s) : bold(n, f)));
    return `<div class="sum tight">${pair(bold(i.a, f), bold(i.b, f))}${op('=')}${pair(more[0], more[1])}</div>`;
  }, (i, f) => `<b>${f.n([i.a, i.b][i.gap] * i.by)}</b> <small>${plain(i.a, i.b, f)} = ${plain(i.a * i.by, i.b * i.by, f)}</small>`),
  ratioShare: view<RatioItem>((i, f, s) => `<div class="sum splitup"><b>₹${f.n((i.a + i.b) * i.by)}</b><small>को</small><b>${plain(i.a, i.b, f)}</b><small>में</small>${amount(i.a * i.by, f, s)}${op('+')}${amount(i.b * i.by, f, s)}</div>`,
    (i, f) => `₹${f.n(i.a * i.by)}, ₹${f.n(i.b * i.by)} <small>${f.n((i.a + i.b) * i.by)} in ${plain(i.a, i.b, f)}</small>`),
  rateTable: view<RateItem>((i, f, s) => `<table class="rates"><tr><th>चीजें</th>${i.counts.map((n) => `<td>${f.n(n)}</td>`).join('')}</tr><tr><th>रुपये</th>${i.counts.map((n, k) => `<td>${s || k === i.given ? f.n(n * i.each) : ''}</td>`).join('')}</tr></table>`,
    (i, f) => `${i.counts.map((n) => f.n(n * i.each)).join(', ')} <small>₹${f.n(i.each)} each</small>`),
  meanOf: view<AverageItem>((i, f, s) => `<div class="sum averaged"><b>${i.nums.map((n) => f.n(n)).join(', ')}</b>${box(s ? f.n(i.mean) : '', 'wide')}</div>`, (i, f) => `<b>${f.n(i.mean)}</b> ${meanKey(i, f)}`),
  meanGap: view<AverageItem>((i, f, s) => `<div class="sum averaged"><span class="inarow">${i.nums.map((n, k) => (k === i.gap ? box(s ? f.n(n) : '', size(n)) : bold(n, f))).join('<b>,</b> ')}</span><span><small>औसत</small>${bold(i.mean, f)}</span></div>`,
    (i, f) => `<b>${f.n(i.nums[i.gap])}</b> <small>${f.n(i.mean)} × ${f.n(i.nums.length)} − ${f.n(i.nums.reduce((a, b) => a + b) - i.nums[i.gap])}</small>`),
  trade: view<TradeItem>((i, f, s) => `<div class="sum trading"><span><small>खरीदा</small><b>₹${f.n(i.cost)}</b></span><span><small>बेचा</small><b>₹${f.n(i.sold)}</b></span><span class="gainloss">${['लाभ', 'हानि'].map((w) => ring(w, s && w === nameOf(i))).join('')}</span><span><b>₹</b>${box(s ? f.n(Math.abs(i.sold - i.cost)) : '', 'wide')}</span></div>`,
    (i, f) => `${nameOf(i)} ₹${f.n(Math.abs(i.sold - i.cost))} <small>${i.sold > i.cost ? 'profit' : 'loss'}</small>`),
};
