// Words in pairs: opposites, masculine and feminine, one and many. The pairs are in pairs.json.
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Notice, Stream } from '../../core/types.ts';
import { splitAksharas } from './akshara.ts';
import { choose, LEAST, type Entry } from './generators.ts';
import pairData from './pairs.json';

export interface Pair extends Entry {
  set: string; a: string; b: string; en: string;
  /** Opposites, partners and nouns are everyday or harder words. One-and-many pairs go by how the word ends. */
  level?: string; type?: string;
  /** Words that could also pass as an answer, so they are never offered beside this pair. */
  notWith?: string[];
}
interface Noun extends Entry { set: string; a: string; g: string; en: string; level: string }

export interface PairItem extends Item {
  word: string; right: string; en: string; choices: string[];
  /** For matching: both columns, and which row on the right each word on the left belongs to. */
  left: string[]; across: string[]; to: number[];
}

const PAIRS = (pairData as unknown as Pair[]).filter((p) => p.b);
const NOUNS = (pairData as unknown as Noun[]).filter((p) => p.set === 'noun');
const NOUN: Record<string, string> = { opposite: 'pairs of words', gender: 'pairs of words', many: 'words' };
/** Pairs in one matching question. */
const ROWS = 4;

const has = (p: Pair, word: string) => p.a === word || p.b === word;
const bars = (p: Pair, q: Pair) => (p.notWith ?? []).some((w) => has(q, w));
/** True if a word of one could be taken as an answer to the other. */
const clash = (p: Pair, q: Pair) => bars(p, q) || bars(q, p) || has(q, p.a) || has(q, p.b);

/** How much a wrong choice looks and ends like the right one. */
function likeness(a: string, b: string): number {
  const [x, y] = [splitAksharas(a), splitAksharas(b)];
  return Number(a.slice(-1) === b.slice(-1)) * 2 + Number(a[0] === b[0]) - Math.abs(x.length - y.length);
}

export function pairs(ctx: Ctx): Stream {
  const { set } = ctx.params;
  const rng = ctx.rng('pairs');
  const fits = (e: { level?: string; type?: string }) => (e.type ? ctx.many('endings').includes(e.type) : ctx.many('words').includes(e.level!));
  const uses = (kind: string) => ctx.kinds.includes(kind);
  const known = choose(ctx, PAIRS.filter((p) => p.set === set && fits(p)), NOUN[set]);
  const nouns = uses('mera') ? choose(ctx, NOUNS.filter(fits), 'words', 'nouns') : { list: [], short: undefined };
  // Each kind that has too few words is left out, and the notice says what to tick.
  const kinds = ctx.kinds.filter((k) => (k === 'mera' ? nouns : known).list.length >= LEAST);
  const short: Notice | undefined = (uses('mera') ? nouns.short : undefined) ?? (ctx.kinds.some((k) => k !== 'mera') ? known.short : undefined);
  if (!kinds.length) return { items: [], examples: [], blocked: short ?? { text: 'Too few words fit these settings. Allow more kinds of words.' } };

  let left = [...known.list];
  const usedBy = new Map<string, Set<Pair>>();
  const once = ctx.live({ since: 7 });
  /** The next pair in line. In older sheets, pairs could come back in another kind of question once all had been used. */
  const take = (kind: string, ok: (p: Pair) => boolean): Pair | undefined => {
    const used = usedBy.get(kind) ?? new Set();
    const found = left.find(ok) ?? (once ? undefined : known.list.find((p) => !left.includes(p) && !used.has(p) && ok(p)));
    if (!found) return undefined;
    left = left.filter((p) => p !== found);
    usedBy.set(kind, used.add(found));
    return found;
  };
  /** Opposites and partners are asked from either side. */
  const facing = (p: Pair, turned: boolean) => (turned && set !== 'many' ? [p.b, p.a] : [p.a, p.b]);
  const base = (kind: string, key: string, reads: string[], list: Entry[]): PairItem =>
    ({ kind, key: `${kind} ${key}`, reads, reviewed: list.every((e) => e.reviewed), word: '', right: '', en: '', choices: [], left: [], across: [], to: [] });

  const match = (kind: string): PairItem | undefined => {
    const [before, used] = [left, new Set(usedBy.get(kind))];
    const four: Pair[] = [];
    while (four.length < ROWS) {
      const next = take(kind, (p) => !four.some((q) => q === p || clash(p, q)));
      // Too few for a whole question: leave them for the other kinds.
      if (!next) { left = before; usedBy.set(kind, used); return undefined; }
      four.push(next);
    }
    // Partners all face one way, so each column is masculine or feminine.
    const turned = rng.next() < 0.5;
    const sides = four.map((p) => facing(p, set === 'gender' ? turned : rng.next() < 0.5));
    // No word may stand beside its own partner.
    let order = [0, 1, 2, 3];
    while (order.some((n, i) => n === i)) order = rng.shuffle(order);
    const [from, across] = [sides.map(([x]) => x), order.map((n) => sides[n][1])];
    return { ...base(kind, from.join(' '), [...from, ...across], four), left: from, across, to: sides.map((_, i) => order.indexOf(i)) };
  };

  const pick = (kind: string): PairItem | undefined => {
    const p = take(kind, (x) => x.a !== x.b);
    if (!p) return undefined;
    const turned = rng.next() < 0.5;
    const [word, right] = facing(p, turned);
    const others = known.list.filter((q) => !clash(p, q));
    // Partners are offered with others of the same gender, or the gender alone would give the answer.
    const words = set === 'opposite' ? others.flatMap((q) => [q.a, q.b]) : others.map((q) => facing(q, turned)[1]);
    const near = rng.shuffle([...new Set(words)]).map((w) => ({ w, s: likeness(right, w) })).sort((a, b) => b.s - a.s);
    // Of the few most alike, any may come up, so the same word is not offered every time.
    const wrong = [...(set === 'many' ? [word] : []), ...rng.shuffle(near.slice(0, 5).map(({ w }) => w))].slice(0, 2);
    if (wrong.length < 2) return undefined;
    const choices = rng.shuffle([right, ...wrong]);
    const fixed = set === 'many' ? ['एक चार'] : [];
    return { ...base(kind, word, [word, ...choices, ...fixed], [p]), word, right, en: p.en, choices };
  };

  const write = (kind: string): PairItem | undefined => {
    const p = take(kind, () => true);
    if (!p) return undefined;
    const [word, right] = facing(p, rng.next() < 0.5);
    return { ...base(kind, word, [word, right, ...(set === 'many' ? ['एक चार'] : [])], [p]), word, right, en: p.en };
  };

  const line = [...nouns.list];
  const mera = (kind: string): PairItem | undefined => {
    const n = line.shift();
    return n && { ...base(kind, n.a, ['मेरा मेरी', n.a], [n]), word: n.a, right: n.g === 'f' ? 'मेरी' : 'मेरा', en: n.en, choices: ['मेरा', 'मेरी'] };
  };

  const isMatch = (kind: string) => kind.endsWith('Match');
  // One matching question holds four pairs, so the other kinds get two turns to its one.
  const turns = kinds.some(isMatch) ? [...kinds, ...kinds.filter((k) => !isMatch(k))] : kinds;
  const stream = lineUp({ ...ctx, kinds: turns }, (kind) => (kind === 'mera' ? mera : isMatch(kind) ? match : kind.endsWith('Pick') ? pick : write)(kind));
  // A kind with two turns also gets two examples. The second becomes a question.
  const second = stream.examples.filter((e, i, all) => all.findIndex((x) => x.kind === e.kind) !== i);
  stream.examples = stream.examples.filter((e) => !second.includes(e));
  stream.items.unshift(...second);
  if (!stream.items.length) return { ...stream, blocked: short ?? { text: 'Words like घर do not change, so there is nothing to choose from. Allow other words, or use “Write the word for many”.' } };
  return { ...stream, notice: short };
}
