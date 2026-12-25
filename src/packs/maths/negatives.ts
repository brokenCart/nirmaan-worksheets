// Numbers below zero.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, KindView, Stream } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { base, rounds } from './numbers.ts';
import { op, SIGN, view } from './views.ts';

export interface SignedItem extends Item { a: number; b: number; sign: '+' | '-' }
/** Numbers to put in order, smallest first. */
export interface SignedRow extends Item { nums: number[] }

/** How far the printed number line goes each way. */
const LINE = 10;

export function negatives(ctx: Ctx): Stream {
  const rng = ctx.rng('negatives');
  const max = Number(ctx.one('max'));
  const signs: Record<string, () => string> = {};
  const second = ctx.one('second');
  const make = (kind: string, sign: '+' | '-'): SignedItem | SignedRow | undefined => {
    if (kind === 'negOrder') {
      const nums = rng.shuffle(range(-max, max)).slice(0, 4);
      return nums.filter((n) => n < 0).length < 2 || nums.every((n, i) => !i || n > nums[i - 1]) ? undefined : { ...base(kind, `o${[...nums].sort()}`), nums };
    }
    const top = kind === 'negJump' ? LINE : max;
    const [a, b] = [rng.int(-top, top), rng.int(-top, top)];
    if (kind === 'negBigger') return a === b || (a >= 0 && b >= 0) ? undefined : { ...base(kind, `?${[a, b].sort()}`), a, b, sign };
    const r = sign === '+' ? a + b : a - b;
    // Something has to go below zero, or it is only an ordinary sum.
    if (!b || !a || Math.abs(r) > top || (a > 0 && b > 0 && r >= 0) || ((kind === 'negJump' || second === 'plus') && b < 0)) return undefined;
    return { ...base(kind, `${a}${sign}${b}`), a, b, sign };
  };
  return lineUp(ctx, (kind) => {
    const sign = (signs[kind] ??= rounds(rng, ctx.many('ops')))() as '+' | '-';
    for (let tries = 0; tries < 300; tries++) { const made = make(kind, sign); if (made) return made; }
    return undefined;
  });
}

const signed = (n: number, f: Fmt) => (n < 0 ? `−${f.n(-n)}` : f.n(n));
/** A number after a sign goes in brackets when it is below zero: 3 − (−5). */
const after = (n: number, f: Fmt) => (n < 0 ? `(${signed(n, f)})` : signed(n, f));
const resultOf = ({ a, b, sign }: SignedItem) => (sign === '+' ? a + b : a - b);
const key = (i: SignedItem, f: Fmt) => `${signed(i.a, f)} ${SIGN[i.sign]} ${after(i.b, f)} = ${signed(resultOf(i), f)}`;
/** Brackets and signs make a sum long. */
const isLong = (i: SignedItem) => `${i.a}${i.b}`.length + (i.b < 0 ? 2 : 0) > 6;
const sum = (i: SignedItem, f: Fmt, s: boolean) => `<div class="sum${isLong(i) ? ' longsum' : ''}"><b>${signed(i.a, f)}</b>${op(SIGN[i.sign])}<b>${after(i.b, f)}</b>${op('=')}${box(s ? signed(resultOf(i), f) : '', 'wide')}</div>`;
const line = (i: SignedItem, f: Fmt, s: boolean) => {
  const x = (n: number) => 85 + n * 8;
  const way = i.sign === '+' ? 1 : -1;
  const hops = s ? range(0, i.b - 1).map((k) => { const [p, q] = [x(i.a + way * k), x(i.a + way * (k + 1))]; return `<path class="hop" d="M${p} 10Q${(p + q) / 2} 1 ${q} 10"/>`; }).join('') : '';
  return `<svg class="numline belowzero" viewBox="0 0 170 20"><path d="M1 11H169"/>${range(-LINE, LINE).map((n) => `<path d="M${x(n)} ${n ? 9 : 7}V${n ? 13 : 14}"/><text x="${x(n)}" y="19">${signed(n, f)}</text>`).join('')}<circle cx="${x(i.a)}" cy="11" r="1.6"/>${hops}</svg>`;
};
const inOrder = (nums: number[]) => [...nums].sort((a, b) => a - b);

export const negativeViews: Record<string, KindView> = {
  negBigger: view<SignedItem>((i, f, s) => `<div class="compare"><b>${signed(i.a, f)}</b><span class="mark">${s ? (i.a < i.b ? '&lt;' : '&gt;') : ''}</span><b>${signed(i.b, f)}</b></div>`, (i, f) => `${signed(i.a, f)} ${i.a < i.b ? '&lt;' : '&gt;'} ${signed(i.b, f)}`),
  negOrder: view<SignedRow>((i, f, s) => `<div class="order"><span>${i.nums.map((n) => `<b>${signed(n, f)}</b>`).join('')}</span><span>${inOrder(i.nums).map((n) => box(s ? signed(n, f) : '')).join('')}</span></div>`, (i, f) => inOrder(i.nums).map((n) => signed(n, f)).join(', ')),
  negJump: view<SignedItem>((i, f, s) => sum(i, f, s) + line(i, f, s), key),
  negSum: view<SignedItem>(sum, key),
};
