// Word problems. The wording comes from templates.json, the numbers from the settings and from what things
// really cost, and gender and number from each noun's own forms in word-parts.json.
import { lineUp } from '../../core/stream.ts';
import type { Rng } from '../../core/rng.ts';
import type { Ctx, Fmt, Item, Stream } from '../../core/types.ts';
import { pic } from '../../sheet/parts.ts';
import { range, type Op } from './facts.ts';
import parts from './word-parts.json';
import shopData from './shop.json';
import templateData from './templates.json';

/** A number in a story: [low, high, step], or a named kind of number. */
type NumberSpec = [number, number, number?] | string;
export interface Template {
  /** price names the number that is what one thing costs. */
  id: string; op: string; topic: string; twist: string; text: string; steps: string[]; unit: string; reviewed: boolean;
  nums: Record<string, NumberSpec>; things?: string[]; price?: string; since?: number; until?: number;
  /** Multiplies or divides by numbers past the tables, such as 24 × 135. */
  wide?: boolean;
}
export interface Step { x: number; op: Op; y: number; r: number; rem?: number }
export interface StoryItem extends Item { text: string; steps: Step[]; unit: string; op: Op; signs: Op[]; lines: boolean; commas?: boolean; /** The number in the text that the working does not need. */ spare?: number }
export interface Thing { sg: string; pl: string; ob: string; os: string; g: string; en: string; price?: number[]; pic?: string; since?: number; reviewed: boolean }

export const templates = templateData as unknown as Template[];
export const things = parts.things as unknown as Record<string, Thing>;
export const shopAsks = shopData as unknown as { id: string; ask: string; text: string; steps: string[]; unit: string; reviewed: boolean }[];

interface Dated { since?: number; until?: number }
type Cast = Record<string, Partial<Thing> & { hi?: string; g?: string; reviewed: boolean }>;

/**
 * {a} a number, {who} a name, {thing} the plural noun, {thing.sg} singular, {thing.ob} plural and {thing.os}
 * singular before के/में/से, {thing?थे|थीं} masculine or feminine form to agree with that noun or name.
 */
export function fill(text: string, cast: Cast, nums: Record<string, number>): string {
  return text.replace(/\{(\w+)(?:\.(sg|ob|os))?(?:\?([^|}]*)\|([^}]*))?\}/g, (_, id, form: 'sg' | 'ob' | 'os' | undefined, masc, fem) => {
    if (id in nums) return String(nums[id]);
    const word = cast[id];
    if (!word) throw new Error(`Template uses {${id}}, which has no value`);
    if (masc !== undefined) return word.g === 'f' ? fem : masc;
    return word.hi ?? word[form ?? 'pl']!;
  });
}

const NOTES = [10, 20, 50, 100, 200, 500];
interface Limits { max: number; tables: number[]; rem: boolean }

function draw(spec: NumberSpec, rng: Rng, cast: Cast, { max, tables, rem }: Limits): number {
  if (spec === 'times') return rng.int(2, 10);
  if (spec === 'table') return rng.one(tables);
  if (spec === 'over') return rem ? rng.int(1, 9) : 0;
  if (spec === 'note') return 0; // Worked out once the cost is known.
  const price = spec === 'price' ? cast.thing.price : spec === 'price2' ? cast.thing2.price : undefined;
  const [lo, hi, step = 1] = (price ?? spec) as [number, number, number?];
  return step * rng.int(Math.ceil(lo / step), Math.max(Math.ceil(lo / step), Math.floor(Math.min(hi, max) / step)));
}

const parse = (step: string) => {
  const [, x, op, y] = step.match(/^(\w+)([-+*/])(\w+)$/)!;
  return { x, op: op as Op, y };
};

/** Works through the steps. Null if any number would be unreasonable for this sheet. */
function workOut(steps: string[], nums: Record<string, number>, max: number): Step[] | null {
  let r = 0;
  const out: Step[] = [];
  for (const raw of steps) {
    const { x, op, y } = parse(raw);
    // r is the result so far; r1 and r2 are the results of the first and second steps.
    const [p, q] = [x, y].map((v) => (v === 'r' ? r : /^r\d$/.test(v) ? out[Number(v[1]) - 1].r : nums[v]));
    const rem = op === '/' ? p % q : 0;
    r = op === '+' ? p + q : op === '-' ? p - q : op === '*' ? p * q : (p - rem) / q;
    if (r < 2 || r > max || p > max || q > max) return null;
    out.push({ x: p, op, y: q, r, ...(rem ? { rem } : {}) });
  }
  return out;
}

/** The largest number a template can reach, to choose stories that suit big numbers. */
const reach = (t: Template) => Math.max(...Object.values(t.nums).map((n) => (Array.isArray(n) ? n[1] : n.startsWith('price') ? 400 : n === 'note' ? 500 : 100)));

/** The largest number a story can work out, given the highest its own numbers go. */
function most(t: Template): number {
  const top = (n: NumberSpec) => (Array.isArray(n) ? n[1] : n.startsWith('price') ? 400 : n === 'note' ? 500 : 10);
  const nums = Object.fromEntries(Object.entries(t.nums).map(([id, n]) => [id, top(n)]));
  if ('k' in nums) nums.a = nums.k * nums.b;
  const steps = workOut(t.steps, nums, Infinity);
  return steps ? Math.max(...steps.flatMap((s) => [s.x, s.r])) : reach(t);
}
/** Numbers of the same sort, such as this year's crop and last year's, should not be wildly different, nor a difference tiny. */
function balanced(t: Template, nums: Record<string, number>, steps: Step[]): boolean {
  if (steps.some((s) => s.op === '-' && s.r < s.x * 0.08)) return false;
  if (t.steps.some((s) => /[*/]/.test(s))) return true;
  const drawn = Object.entries(t.nums).filter((e): e is [string, [number, number, number?]] => Array.isArray(e[1]));
  return drawn.every(([a, x]) => drawn.every(([b, y]) => x[1] > y[1] * 2.5 || y[1] > x[1] * 2.5 || nums[a] >= nums[b] * 0.3));
}
/** Stories from this content version on suit any size of number. Older sheets must keep choosing the old way. */
const SIZED = { since: 5 };

/** Lines of text at the sheet's story size. Signs above and below letters take no width. */
export const textLines = (text: string) => Math.ceil(text.replace(/[\u0900-\u0902\u093C\u0941-\u0948\u094D]/g, '').length / 52);

export function stories(ctx: Ctx): Stream {
  const ops = (ctx.params.ops as string[] | undefined) ?? ctx.many('ops');
  const sized = ctx.live(SIZED);
  /** Multiplying and dividing within the tables, past them, or both. */
  const wide = sized ? ctx.one('wide') : 'no';
  const max = Number((wide !== 'no' && ctx.params.wideMax) || (ctx.params.max ?? ctx.one('max')));
  const lengths = sized ? ctx.many('steps') : undefined;
  /** Stories with a number that is not needed. They have a skill of their own, and call that number d. */
  const extra = Boolean(ctx.params.extra);
  const twists = extra ? ['extra'] : ctx.many('twist') ?? ['plain'];
  const topics = ctx.many('topics');
  const rem = ctx.one('rem') ?? 'no';
  const limits = { max, tables: ctx.many('tables').map(Number) };
  const lines = ctx.one('space') === 'lines';
  const rng = ctx.rng('stories');

  const deck = (op: string, wanted: (t: Template) => boolean) => {
    const fits = templates.filter((t) => t.op === op && (t.twist === 'extra') === extra && ctx.live(t) && wanted(t));
    // Multiplying and dividing stories only come in the plain kind.
    const twisted = fits.filter((t) => twists.includes(t.twist) || op === '*' || op === '/' || op === '2');
    const onTopic = twisted.filter((t) => topics.includes(t.topic));
    const pool = onTopic.length ? onTopic : [];
    if (!sized) {
      const big = pool.filter((t) => op === '*' || op === '/' || reach(t) >= max / 4);
      return rng.shuffle(big.length >= 3 ? big : pool);
    }
    const right = pool.filter((t) => {
      if (lengths && !lengths.includes(String(t.steps.length))) return false;
      if (Object.values(t.nums).some((n) => Array.isArray(n) && n[0] > max)) return false;
      return !t.steps.some((s) => /[*/]/.test(s)) || (t.wide ? wide !== 'no' : wide !== 'yes');
    });
    // Stories that only make sense with small numbers wait until the limit is low, or there is nothing else.
    const big = right.filter((t) => (!t.wide && t.steps.length === 1 && /[*/]/.test(t.steps[0])) || most(t) >= max / 4);
    return rng.shuffle(big.length >= 3 ? big : right);
  };
  const decks = new Map(ops.map((op) => [op, deck(op, (t) => op !== '/' || (t.twist === 'rem') === false)]));
  const over = deck('/', (t) => t.twist === 'rem');
  const people = rng.shuffle(parts.names.filter((p) => ctx.live(p as Dated)));
  const givers = parts.givers.filter((p) => ctx.live(p as Dated));
  let turns: string[] = [];
  let n = 0;
  let divided = 0;
  const recent: string[] = [];
  let topic = '';

  const signs = (['+', '-', '*', '/'] as Op[]).filter((o) => ops.includes(o) || (ops.length < 3 && o !== '/'));

  const once = ctx.live({ since: 7 });
  const make = (kind: string): StoryItem | undefined => {
    for (let round = 0; round < (once ? 200 : 40); round++) {
      if (!turns.length) turns = rng.shuffle(ops);
      const op = turns.pop()!;
      const leaves = op === '/' && (rem === 'yes' || (rem === 'mix' && divided++ % 2 === 0));
      const queue = leaves ? over : decks.get(op)!;
      if (!queue.length) continue;
      // The next story in line, on a new topic if there is one.
      const at = queue.slice(0, Math.ceil(queue.length / 2)).findIndex((x) => x.topic !== topic);
      const [t] = queue.splice(Math.max(0, at), 1);
      // Each story is told once, however many questions are asked for. Older sheets told them again with new numbers.
      if (!once) queue.push(t);
      for (let tries = 0; tries < 300; tries++) {
        const cast: Cast = { who: people[n % people.length], who2: people[(n + 1) % people.length], giver: rng.one(givers) };
        const [one, two] = rng.shuffle(t.things ?? []);
        if (one) cast.thing = things[one];
        if (two) cast.thing2 = things[two];
        const nums: Record<string, number> = {};
        for (const [id, spec] of Object.entries(t.nums)) nums[id] = draw(spec, rng, cast, { ...limits, rem: leaves });
        // People pay with the smallest note that covers it.
        if (t.nums.c === 'note') { const cost = workOut(t.steps.slice(0, 1), nums, max)?.[0].r; nums.c = NOTES.find((v) => cost !== undefined && v > cost && v <= max) ?? 0; }
        // Prefer things that have not just been used, at prices they really sell for.
        const names = [one, two].filter(Boolean);
        if (tries < 60 && names.some((x) => recent.includes(x))) continue;
        const price = t.price && cast.thing.price;
        if (tries < 200 && price && (nums[t.price!] < price[0] || nums[t.price!] > price[1])) continue;
        // Division is built backwards: b in each share, k shares, and what is left over.
        if ('k' in nums) { if (nums.left >= nums.b) continue; nums.a = nums.k * nums.b + (nums.left ?? 0); }
        const steps = workOut(t.steps, nums, max);
        if (!steps || Boolean(steps.some((s) => s.rem)) !== leaves) continue;
        // Equal to a number that is used, it could not be told apart.
        if (extra && steps.some((s) => [s.x, s.y, s.r].includes(nums.d))) continue;
        if (steps.some((s, i) => i > 0 && s.y < 2) || steps.some((s) => s.op === '-' && s.y < 2)) continue;
        // Use the size of number that was asked for, once the story allows it.
        const size = Math.max(...steps.flatMap((s) => [s.x, s.r]));
        if (tries < 150 && (sized ? t.wide || !'*/'.includes(op) : !'*/'.includes(op)) && size < Math.min(max, sized ? most(t) : reach(t)) * 0.3) continue;
        if (sized && tries < 150 && !(t.wide ? balanced(t, nums, steps) : size >= Math.max(...limits.tables) * 2 && balanced(t, nums, steps))) continue;
        n++;
        recent.push(...names);
        if (recent.length > 6) recent.splice(0, recent.length - 6);
        topic = t.topic;
        const text = fill(t.text, cast, nums);
        const used = Object.entries(cast).filter(([id]) => new RegExp(`\\{${id}[.?}]`).test(t.text));
        return {
          kind, key: `${t.id}:${Object.values(nums)}`, text, reads: [], steps, op: op as Op, signs, lines, commas: sized, ...(extra && { spare: nums.d }),
          unit: fill(t.unit, cast, nums), reviewed: t.reviewed && used.every(([, p]) => p.reviewed),
          tall: textLines(text) * 10.5 + 4 + (kind === 'story' || kind === 'spare' ? 0 : 14) + (lines && kind !== 'sign' ? steps.length * 11 + 2 : 0)
            // What is left over is written on a line of its own when the numbers are long.
            + (lines && kind !== 'sign' && t.wide && steps.some((s) => s.rem) && ctx.live({ since: 7 }) ? 11 : 0),
        };
      }
    }
    return undefined;
  };
  const stream = lineUp(ctx, make);
  const made = stream.items as StoryItem[];
  if (!made.length) return { ...stream, blocked: { text: 'No stories fit these settings. Choose more topics, or change the numbers.' } };
  const missing = ops.filter((op) => op !== '2' && !made.some((i) => i.op === op)).map((op) => SIGNS[op]);
  const text = missing.length ? `No ${missing.join(' or ')} stories fit these settings. Try a higher limit, or more topics.`
    : rem !== 'no' && !made.some((i) => i.steps.some((s) => s.rem)) ? 'No stories with something left over fit these settings. Choose more topics.'
    : made.length < 5 ? `Only ${made.length} different ${made.length === 1 ? 'story fits' : 'stories fit'} these settings. Choose more topics.` : '';
  return text ? { ...stream, notice: { text } } : stream;
}
const SIGNS: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };

/** A price list with pictures, and questions that can only be answered by reading it. */
export function shop(ctx: Ctx): Stream {
  const rng = ctx.rng('shop');
  const max = Number(ctx.one('max'));
  const lines = ctx.one('space') === 'lines';
  const step = max > 100 ? 10 : max > 20 ? 5 : 1;
  const sellable = Object.entries(things).filter(([, t]) => ctx.live(t) && t.pic && t.price && t.price[0] <= max && t.price[1] >= max / 7);
  const taken = new Set<number>();
  const board: { id: string; thing: Thing; price: number }[] = [];
  for (const [id, thing] of rng.shuffle(sellable)) {
    // Different prices, so every comparison has an answer.
    const free = range(1, max / step).map((n) => n * step).filter((p) => p >= thing.price![0] && p <= thing.price![1] && !taken.has(p));
    if (!free.length || board.length === 6) continue;
    const price = rng.one(free);
    taken.add(price);
    board.push({ id, thing, price });
  }
  const asks = ctx.many('asks');
  const deck = rng.shuffle(asks.flatMap((ask) => shopAsks.filter((a) => a.ask === ask)));
  const people = rng.shuffle(parts.names.filter((p) => ctx.live(p as Dated)));
  let n = 0;
  const make = (kind: string): StoryItem | undefined => {
    for (let tries = 0; tries < 400; tries++) {
      const ask = deck[n % deck.length];
      if (tries % 40 === 39) n++;
      const [x, y] = rng.shuffle(board);
      const nums: Record<string, number> = { p: x.price, q: y.price, n: rng.int(2, max > 100 ? 4 : 6), note: rng.one([...NOTES, 1000]), money: 0 };
      nums.money = nums.p * rng.int(2, 9);
      const steps = workOut(ask.steps, nums, max > 100 ? 2000 : max > 20 ? 500 : 100);
      if (!steps || steps.some((s) => s.rem)) continue;
      const cost = steps.length > 1 ? steps[0].r : nums.p;
      // A shopper pays with the smallest note that covers it.
      if (ask.steps.join().includes('note') && NOTES.concat(1000).find((v) => v > cost) !== nums.note) continue;
      n++;
      const cast: Cast = { x: x.thing, y: y.thing, who: people[n % people.length] };
      const text = fill(ask.text, cast, nums);
      return {
        kind, key: ctx.live({ since: 7 }) ? `${ask.id}:${(/\{y/.test(ask.text) ? ask.ask === 'both' ? [x.id, y.id].sort() : [x.id, y.id] : [x.id]).join(':')}` : `${ask.id}:${x.id}:${/\{y/.test(ask.text) ? y.id : ''}:${nums.n}:${nums.money}`, text, reads: [], steps, lines,
        op: steps[steps.length - 1].op, signs: [], unit: fill(ask.unit, cast, nums),
        reviewed: ask.reviewed && [x.thing, y.thing].every((t) => t.reviewed),
        tall: textLines(text) * 10.5 + 4 + (lines ? steps.length * 11 + 2 : 0),
      };
    }
    return undefined;
  };
  const intro = {
    everyPage: true,
    height: 56,
    html: (f: Fmt) => `<section class="prices">${board.map(({ thing, price }) => `<div>${pic(thing.pic!)}<span>${thing.sg}</span><b>${f.n(price)} रुपये</b></div>`).join('')}</section>`,
  };
  return { ...lineUp(ctx, make), intro };
}
