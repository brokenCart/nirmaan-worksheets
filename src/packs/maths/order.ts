// Sums where the order of working matters: brackets, then ÷ and ×, then + and −, from left to right.
import { lineUp } from '../../core/stream.ts';
import type { Rng } from '../../core/rng.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range, type Op } from './facts.ts';

/** nums with ops between them. wrap is the first and last number inside the brackets. */
export interface Sum { nums: number[]; ops: Op[]; wrap?: [number, number] }
export interface OrderItem extends Item {
  sum: Sum;
  /** The sum after each step. The last one is the answer. */
  steps: Sum[];
  r: number;
  /** The place of the sign that is worked out first. */
  first: number;
  /** Whether there are lines to write the steps on. */
  lines: boolean;
  /** The answer printed in a right-or-wrong question. */
  claim: number;
}

const work: Record<Op, (a: number, b: number) => number> = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b };
const strong = (op: Op) => op === '*' || op === '/';
/** Dividing can leave a fraction in a wrong order of working, which is compared but never printed. */
const same = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** The place of the sign to work out next. */
export function firstOf({ ops, wrap }: Sum): number {
  const open = wrap ? range(wrap[0], wrap[1] - 1) : range(0, ops.length - 1);
  return open.find((at) => strong(ops[at])) ?? open[0];
}

/** The sum after working out one sign, or nothing if a bracket stands between its numbers. */
function after({ nums, ops, wrap }: Sum, at: number): Sum | undefined {
  const next = { nums: [...nums.slice(0, at), work[ops[at]](nums[at], nums[at + 1]), ...nums.slice(at + 2)], ops: ops.filter((_, i) => i !== at) };
  if (!wrap || at > wrap[1]) return { ...next, wrap };
  const [from, to] = wrap;
  if (at + 1 < from) return { ...next, wrap: [from - 1, to - 1] };
  if (at < from || at >= to) return undefined;
  return to - from > 1 ? { ...next, wrap: [from, to - 1] } : next;
}

const keyOf = ({ nums, ops, wrap }: Sum) => `${nums}${ops}${wrap ?? ''}`;
function stepsOf(sum: Sum): Sum[] {
  const out: Sum[] = [];
  for (let now = sum; now.ops.length;) out.push(now = after(now, firstOf(now))!);
  return out;
}
const valueOf = (sum: Sum) => { const steps = stepsOf(sum); return steps[steps.length - 1].nums[0]; };

/** Every answer the same numbers and signs could give, worked in any order. */
function anyOrder(nums: number[], ops: Op[]): number[] {
  if (!ops.length) return nums;
  return ops.flatMap((op, at) => anyOrder(nums.slice(0, at + 1), ops.slice(0, at)).flatMap((a) => anyOrder(nums.slice(at + 1), ops.slice(at + 1)).map((b) => work[op](a, b))));
}

/** Everywhere one pair of brackets could go, except round the whole sum. */
const wraps = (count: number): [number, number][] =>
  range(0, count - 2).flatMap((from) => range(from + 1, count - 1).map((to): [number, number] => [from, to])).filter(([from, to]) => to - from < count - 1);

export function order(ctx: Ctx): Stream {
  const rng = ctx.rng('order');
  const extra = ctx.rng('extra');
  const [ops, terms, tables] = [ctx.many('ops') as Op[], ctx.many('terms').map(Number), ctx.many('tables').map(Number)];
  const max = Number(ctx.one('max'));
  const lines = ctx.one('space') === 'lines';
  const mixed = ops.some(strong) && ops.some((op) => !strong(op));

  /** Whole numbers above 0 at every step, and × and ÷ that are in the tables. */
  const fair = (sum: Sum) => {
    if (sum.nums.some((n) => n < 2 || n > max)) return false;
    const small = (n: number) => n >= 2 && n <= 10;
    for (let now = sum; now.ops.length;) {
      const at = firstOf(now);
      const [a, b] = [now.nums[at], now.nums[at + 1]];
      const r = work[now.ops[at]](a, b);
      if (!Number.isInteger(r) || r < 1 || r > max) return false;
      if (now.ops[at] === '*' && !((tables.includes(a) && small(b)) || (tables.includes(b) && small(a)))) return false;
      if (now.ops[at] === '/' && !(tables.includes(b) && small(r))) return false;
      now = after(now, at)!;
    }
    return true;
  };

  /** Numbers that have a good chance of suiting the signs. "fair" has the last word. */
  const numbersFor = (signs: Op[], wrap?: [number, number]): number[] => {
    const top = rng.one([Math.min(10, max), Math.min(20, max), max]);
    const nums = range(0, signs.length).map((i) => (signs[i - 1] === '/' ? rng.one(tables) : signs[i - 1] === '*' || signs[i] === '*' ? rng.one([rng.one(tables), rng.int(2, 10)]) : rng.int(2, top)));
    // What is in the brackets has to come to a number in the tables, if it is then multiplied or divided by.
    if (wrap && (signs[wrap[0] - 1] === '/' || signs[wrap[0] - 1] === '*' || signs[wrap[1]] === '*')) {
      for (let i = wrap[0]; i <= wrap[1]; i++) if (!strong(signs[i]) || i === wrap[1]) nums[i] = rng.int(2, 9);
    }
    signs.forEach((op, i) => { if (op === '/' && signs[i - 1] !== '/') nums[i] = rng.one(tables) * rng.int(2, 10); });
    return nums;
  };

  /** Working in the wrong order has to give a wrong answer, and brackets have to change something. */
  const matters = (sum: Sum, r: number) => (sum.wrap ? !same(valueOf({ ...sum, wrap: undefined }), r) : anyOrder(sum.nums, sum.ops).some((x) => !same(x, r)));

  const suits: Record<string, (sum: Sum, r: number) => boolean> = {
    // Only one sign may be right to start with, so 2 × 3 + 4 × 5 is left out.
    firstSign: (sum, r) => sum.ops.every((_, at) => {
      const other = at === firstOf(sum) ? undefined : after(sum, at);
      return !other || !same(valueOf(other), r);
    }),
    // Only one place for the brackets may give the answer.
    addBrackets: (sum, r) => wraps(sum.nums.length).filter((wrap) => same(valueOf({ ...sum, wrap }), r)).length === 1,
  };

  const used = new Set<string>();
  /** What has run out, so that it is not looked for again. */
  const gone = new Set<string>();
  const find = (kind: string, brackets: boolean): Sum | undefined => {
    if (gone.has(`${kind}${brackets}`)) return undefined;
    // Only + or only × gives the same answer in any order.
    if (ops.every((op) => op === '+') || ops.every((op) => op === '*')) return undefined;
    for (let tries = 0; tries < 80; tries++) {
      const count = rng.one(terms);
      const signs = range(1, count - 1).map(() => rng.one(ops));
      const wrap = brackets ? rng.one(wraps(count)) : undefined;
      // Without brackets, + with − alone teaches little, so it is used only when no other signs were chosen.
      if (!brackets && mixed && !(signs.some(strong) && signs.some((op) => !strong(op)))) continue;
      // With any numbers at all, (2 + 3) + 4 needs no brackets.
      const any = { nums: [97, 41, 13, 5].slice(0, count), ops: signs, wrap };
      if (!matters(any, valueOf(any))) continue;
      // Stay with the same signs for a while, or ÷, which seldom comes out whole, would hardly be seen.
      for (let draws = 0; draws < 60; draws++) {
        const sum = { nums: numbersFor(signs, wrap), ops: signs, wrap };
        if (used.has(keyOf(sum)) || !fair(sum)) continue;
        const r = valueOf(sum);
        if (!matters(sum, r) || !(suits[kind]?.(sum, r) ?? true)) continue;
        used.add(keyOf(sum));
        return sum;
      }
    }
    gone.add(`${kind}${brackets}`);
    return undefined;
  };

  /** One of each two has brackets, in no fixed order. Each kind takes its own turns, or two kinds would always get one sort each. */
  const owed = new Map<string, boolean | undefined>();
  const sumFor = (kind: string) => {
    const want = ctx.one('brackets');
    if (kind === 'addBrackets') return find(kind, true);
    if (want !== 'mix') return find(kind, want === 'yes');
    const now = owed.get(kind) ?? rng.next() < 0.5;
    owed.set(kind, owed.get(kind) === undefined ? !now : undefined);
    return find(kind, now) ?? find(kind, !now);
  };

  const stream = lineUp(ctx, (kind): OrderItem | undefined => {
    const sum = sumFor(kind);
    if (!sum) return undefined;
    const steps = stepsOf(sum);
    const r = valueOf(sum);
    const written = lines && kind === 'inOrder';
    return {
      kind, key: keyOf(sum), reads: [], reviewed: true, sum, steps, r, first: firstOf(sum), lines: written,
      claim: kind === 'orderCheck' && extra.next() < 0.5 ? mistake(extra, sum, r) : r,
      ...(written && { tall: 14 + 10 * steps.length }),
      cols: widthOf(sum, kind, written) > 76 ? 1 : undefined,
    };
  });
  return stream.items.length ? stream : { ...stream, blocked: { text: 'No questions fit these settings. Tick more signs, or choose a bigger “Numbers up to”.' } };
}

/** The answer a child gets by working in the wrong order. */
function mistake(rng: Rng, sum: Sum, r: number): number {
  const wrong = (list: number[]) => list.filter((n) => Number.isInteger(n) && n >= 0 && !same(n, r));
  // Straight from left to right, or as if the brackets were not there, are the usual ones.
  const usual = wrong([sum.nums.slice(1).reduce((sofar, n, i) => work[sum.ops[i]](sofar, n), sum.nums[0]), valueOf({ ...sum, wrap: undefined })]);
  const any = usual.length ? usual : wrong(anyOrder(sum.nums, sum.ops));
  return any.length ? rng.one(any) : r + 1;
}

/** About how wide it prints, in mm: digits are 5.8 wide, brackets 3.5, and a sign to circle takes more room than a plain one. */
function widthOf({ nums, ops, wrap }: Sum, kind: string, lines: boolean): number {
  const mm = 5.8 * nums.join('').length + (kind === 'firstSign' ? 14 : 10.2) * ops.length + (wrap ? 7 : 0);
  // With lines to write on it is printed smaller. Without, it has a box for the answer.
  return lines ? mm * .85 : kind === 'inOrder' ? mm + 26 : mm;
}
