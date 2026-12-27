// Tally marks, middle and most common numbers, points on squared paper, and chance.
import type { Ctx, Fmt, Item, Stream } from '../../core/types.ts';
import { lineUp } from '../../core/stream.ts';
import { esc } from '../../sheet/parts.ts';
import { askedViews, topic } from './asked.ts';
import charts from './charts.json';
import { range } from './facts.ts';
import { hcf } from './factors.ts';
import { drawn, hatch, stroke, written } from './figures.ts';
import type { Point } from './geometry.ts';
import type { GraphItem } from './graphs.ts';
import boards from './graphs.json';
import { rule } from './more-numbers.ts';
import { base, rounds } from './numbers.ts';
import facts from './statements.json';

export const tallies = topic('tallies', (ctx, rng) => {
  const next = rounds(rng, range(...ctx.range('num')));
  return {
    tallyRead: () => { const n = next(); return { key: `${n}`, draw: { is: 'tally', n }, ask: `[${n}]` }; },
    tallyDraw: () => { const n = next(); return { key: `${n}`, ask: `${n}`, draw: { is: 'tally', n, hidden: true }, answer: n < 5 ? `${n} single lines` : `${Math.floor(n / 5)} ${n < 10 ? 'bundle' : 'bundles'} of 5${n % 5 ? ` and ${n % 5} more` : ''}` }; },
    tallyTable: () => {
      const things = rng.shuffle(range(1, 6)).slice(0, 4).sort((a, b) => a - b);
      const list = range(1, rng.int(16, 20)).map(() => rng.one(things));
      const counts = things.map((t) => list.filter((x) => x === t).length);
      if (counts.some((c) => !c)) return undefined;
      return { say: list.join(', '), draw: { is: 'table', cls: 'tallytable', rows: [things.map(String), counts.map((c) => `?${c}`)] }, answer: things.map((t, k) => `${t}: ${counts[k]}`).join(', ') };
    },
  };
});

export const middles = topic('middles', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const [least, most] = ctx.range('many');
  const some = () => range(1, rng.int(least, most)).map(() => rng.int(lo, hi));
  const inOrder = (nums: number[]) => [...nums].sort((a, b) => a - b);
  const how = (nums: number[]) => `(${inOrder(nums).join(', ')})`;
  return {
    midOf: () => {
      const nums = some();
      const [row, half] = [inOrder(nums), nums.length / 2];
      const mid = Number.isInteger(half) ? (row[half - 1] + row[half]) / 2 : row[Math.floor(half)];
      return new Set(nums).size < Math.min(3, hi - lo + 1) ? undefined : { key: `m${row}`, ask: `${nums.join(', ')} = [w:${mid}]`, answer: `[${mid}]`, how: how(nums) };
    },
    modeOf: () => {
      // One number comes more often than any other.
      const nums = some().slice(0, -2);
      const often = nums.map((n) => nums.filter((x) => x === n).length);
      const mode = nums[often.indexOf(Math.max(...often))];
      nums.push(mode, mode);
      const count = (n: number) => nums.filter((x) => x === n).length;
      const mixed = rng.shuffle(nums);
      return new Set(nums).size < Math.min(3, least - 2) || nums.some((n) => n !== mode && count(n) >= count(mode)) ? undefined : { key: `o${inOrder(nums)}`, ask: `${mixed.join(', ')} = [w:${mode}]`, answer: `[${mode}]`, how: `(${count(mode)} times)` };
    },
    spreadOf: () => { const nums = some(); const [a, b] = [Math.min(...nums), Math.max(...nums)]; return a === b ? undefined : { key: `s${inOrder(nums)}`, ask: `${nums.join(', ')} = [w:${b - a}]`, answer: `[${b - a}]`, how: `(${b} - ${a})` }; },
  };
});

const NAMES = 'ABCD';
export const points = topic('points', (ctx, rng) => {
  const all = ctx.one('part') === 'all';
  const some = () => (all ? rng.int(-5, 5) : rng.int(0, 8));
  const four = () => {
    const at = range(0, 3).map((): Point => [some(), some()]);
    // Far enough apart for a letter beside each, and one in each corner of the paper when all four are used.
    if (at.some((p, k) => at.slice(k + 1).some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 2.2))) return undefined;
    if (all && new Set(at.filter(([x, y]) => x && y).map(([x, y]) => `${x > 0}${y > 0}`)).size < 3) return undefined;
    return at.map((p, k) => ({ name: NAMES[k], at: p }));
  };
  return {
    pointRead: () => { const p = four(); return p && { draw: { is: 'plane', all, points: p }, ask: p.map(({ name, at }) => `${name} ([${at[0]}], [${at[1]}])`).join('\n'), answer: p.map(({ name, at }) => `${name} (${at.join(', ')})`).join(', ') }; },
    pointPlot: () => { const p = four(); return p && { draw: { is: 'plane', all, points: p, hidden: true }, say: p.map(({ name, at }, k) => `${name}(${at.join(', ')})${k % 2 ? '\n' : '    '}`).join('').trim(), answer: p.map(({ name, at }) => `${name} (${at.join(', ')})`).join(', ') }; },
    lineTable: () => {
      const [m, c] = [all ? rng.one([-2, -1, 1, 2]) : rng.int(1, 3), all ? rng.int(-3, 3) : rng.int(0, 3)];
      const xs = (all ? range(-5, 5) : range(0, 8)).filter((x) => { const y = m * x + c; return all ? Math.abs(y) <= 5 : y >= 0 && y <= 8; }).slice(0, 4);
      if (xs.length < 3) return undefined;
      const at = xs.map((x): Point => [x, m * x + c]);
      return { draw: { is: 'plane', all, points: at.map((p) => ({ name: '', at: p })), hidden: true, joined: true }, say: `y = ${rule(m, c, 'x')}`, ask: at.map(([x, y]) => `x = ${x},  y = [${y}]`).join('\n'), answer: at.map((p) => `(${p.join(', ')})`).join(', '), how: `y = ${rule(m, c, 'x')}` };
    },
  };
});

const COLOURS = ['लाल', 'नीली', 'हरी', 'पीली'];
export const chance = topic('chance', (ctx, rng) => {
  const about = rounds(rng, ctx.many('about'));
  const events = rng.shuffle(facts.events);
  const simplest = (a: number, b: number) => { const by = hcf([a, b]); return by > 1 ? `or ${a / by}/${b / by}` : undefined; };
  /** The chance of getting one of "good" when each of "all" is as likely. */
  const share = (text: string, good: number, all: number) => (good && good < all ? { key: text, say: text, ask: `{[${good}]|[${all}]}`, answer: `[${good}/${all}]`, how: simplest(good, all) } : undefined);
  const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
  const ASKS: [string, (n: number, k: number) => boolean][] = [['सम संख्या', (n) => n % 2 === 0], ['विषम संख्या', (n) => n % 2 === 1], ['K से बड़ी संख्या', (n, k) => n > k], ['K से छोटी संख्या', (n, k) => n < k], ['अभाज्य संख्या', (n) => primes.includes(n)], ['3 से बँटने वाली संख्या', (n) => n % 3 === 0]];
  const numbers = (most: number, start: string) => {
    const [name, fits] = rng.one(ASKS);
    const k = rng.int(2, most - 1);
    return share(`${start} ${name.replace('K', String(k))} आने की प्रायिकता क्या है?`, range(1, most).filter((n) => fits(n, k)).length, most);
  };
  return {
    chanceOf: () => {
      const what = about();
      if (what === 'dice') return numbers(6, 'एक पासा फेंका गया।');
      if (what === 'cards') { const most = 5 * rng.int(2, 6); return numbers(most, `1 से ${most} तक की पर्चियों में से एक निकाली गई।`); }
      if (what === 'coins') { const [text, good, all] = rng.one<[string, number, number]>([['एक सिक्का उछाला गया। चित आने', 1, 2], ['दो सिक्के उछाले गए। दोनों पर चित आने', 1, 4], ['दो सिक्के उछाले गए। ठीक एक पर चित आने', 2, 4], ['दो सिक्के उछाले गए। कम से कम एक पर चित आने', 3, 4], ['एक सिक्का उछाला गया। पट आने', 1, 2], ['दो सिक्के उछाले गए। दोनों पर पट आने', 1, 4]]); return share(`${text} की प्रायिकता क्या है?`, good, all); }
      const names = rng.shuffle(COLOURS).slice(0, rng.int(2, 3));
      const counts = names.map(() => rng.int(1, 9));
      const list = names.map((c, k) => `${counts[k]} ${c}`);
      return share(`थैले में ${list.slice(0, -1).join(', ')} और ${list[list.length - 1]} गेंदें हैं। बिना देखे एक गेंद निकाली गई। उसके ${names[0]} होने की प्रायिकता क्या है?`, counts[0], counts.reduce((a, b) => a + b));
    },
    chanceWord: () => { const e = events.pop(); return e && { key: e.text, say: e.text, choices: ['पक्का', 'शायद', 'असंभव'], right: [e.is], how: { पक्का: 'certain', शायद: 'may happen', असंभव: 'impossible' }[e.is], reviewed: e.reviewed }; },
  };
});

type Board = { title: string; reviewed: boolean };
interface Ask { id: string; text: string; answer: number | string; reviewed: boolean }
const put = (text: string, words: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, id) => String(words[id]));
const FLOOR = 68, TOP = 4, LEFT = 16;
/** The lines across, the numbers up the side and the two axes. */
const frame = (steps: number, scale: number, f: Fmt) => {
  const y = (n: number) => FLOOR - (n * (FLOOR - TOP)) / (steps * scale);
  return { y, html: stroke(range(1, steps).map((k) => `M${LEFT} ${y(k * scale)}H170`).join(''), 'gridlines') + stroke(`M${LEFT} ${TOP - 2}V${FLOOR}H171`, 'axes') + range(0, steps).map((k) => written([LEFT - 2, y(k * scale) - 0.2], String(k * scale), f, 'end')).join('') };
};

/** Pie charts, two bars side by side, lines that rise and fall, and bars for groups. All questions are about one picture. */
export function chart(ctx: Ctx): Stream {
  const rng = ctx.rng('chart');
  const look = ctx.one('look') as 'pie' | 'pair' | 'line' | 'groups';
  const asks: Ask[] = [];
  const say = (find: string, words: Record<string, string | number>, answer: number | string) => { const a = charts.asks.find((x) => x.look === look && x.find === find)!; asks.push({ id: `${find}:${Object.values(words)}`, text: put(a.text, words), answer, reviewed: a.reviewed }); };
  let board: Board;
  let under = '';
  let html: (f: Fmt) => string;

  if (look === 'pie' || look === 'pair') {
    const b = rng.one(boards.boards);
    board = b;
    const things = rng.shuffle(b.things).slice(0, 4);
    if (look === 'pie') {
      const all = rng.one([20, 40, 60, 80, 100, 200, 400]);
      // Different parts of a hundred, each big enough to write in, and each a whole number of children.
      const parts = rng.one([[40, 30, 20, 10], [45, 25, 20, 10], [35, 30, 20, 15], [50, 25, 15, 10], [40, 25, 20, 15]]);
      const slices = rng.shuffle(parts).map((pct, k) => ({ ...things[k], pct, n: (pct * all) / 100 }));
      const ranked = [...slices].sort((x, y) => x.pct - y.pct);
      const [some, others] = [rng.shuffle(slices), rng.shuffle(slices)];
      under = `कुल बच्चे: ${all}`;
      some.forEach((s) => say('count', { x: s.hi }, s.n));
      say('most', {}, ranked[3].hi);
      say('least', {}, ranked[0].hi);
      others.forEach((s) => say('angle', { x: s.hi }, `${s.pct * 3.6}°`));
      ranked.slice(1).forEach((s, k) => say('gap', { x: s.hi, than: ranked[k].than }, s.n - ranked[k].n));
      html = (f) => {
        const [c, r]: [Point, number] = [[86, 40], 32];
        const on = (pct: number, by = r): Point => { const a = (pct / 50) * Math.PI; return [c[0] + by * Math.sin(a), c[1] - by * Math.cos(a)]; };
        let from = 0;
        return drawn(172, 80, `<circle cx="${c[0]}" cy="${c[1]}" r="${r}"/>${slices.map((s) => {
          const [a, mid] = [from, from + s.pct / 2];
          from += s.pct;
          const [e, t, o] = [on(a), on(mid, r * 0.64), on(mid, r + 3.4)];
          return stroke(`M${c.join(' ')}L${e.map((n) => n.toFixed(2)).join(' ')}`) + written(t, `${s.pct}%`, f) + written(o, s.hi, f, o[0] < c[0] ? 'end' : 'start');
        }).join('')}`, 'chart');
      };
    } else {
      const scale = Number(ctx.one('scale'));
      const counts = rng.shuffle(range(1, 8)).slice(0, 4);
      const girls = rng.shuffle(range(1, 8)).slice(0, 4).map((n, k) => (n === counts[k] ? (n % 8) + 1 : n));
      const bars = things.map((t, k) => ({ ...t, boys: counts[k] * scale, girls: girls[k] * scale }));
      rng.shuffle(bars).forEach((x) => { say('boys', { x: x.hi }, x.boys); say('both', { x: x.hi }, x.boys + x.girls); });
      rng.shuffle(bars).forEach((x) => { say('girls', { x: x.hi }, x.girls); say('who', { x: x.hi }, x.boys > x.girls ? 'लड़कों को' : 'लड़कियों को'); });
      const best = [...bars].sort((x, y) => y.boys - x.boys);
      say('boysMost', {}, best[0].hi);
      say('allBoys', {}, bars.reduce((n, x) => n + x.boys, 0));
      say('allGirls', {}, bars.reduce((n, x) => n + x.girls, 0));
      html = (f) => { const { y, html: lines } = frame(8, scale, f); return drawn(172, 78, `${lines}${bars.map((x, k) => { const l = LEFT + 8 + k * 38; return `<rect x="${l}" y="${y(x.boys)}" width="12" height="${FLOOR - y(x.boys)}"/>${hatch(l + 12, y(x.girls), 12, FLOOR - y(x.girls))}${written([l + 12, FLOOR + 5], x.hi, f)}`; }).join('')}`, 'chart') + `<p class="keyto"><span></span>लड़के ${drawn(8, 5, hatch(0.3, 0.3, 7.4, 4.4))}लड़कियाँ</p>`; };
    }
  } else if (look === 'line') {
    const b = rng.one(charts.lines);
    board = b;
    const scale = b.scale;
    const row = [rng.int(2, 5)];
    // All different, so that there is one highest and one lowest.
    while (row.length < b.at.length) { const next = rng.shuffle([-3, -2, -1, 1, 2, 3, 4]).map((d) => row[row.length - 1] + d).find((n) => n >= 1 && n <= 8 && !row.includes(n)); if (next === undefined) row.pop(); else row.push(next); }
    const vals = row.map((n) => n * scale);
    const ranked = [...vals].sort((x, y) => x - y);
    rng.shuffle(b.at.map((x, k) => ({ x, n: vals[k] }))).forEach(({ x, n }) => say('value', { x, what: b.what }, `${n} ${b.unit}`));
    say('highest', { what: b.what }, b.at[vals.indexOf(ranked[ranked.length - 1])]);
    say('lowest', { what: b.what }, b.at[vals.indexOf(ranked[0])]);
    rng.shuffle(range(0, b.at.length - 2)).forEach((k) => say(vals[k + 1] > vals[k] ? 'up' : 'down', { a: b.at[k], b: b.at[k + 1], what: b.what }, `${Math.abs(vals[k + 1] - vals[k])} ${b.unit}`));
    under = `${b.what} (${b.unit})`;
    html = (f) => { const { y, html: lines } = frame(8, scale, f); const at = vals.map((n, k): Point => [LEFT + 14 + k * 31, y(n)]); return drawn(172, 78, `${lines}${stroke(`M${at.map((p) => p.join(' ')).join('L')}`)}${at.map(([x, yy]) => `<circle class="inked" cx="${x}" cy="${yy}" r="1.3"/>`).join('')}${at.map(([x], k) => written([x, FLOOR + 5], b.at[k], f)).join('')}`, 'chart'); };
  } else {
    const b = rng.one(charts.groups);
    board = b;
    const scale = Number(ctx.one('scale'));
    const counts = rng.shuffle(range(1, 8)).slice(0, 5).map((n) => n * scale);
    const edge = (k: number) => b.from + k * b.by;
    const sum = (list: number[]) => list.reduce((x, y) => x + y, 0);
    const range5 = range(0, 4);
    rng.shuffle(range5).forEach((k) => say('group', { a: edge(k), b: edge(k + 1), what: b.what }, counts[k]));
    say('all', {}, sum(counts));
    say('biggest', { what: b.what }, `${edge(counts.indexOf(Math.max(...counts)))}-${edge(counts.indexOf(Math.max(...counts)) + 1)}`);
    range(1, 4).forEach((k) => { say('over', { a: edge(k), what: b.what }, sum(counts.slice(k))); say('under', { a: edge(k), what: b.what }, sum(counts.slice(0, k))); });
    under = b.what;
    html = (f) => { const { y, html: lines } = frame(8, scale, f); return drawn(172, 78, `${lines}${counts.map((n, k) => hatch(LEFT + 12 + k * 26, y(n), 26, FLOOR - y(n))).join('')}${range(0, 5).map((k) => written([LEFT + 12 + k * 26, FLOOR + 5], String(edge(k)), f)).join('')}`, 'chart'); };
  }

  // The sorts of question take turns, starting anywhere.
  const sorts = rng.shuffle([...new Set(asks.map((a) => a.id.split(':')[0]))]);
  const line: Ask[] = [];
  for (let round = 0; line.length < asks.length; round++) for (const s of sorts) { const a = asks.filter((x) => x.id.startsWith(`${s}:`))[round]; if (a) line.push(a); }
  const make = (kind: string): (GraphItem & Item) | undefined => { const a = line.shift(); return a && { ...base(kind, a.id), text: a.text, answer: typeof a.answer === 'string' ? a.answer.replace(/(\d)-(\d)/, '$1–$2') : a.answer, reviewed: a.reviewed && board.reviewed }; };
  const { items, examples } = lineUp(ctx, make);
  return { items, examples, intro: { everyPage: true, height: 108, html: (f) => `<section class="graphbox chartbox"><h2>${esc(board.title)}</h2>${html(f)}${under ? `<p class="under-chart">${f.n(esc(under))}</p>` : ''}</section>` } };
}

export const dataViews = askedViews({
  stacked: ['tallyTable', 'midOf', 'modeOf', 'spreadOf', 'pointPlot', 'chanceOf'],
  row: ['chanceWord'],
  beside: ['tallyRead', 'tallyDraw', 'pointRead', 'lineTable'],
});
