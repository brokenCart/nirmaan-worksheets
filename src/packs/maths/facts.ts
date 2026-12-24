// Sums. Every number is worked out here from the skill's settings; nothing is stored.
import { lineUp } from '../../core/stream.ts';
import type { Rng } from '../../core/rng.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';

export type Op = '+' | '-' | '*' | '/';
/** nums joined by op make r, with rem left over when dividing. */
export interface Fact { op: Op; nums: number[]; r: number; rem?: number }
export interface FactItem extends Item {
  fact: Fact;
  /** Which number is missing. nums.length means the answer. */
  gap: number;
  pic?: string;
  /** Where the number line ends. */
  end?: number;
  /** The answer printed in a right-or-wrong question. */
  claim?: number;
  /** 5 + 3 = 6 + 2 is stored as [6, 2]. */
  other?: [number, number];
}
export interface GridItem extends Item { op: Op; down: number[]; across: number[] }

export const range = (lo: number, hi: number) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
export const COUNTABLE = ['aam', 'seb', 'phool', 'patang', 'machhli', 'gend', 'tara', 'patta', 'pencil', 'kela', 'laddu', 'cup'];

/** True if adding these in columns carries, or for two numbers if subtracting the second borrows. */
export function carries(nums: number[], op: Op): boolean {
  for (let place = 1; place <= Math.max(...nums); place *= 10) {
    const digits = nums.map((n) => Math.floor(n / place) % 10);
    if (op === '+' ? digits.reduce((a, b) => a + b) > 9 : digits[0] < digits[1]) return true;
  }
  return false;
}

/** 3 + 5 and 5 + 3 are the same question. */
const keyOf = (f: Fact) => `${f.op === '+' || f.op === '*' ? [...f.nums].sort((a, b) => a - b) : f.nums}${f.op}`;
/** Sums with 0, 1 or an answer of 0 need no thought, so they wait until the others are used. */
const easy = (f: Fact) => f.nums.some((n) => n < 2) || f.r < 1 || (f.op === '/' && f.r < 2) || (f.op === '-' && f.nums[1] === f.nums[0]);

type Take = (accept: (f: Fact) => boolean, kind: string) => Fact | undefined;

/** Hands out facts one at a time, keeping neighbours unlike each other. */
function source(rng: Rng, all: Fact[] | (() => Fact | undefined)): Take {
  const last: Fact[] = [];
  const alike = (f: Fact) => last.some((l) => l.r === f.r || l.nums.some((n, i) => n === f.nums[i] && f.op !== '/'));
  const give = (f: Fact) => { last.push(f); if (last.length > 1) last.shift(); return f; };
  if (typeof all === 'function') {
    const used = new Set<string>();
    return (accept) => {
      for (let tries = 0; tries < 4000; tries++) {
        const f = all();
        if (!f) { if (tries > 1000 && !used.size) return undefined; continue; }
        if (used.has(keyOf(f)) || !accept(f) || (easy(f) && tries <= 2000) || (tries < 200 && alike(f))) continue;
        used.add(keyOf(f));
        return give(f);
      }
      return undefined;
    };
  }
  const unique = [...new Map(all.map((f) => [keyOf(f), f])).values()];
  const mixed = rng.shuffle(unique);
  const line = [...mixed.filter((f) => !easy(f)), ...mixed.filter(easy)];
  return (accept) => {
    let at = line.findIndex((f) => accept(f) && !alike(f));
    if (at < 0) at = line.findIndex(accept);
    return at < 0 ? undefined : give(line.splice(at, 1)[0]);
  };
}

const within = (n: number, [lo, hi]: [number, number]) => n >= lo && n <= hi;
/** Few enough pairs to list them all, which guarantees none are missed. */
const SMALL = 15000;

function pairs(rng: Rng, a: [number, number], b: [number, number], build: (x: number, y: number) => Fact | undefined, pick: (rng: Rng, r: [number, number]) => number = (g, r) => g.int(...r)): Take {
  const size = (a[1] - a[0] + 1) * (b[1] - b[0] + 1);
  return source(rng, size <= SMALL
    ? range(...a).flatMap((x) => range(...b).map((y) => build(x, y))).filter((f) => f !== undefined)
    : () => build(pick(rng, a), pick(rng, b)));
}

/** A number from a range. Short and long numbers are equally likely, or a range like 10 to 9999 would give almost only 4 digits. */
function anyLength(rng: Rng, [lo, hi]: [number, number]): number {
  const digits = rng.int(String(lo).length, String(hi).length);
  return rng.int(Math.max(lo, digits > 1 ? 10 ** (digits - 1) : 0), Math.min(hi, 10 ** digits - 1));
}

/** Numbers that can be added to the first without carrying anywhere, chosen digit by digit. */
function noCarry(rng: Rng, first: number, count: number, [lo, hi]: [number, number]): number[] {
  const nums = [first];
  for (let k = 0; k < count; k++) {
    let n = 0;
    const lengths = rng.int(String(lo).length, String(hi).length);
    for (let place = 10 ** (lengths - 1); place >= 1; place /= 10) {
      const room = 9 - nums.reduce((sum, x) => sum + (Math.floor(x / place) % 10), 0);
      n += place * rng.int(0, Math.max(0, room));
    }
    nums.push(n);
  }
  return nums;
}

const wantsCarry = (ctx: Ctx) => {
  const want = ctx.one('carry') ?? 'any';
  return (nums: number[], op: Op) => want === 'any' || carries(nums, op) === (want === 'yes');
};

function addSource(ctx: Ctx, rng: Rng): Take {
  const [num, sum] = [ctx.range('num'), ctx.range('sum')];
  const carry = wantsCarry(ctx);
  const build = (nums: number[]): Fact | undefined => {
    const r = nums.reduce((a, b) => a + b);
    return within(r, sum) && carry(nums, '+') ? { op: '+', nums, r } : undefined;
  };
  const two = ctx.range('two');
  const rest = ctx.one('terms') === '3' ? 2 : 1;
  if (rest === 1 && (num[1] - num[0] + 1) * (two[1] - two[0] + 1) <= SMALL) return pairs(rng, num, two, (x, y) => build([x, y]));
  return source(rng, () => {
    if (ctx.one('carry') === 'no') {
      const nums = noCarry(rng, anyLength(rng, num), rest, two);
      return nums.slice(1).every((n) => within(n, two)) ? build(nums) : undefined;
    }
    const nums = [anyLength(rng, num), ...(rest === 2 ? [anyLength(rng, two)] : [])];
    const sofar = nums.reduce((a, b) => a + b);
    // The last number is chosen to land in the range of answers.
    const last: [number, number] = [Math.max(two[0], sum[0] - sofar), Math.min(two[1], sum[1] - sofar)];
    return last[0] <= last[1] ? build([...nums, anyLength(rng, last)]) : undefined;
  });
}

function subSource(ctx: Ctx, rng: Rng): Take {
  const carry = wantsCarry(ctx);
  const [num, off] = [ctx.range('num'), ctx.range('take')];
  const build = (x: number, y: number): Fact | undefined => (x >= y && carry([x, y], '-') ? { op: '-', nums: [x, y], r: x - y } : undefined);
  if ((num[1] - num[0] + 1) * (off[1] - off[0] + 1) > SMALL) {
    return source(rng, () => {
      const x = anyLength(rng, num);
      return x >= off[0] ? build(x, anyLength(rng, [off[0], Math.min(off[1], x)])) : undefined;
    });
  }
  return pairs(rng, num, off, build);
}

const tables = (ctx: Ctx) => ctx.many('tables').map(Number);

const mulSource = (ctx: Ctx, rng: Rng) => (ctx.params.long
  ? pairs(rng, ctx.range('num'), ctx.range('two'), (x, y) => ({ op: '*', nums: [x, y], r: x * y }), anyLength)
  : source(rng, tables(ctx).flatMap((x) => range(...ctx.range('by')).map((y): Fact => ({ op: '*', nums: [x, y], r: x * y })))));

/** Long division: any divisor, with an answer of 10 or more wherever the ranges allow one. */
function longDivSource(ctx: Ctx, rng: Rng): Take {
  const [rem, num, by] = [ctx.one('rem'), ctx.range('num'), ctx.range('by')];
  const from = (over: boolean) => source(rng, () => {
    const y = anyLength(rng, by);
    const left = over ? rng.int(1, y - 1) : 0;
    const most = Math.floor((num[1] - left) / y);
    const least = Math.max(Math.ceil((num[0] - left) / y), Math.min(10, most));
    if (least > most) return undefined;
    const r = anyLength(rng, [least, most]);
    return { op: '/', nums: [r * y + left, y], r, ...(rem !== 'no' && { rem: left }) };
  });
  return rem === 'mix' ? inTurn(from(false), from(true)) : from(rem === 'yes');
}

/** Exact and left over by turns, starting with one that leaves something over. */
function inTurn(exact: Take, over: Take): Take {
  // Each kind of question takes its own turns, or two kinds would always get one sort each.
  const turns = new Map<string, number>();
  const next = (kind: string) => { const n = turns.get(kind) ?? 0; turns.set(kind, n + 1); return n; };
  return (accept, kind) => (next(kind) % 2 ? exact(accept, kind) ?? over(accept, kind) : over(accept, kind) ?? exact(accept, kind));
}

function divSource(ctx: Ctx, rng: Rng): Take {
  if (ctx.params.long) return longDivSource(ctx, rng);
  const rem = ctx.one('rem') ?? 'no';
  // Built backwards from the table, so what is left over is always exactly what was meant.
  const exact = tables(ctx).flatMap((y) => range(...ctx.range('by')).map((r): Fact => ({ op: '/', nums: [r * y, y], r })));
  const over = tables(ctx).flatMap((y) => range(...ctx.range('by')).flatMap((r) => range(1, y - 1).map((left): Fact => ({ op: '/', nums: [r * y + left, y], r, rem: left }))));
  if (rem === 'no') return source(rng, exact);
  if (rem === 'yes') return source(rng, over);
  // A box for what is left over is always shown, or its absence would give the answer away.
  return inTurn(source(rng, exact.map((f) => ({ ...f, rem: 0 }))), source(rng, over));
}

/** A wrong answer a child might really give. */
function slip(rng: Rng, { op, nums, r }: Fact, long = false): number {
  const [a, b] = nums;
  const near = [r + 1, r - 1];
  if (op === '+') {
    if (r > 20) near.push(r + 10, r - 10);
    // Forgetting to carry.
    if (carries(nums, '+') && r > 20) near.push(r - 10, r - 10);
  }
  if (op === '-') {
    if (a > 20) near.push(r + 10);
    // Taking the smaller digit from the larger, whichever way round it is.
    const flipped = [1, 10, 100, 1000, 10000].reduce((t, p) => t + p * Math.abs((Math.floor(a / p) % 10) - (Math.floor(b / p) % 10)), 0);
    near.push(flipped, flipped);
  }
  // In long multiplication: a slip in the tens, or the second row not moved along.
  if (op === '*' && long) near.push(r + 10, r - 10, r + 100, b > 9 ? a * (b % 10) + a * Math.floor(b / 10) : r - a);
  else if (op === '*') near.push(r + a, r - a, ...(r > 100 ? [] : [a + b]));
  if (op === '/') near.push(r + 2);
  // In long division: a zero left out of the answer, or a slip in the tens.
  if (op === '/' && long) near.push(...(/0/.test(String(r)) ? [Number(String(r).replace('0', '')), Number(String(r).replace('0', ''))] : []), r + 10, ...(r > 19 ? [r - 10] : []));
  return rng.one(near.filter((n) => n !== r && n >= 0));
}

const base = (kind: string, key: string): Item => ({ kind, key, reads: [], reviewed: true });

export function factStream(op: Op) {
  return (ctx: Ctx): Stream => {
    const rng = ctx.rng('facts');
    const extra = ctx.rng('extra');
    const take = { '+': addSource, '-': subSource, '*': mulSource, '/': divSource }[op](ctx, rng);
    const pics = extra.shuffle(COUNTABLE);
    let turn = 0;
    const long = Boolean(ctx.params.long);
    const split = op === '+' && String(ctx.range('num')) !== String(ctx.range('two'));
    /** Not every sum suits every kind of question. */
    const suits: Record<string, (f: Fact) => boolean> = {
      pics: (f) => f.nums.length === 2 && f.nums.every((n) => n >= 1 && n <= 5),
      dots: (f) => f.nums[0] <= 10,
      line: (f) => f.nums.length === 2 && f.nums.every((n) => n > 0) && Math.max(...f.nums, f.r) <= 20,
      bond: (f) => f.nums.length === 2,
      balance: (f) => f.nums.length === 2 && f.r >= 4,
      // × 20 leaves a row of zeros, so it is only used when nothing else was asked for.
      column: (f) => Math.max(...f.nums) >= 10 && !(long && f.nums[1] > 9 && f.nums[1] % 10 === 0 && ctx.range('two')[0] < ctx.range('two')[1]),
      array: (f) => f.nums[0] <= 6 && f.nums[1] <= 10,
      skip: (f) => f.nums[1] <= 10,
      helper: (f) => !f.rem && f.r < 100,
      missing: (f) => !f.rem,
      check: (f) => long || !f.rem,
    };
    const make = (kind: string): FactItem | GridItem | undefined => {
      if (kind === 'grid') return gridItem(ctx, extra, op);
      const found = take(suits[kind] ?? (() => true), kind);
      if (!found) return undefined;
      // Either order is fine for + and ×, except where the picture or the settings fix it.
      const flip = (op === '+' || op === '*') && !split && !long && !['array', 'skip'].includes(kind);
      const fact = flip ? { ...found, nums: extra.shuffle(found.nums) } : found;
      const item: FactItem = { ...base(kind, `${kind} ${keyOf(fact)}`), fact, gap: fact.nums.length };
      const at = turn++;
      if (kind === 'pics') item.pic = pics[at % pics.length];
      if (kind === 'line') item.end = ctx.range(op === '+' ? 'sum' : 'num')[1] > 10 ? 20 : 10;
      if (kind === 'missing') item.gap = extra.int(0, fact.nums.length - 1);
      // The whole is given twice in three, so finding a part is practised most.
      if (kind === 'bond') item.gap = at % 3 === 0 ? 2 : extra.int(0, 1);
      if (kind === 'balance') {
        const other = extra.one(range(1, fact.r - 1).filter((n) => !fact.nums.includes(n)));
        item.other = [other, fact.r - other];
      }
      // Three long numbers stand taller in a column.
      if (kind === 'column' && fact.nums.length > 2 && Math.max(...fact.nums) > 9999) item.tall = 50;
      // Room for the two rows that are added up.
      if (kind === 'column' && op === '*' && fact.nums[1] > 9) item.tall = 72;
      // One step for each digit the answer could have. The answer's own length would be a hint.
      if (kind === 'longDiv') item.tall = 22 + 16 * (String(fact.nums[0]).length - String(fact.nums[1]).length + 1);
      if (kind === 'check') item.claim = extra.next() < 0.5 ? fact.r : slip(extra, fact, long);
      return item;
    };
    return lineUp(ctx, (kind) => {
      const item = make(kind);
      return item && 'fact' in item ? { ...item, cols: columnsFor(item) } : item;
    });
  };
}

/** How many of this question fit side by side. Undefined means the usual number. */
function columnsFor({ kind, fact: { op, nums, r, rem }, gap }: FactItem): number | undefined {
  const length = (n: number) => String(n).length;
  if (kind === 'column') return (op === '*' ? length(nums[0]) + length(nums[1]) > 4 : Math.max(...nums.map(length)) > 3) ? 2 : undefined;
  if (kind === 'longDiv') return length(nums[0]) + length(nums[1]) > 4 ? 2 : undefined;
  if (kind === 'balance') return r > 99 ? 1 : undefined;
  if (kind !== 'result' && kind !== 'missing') return undefined;
  // Digits are 5.8 mm wide, signs with their spaces 10.2 mm, and a row of two leaves 77 mm for each.
  const all = [...nums, r];
  const mm = all.reduce((sum, n, i) => sum + (i === gap ? (n > 9999 ? 38 : n > 999 ? 28 : n > 99 ? 22 : 16) : 5.8 * length(n)), 0) + 10.2 * nums.length + (rem !== undefined && kind === 'result' ? 31 : 0);
  return mm > 77 ? 1 : undefined;
}

function gridItem(ctx: Ctx, rng: Rng, op: Op): GridItem | undefined {
  /** A few numbers stand in for a long range. */
  const some = (r: [number, number]) => (r[1] - r[0] > 100 ? range(1, 40).map(() => anyLength(rng, r)).filter((n, i, all) => all.indexOf(n) === i) : range(...r));
  const [side, top] = op === '*' ? [tables(ctx), some(ctx.range('by'))] : [some(ctx.range('num')), some(ctx.range('two'))];
  const useful = (list: number[]) => (list.filter((n) => n > 1).length > 3 ? list.filter((n) => n > 1) : list);
  // A table adds two numbers at a time.
  if (op === '+' && ctx.one('terms') === '3') return undefined;
  const carry = wantsCarry(ctx);
  // The side is drawn first, then the top from only those numbers that suit every row.
  const suits = (x: number, y: number) => op !== '+' || (within(x + y, ctx.range('sum')) && carry([x, y], '+'));
  const pick = (list: number[], n: number) => rng.shuffle(list).slice(0, n).sort((a, b) => a - b);
  for (let tries = 0; tries < 200; tries++) {
    const down = pick(useful(side), 3);
    if (down.length < 2) return undefined;
    const across = pick(useful(top.filter((y) => down.every((x) => suits(x, y)))), 3);
    if (across.length === 3) return { ...base('grid', `grid${down}${op}${across}`), op, down, across };
  }
  return undefined;
}
