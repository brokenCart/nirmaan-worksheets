// Word problems with fractions, decimals, units and times, and about rates, averages and trade. The wording is in
// problems.json, and "how" says which sum here goes with it. The rest of the word problems are in stories.ts.
import { lineUp } from '../../core/stream.ts';
import type { Rng } from '../../core/rng.ts';
import type { Ctx, Item, KindView, Stream } from '../../core/types.ts';
import { esc } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { hcf } from './factors.ts';
import { sumOf, type Fraction, type Sign } from './fractions.ts';
import { base, rounds } from './numbers.ts';
import list from './problems.json';
import { fill, textLines, things, type Cast } from './stories.ts';
import { SCHOOL } from './school-problems.ts';
import parts from './word-parts.json';
import { view } from './views.ts';

/** "work" has each step as it is written, and "answer" has its unit. */
export interface ProblemItem extends Item { text: string; work: string[]; answer: string; lines: boolean }
type Draw = [number, number, number?];
export interface Problem { id: string; ask: string; how: string; text: string; nums: Record<string, Draw | 'price'>; unit: string; times?: number; each?: number[]; gain?: boolean; things?: string[]; reviewed: boolean }
export interface Made { vars: Record<string, number | string>; work: string[]; answer: string }

const problems = list as unknown as Problem[];
const name = ({ top, parts: p }: Fraction) => `${top}/${p}`;
/** In its simplest form: 9/2 is 4 1/2. */
const simple = ({ top, parts: p }: Fraction) => {
  const by = hcf([top, p]);
  const [t, b] = [top / by, p / by];
  return b === 1 ? `${t}` : t > b ? `${Math.floor(t / b)} ${t % b}/${b}` : `${t}/${b}`;
};
/** The answer, then its simplest form if that is another way to write it. */
const ways = (f: Fraction) => [...new Set([name(f), simple(f)])].join(' = ');
/** Money has two digits after the point, and other amounts as many as they need. */
const dec = (hundredths: number, money = false) => (money ? (hundredths / 100).toFixed(2).replace('.00', '') : String(hundredths / 100));
const clock = (t: number) => `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')}`;

/** What something cost: its real price, if the problem names it. */
const cost = (rng: Rng, n: (id: string) => number, p: Problem) => (p.nums.c ? n('c') : 5 * rng.int(8, 80));

export type How = (rng: Rng, n: (id: string) => number, p: Problem) => Made | undefined;
/** Every way to make a problem. Nothing is returned when the numbers drawn do not suit it. */
const HOW: Record<string, How> = {
  ...SCHOOL,
  fracAdd(rng) {
    const [p, q] = rng.one([[4, 4], [5, 5], [6, 6], [8, 8], [10, 10], [2, 4], [2, 6], [2, 8], [3, 6], [4, 8], [5, 10], [2, 3], [2, 5], [3, 4]]);
    const [a, b] = [{ top: rng.int(1, p - 1), parts: p }, { top: rng.int(1, q - 1), parts: q }];
    const r = sumOf({ terms: [a, b], signs: ['+'] as Sign[] });
    return [a, b].some((f) => hcf([f.top, f.parts]) > 1) || r.top >= r.parts ? undefined : { vars: { a: name(a), b: name(b) }, work: [`${name(a)} + ${name(b)} = ${ways(r)}`], answer: simple(r) };
  },
  fracLeft(rng) {
    const p = rng.one([3, 4, 5, 6, 8, 10]);
    const a = { top: rng.int(1, p - 1), parts: p };
    return hcf([a.top, p]) > 1 ? undefined : { vars: { a: name(a) }, work: [`1 − ${name(a)} = ${p - a.top}/${p}`], answer: `${p - a.top}/${p}` };
  },
  fracOf(rng, n) {
    const p = rng.one([2, 3, 4, 5, 6, 8, 10]);
    const [top, all] = [rng.int(1, p - 1), n('n')];
    // Rupees and children come in round numbers.
    if (hcf([top, p]) > 1 || all % p) return undefined;
    return { vars: { a: `${top}/${p}`, n: all }, work: [`${all} ÷ ${p} = ${all / p}`, ...(top > 1 ? [`${all / p} × ${top} = ${(all / p) * top}`] : [])], answer: `${(all / p) * top}` };
  },
  fracTimes(rng, n) {
    const p = rng.one([2, 3, 4, 5]);
    const [top, by] = [rng.int(1, p - 1), n('n')];
    if (hcf([top, p]) > 1) return undefined;
    const r = { top: top * by, parts: p };
    return { vars: { a: `${top}/${p}`, n: by }, work: [`${top}/${p} × ${by} = ${ways(r)}`], answer: simple(r) };
  },
  decAdd(rng, n) {
    const [a, b] = [n('a') * 100 + 25 * rng.int(1, 3), n('b') * 100 + 10 * rng.int(1, 9)];
    return { vars: { a: dec(a), b: dec(b) }, work: [`${dec(a)} + ${dec(b)} = ${dec(a + b)}`], answer: dec(a + b) };
  },
  decSub(rng, n) {
    const [a, b] = [n('a') * 100 + 10 * rng.int(1, 9), n('b') * 100 + 25 * rng.int(1, 3)];
    return a - b < 50 ? undefined : { vars: { a: dec(a), b: dec(b) }, work: [`${dec(a)} − ${dec(b)} = ${dec(a - b)}`], answer: dec(a - b) };
  },
  decTimes(rng, n) {
    const [a, by] = [n('a') * 100 + 25 * rng.int(1, 3), n('n')];
    return { vars: { a: dec(a, true), n: by }, work: [`${dec(a, true)} × ${by} = ${dec(a * by, true)}`], answer: dec(a * by, true) };
  },
  unitLeft(_, n, { times }) {
    const [w, p] = [n('w'), n('p')];
    return { vars: { w, p }, work: [`${w} × ${times} = ${w * times!}`, `${w * times!} − ${p} = ${w * times! - p}`], answer: `${w * times! - p}` };
  },
  unitShare(rng, n, { times, each }) {
    const [w, p] = [n('w'), rng.one(each!)];
    return { vars: { w, p }, work: [`${w} × ${times} = ${w * times!}`, `${w * times!} ÷ ${p} = ${(w * times!) / p}`], answer: `${(w * times!) / p}` };
  },
  unitSum(_, n, { times, unit }) {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(n);
    const [big, small] = unit.split('|');
    const both = b + d;
    // With nothing to carry over there is no unit to change.
    if (both <= times!) return undefined;
    return { vars: { a, b, c, d }, work: [`${b} + ${d} = ${both}`, `${both} − ${times} = ${both - times!}`, `${a} + ${c} + 1 = ${a + c + 1}`], answer: `${a + c + 1} ${big} ${both - times!} ${small}` };
  },
  timeLong(rng, n) {
    const [t, m] = [5 * rng.int(12, 120), n('m')];
    if (t + m >= 13 * 60) return undefined;
    const long = m < 60 ? `${m} मिनट` : `${Math.floor(m / 60)} घंटे${m % 60 ? ` ${m % 60} मिनट` : ''}`.replace(/^1 घंटे/, '1 घंटा');
    return { vars: { t: clock(t), u: clock(t + m) }, work: [`${clock(t + m)} − ${clock(t)} = ${long}`], answer: long };
  },
  timeEnd(rng, n) {
    const [t, m] = [5 * rng.int(84, 130), n('m')];
    return { vars: { t: clock(t), m }, work: [`${clock(t)} + ${m} मिनट = ${clock(t + m)}`], answer: clock(t + m) };
  },
  timeStart(rng, n) {
    const [u, m] = [15 * rng.int(28, 40), n('m')];
    return { vars: { u: clock(u), m }, work: [`${clock(u)} − ${m} मिनट = ${clock(u - m)}`], answer: clock(u - m) };
  },
  rateDirect(rng, n) {
    const [first, then, rate] = [rng.int(2, 9), rng.int(2, 12), n('rate')];
    if (first === then) return undefined;
    return { vars: { n: first, t: first * rate, m: then }, work: [`${first * rate} ÷ ${first} = ${rate}`, `${rate} × ${then} = ${rate * then}`], answer: `${rate * then}` };
  },
  rateInverse(rng) {
    const [n, t, m] = [rng.int(2, 12), rng.int(2, 20), rng.int(2, 15)];
    const r = (n * t) / m;
    return n === m || r === t || !Number.isInteger(r) || r < 2 || r > 40 ? undefined : { vars: { n, t, m }, work: [`${n} × ${t} = ${n * t}`, `${n * t} ÷ ${m} = ${r}`], answer: `${r}` };
  },
  mean(rng, n) {
    const nums = range(1, rng.int(3, 5)).map(() => n('each'));
    const all = nums.reduce((a, b) => a + b);
    if (all % nums.length || new Set(nums).size < 3) return undefined;
    return { vars: { k: nums.length, list: nums.join(', ') }, work: [`${nums.join(' + ')} = ${all}`, `${all} ÷ ${nums.length} = ${all / nums.length}`], answer: `${all / nums.length}` };
  },
  tradeFind(rng, n, p) {
    const [c, by, up] = [cost(rng, n, p), 5 * rng.int(1, 16), rng.next() < 0.65];
    if (by > c / 3) return undefined;
    const s = up ? c + by : c - by;
    return { vars: { c, s }, work: [`${Math.max(c, s)} − ${Math.min(c, s)} = ${by}`], answer: `${up ? 'लाभ' : 'हानि'} ${by}` };
  },
  tradeSell(rng, n, spec) {
    const { gain } = spec;
    const [c, p] = [cost(rng, n, spec), 5 * rng.int(1, 16)];
    if (p > c / 3) return undefined;
    const s = gain ? c + p : c - p;
    return { vars: { c, p }, work: [`${c} ${gain ? '+' : '−'} ${p} = ${s}`], answer: `${s}` };
  },
  tradeCost(rng, n, spec) {
    const [c, p] = [cost(rng, n, spec), 5 * rng.int(1, 16)];
    return p > c / 3 ? undefined : { vars: { s: c + p, p }, work: [`${c + p} − ${p} = ${c}`], answer: `${c}` };
  },
  tradePercent(rng, _, { gain }) {
    const [c, q] = [50 * rng.int(2, 16), 5 * rng.int(1, 8)];
    const p = (c * q) / 100;
    if (!Number.isInteger(p)) return undefined;
    const s = gain ? c + p : c - p;
    return { vars: { c, s }, work: [`${Math.max(c, s)} − ${Math.min(c, s)} = ${p}`, `${p} ÷ ${c} × 100 = ${q}`], answer: `${q}` };
  },
  tradePercentPrice(rng) {
    const [c, q] = [50 * rng.int(2, 16), 5 * rng.int(1, 8)];
    const p = (c * q) / 100;
    return Number.isInteger(p) ? { vars: { c, q }, work: [`${c} × ${q} ÷ 100 = ${p}`, `${c} + ${p} = ${c + p}`], answer: `${c + p}` } : undefined;
  },
};

/** Gives problems one at a time, going round what was asked for and telling every story before any comes again. */
export function problemsFor(ctx: Ctx, asks = ctx.many('asks')): () => ProblemItem | undefined {
  const rng = ctx.rng('problems');
  const lines = ctx.one('space') !== 'none';
  const ask = rounds(rng, asks);
  const decks: Record<string, () => Problem> = Object.fromEntries(asks.map((a) => [a, rounds(rng, problems.filter((p) => p.ask === a))]));
  const people = rounds(rng, parts.names);
  return () => {
    const p = decks[ask()]?.();
    if (!p) return undefined;
    for (let tries = 0; tries < 400; tries++) {
      const cast: Cast = { who: people(), ...(p.things && { thing: things[rng.one(p.things)] }) };
      const n = (id: string) => {
        const spec = p.nums[id];
        const [lo, hi, step = 1] = spec === 'price' ? (cast.thing.price as Draw) : spec;
        return step * rng.int(Math.ceil(lo / step), Math.floor(hi / step));
      };
      const made = HOW[p.how](rng, n, p);
      if (!made) continue;
      const text = fill(p.text, cast, made.vars);
      const unit = p.how === 'unitSum' ? '' : p.unit;
      return {
        ...base('problem', `${p.id}:${Object.values(made.vars)}`), text, work: made.work, answer: `${made.answer}${unit && (unit.startsWith('%') ? unit : ` ${unit}`)}`, lines,
        reviewed: p.reviewed && Object.entries(cast).every(([id, c]) => c.reviewed || !p.text.includes(`{${id}`)),
        tall: textLines(text) * 10.5 + 4 + (lines ? made.work.length * 11 + 2 : 0),
      };
    }
    return undefined;
  };
}
/** An example shows its working even when the questions have no lines to write on, and needs room for it. */
export const withWorking = (example: Item): Item => {
  const { work, lines, tall = 0 } = example as ProblemItem;
  return work && !lines ? { ...example, tall: tall + (work.length + 1) * 11 } : example;
};
export const problemStream = (ctx: Ctx, others: Record<string, () => Item | undefined> = {}): Stream => {
  const next = problemsFor(ctx);
  return lineUp(ctx, (kind) => (others[kind] ?? next)());
};

const digits = (text: string, put: (x: string) => string) => text.replace(/\d+/g, put);
export const problemViews: Record<string, KindView> = {
  problem: view<ProblemItem>((i, f, s) => {
    const under = s ? `<p class="done">${i.work.map((w) => digits(w, f.n)).join('<br>')}<br>${digits(i.answer, f.n)}</p>` : i.lines ? `<div class="ruled" style="--steps:${i.work.length}">${'<div class="work"></div>'.repeat(9)}</div>` : '';
    return `<div class="problem"><p class="story">${esc(i.text).replace(/(&#\d+;)|\d+/g, (d, code) => code ?? f.n(d))}</p>${under}</div>`;
  }, (i, f) => `<b>${digits(i.answer, f.n)}</b> <small>${i.work.map((w) => digits(w, f.n)).join('; ')}</small>`),
};
