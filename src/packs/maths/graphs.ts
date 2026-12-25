// Reading a bar graph or a picture graph.
import { esc } from '../../sheet/parts.ts';
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Fmt, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import { hatch } from './fraction-views.ts';
import data from './graphs.json';
import { base } from './numbers.ts';

/** "answer" is a number of children, or the name of a thing. */
export interface GraphItem extends Item { text: string; answer: number | string }
/** "than" is the name as it is written before से. */
interface Bar { hi: string; than: string; n: number }

/** The most steps up the side, or pictures in a row. */
const STEPS = 8;
const X = 16, TOP = 4, FLOOR = 68, STEP = (FLOOR - TOP) / STEPS, WIDE = 30;

const barsOf = (bars: Bar[], scale: number, f: Fmt) => {
  const y = (n: number) => FLOOR - (n / scale) * STEP;
  return `<svg class="graph" viewBox="0 0 172 78"><path class="gridlines" d="${range(1, STEPS).map((k) => `M${X} ${y(k * scale)}h${WIDE * 5 + 4}`).join('')}"/>${
    bars.map(({ n }, k) => hatch(X + 9 + k * WIDE, y(n), 16, FLOOR - y(n))).join('')}<path class="axes" d="M${X} ${TOP - 2}V${FLOOR}H171"/>${
    range(0, STEPS).map((k) => `<text class="step" x="${X - 2}" y="${y(k * scale) + 1.8}">${f.n(k * scale)}</text>`).join('')}${
    bars.map(({ hi }, k) => `<text x="${X + 17 + k * WIDE}" y="${FLOOR + 7.5}">${esc(hi)}</text>`).join('')}</svg>`;
};
const FACE = '<circle cx="12" cy="12" r="10"/><path d="M7.5 14.5Q12 19 16.5 14.5M8.5 9v.1M15.5 9v.1"/>';
const face = `<svg class="face" viewBox="0 0 24 24">${FACE}</svg>`;
const facesOf = (bars: Bar[], scale: number, f: Fmt) => `<div class="faces">${bars.map(({ hi, n }) => `<b>${esc(hi)}</b><span>${face.repeat(n / scale)}</span>`).join('')}</div><p class="faceis">${face} = ${f.n(scale)} ${scale > 1 ? 'बच्चे' : 'बच्चा'}</p>`;

export function graph(ctx: Ctx): Stream {
  const rng = ctx.rng('graph');
  const scale = Number(ctx.one('scale'));
  const board = rng.one(data.boards);
  // All different, so that there is one most, one least, and an answer to every "how many more".
  const counts = rng.shuffle(range(1, STEPS)).slice(0, 5);
  const bars: Bar[] = rng.shuffle(board.things).map(({ hi, than }, k) => ({ hi, than, n: counts[k] * scale }));
  const ranked = [...bars].sort((a, b) => a.n - b.n);
  const deck = rng.shuffle(data.asks.filter((a) => ctx.many('asks').includes(a.ask)));
  let at = 0;
  const make = (kind: string): GraphItem | undefined => {
    if (!deck.length) return undefined;
    const ask = deck[at++ % deck.length];
    let [x, y] = rng.shuffle(bars);
    if (ask.find === 'x-y' && x.n < y.n) [x, y] = [y, x];
    const answer = { x: x.n, 'x-y': x.n - y.n, 'x+y': x.n + y.n, all: bars.reduce((n, b) => n + b.n, 0), most: ranked[4].hi, least: ranked[0].hi }[ask.find]!;
    const text = ask.text.replace('{x}', x.hi).replace('{y}', y.hi).replace('{than}', y.than);
    const key = ask.find === 'x+y' ? [x.hi, y.hi].sort().join() : /\{/.test(ask.text) ? text : '';
    return { ...base(kind, `${ask.id}:${key}`), text, answer, reviewed: ask.reviewed && board.reviewed };
  };
  const intro = {
    everyPage: true,
    height: 100,
    html: (f: Fmt) => `<section class="graphbox"><h2>${esc(board.title)}</h2>${ctx.one('look') === 'bars' ? barsOf(bars, scale, f) : facesOf(bars, scale, f)}</section>`,
  };
  return { ...lineUp(ctx, make), intro };
}
