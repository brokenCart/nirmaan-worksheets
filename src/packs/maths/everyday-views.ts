// How big numbers, money, clocks and fractions look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, comma, pic } from '../../sheet/parts.ts';
import type { ClockItem } from './clock.ts';
import { range } from './facts.ts';
import type { FractionItem } from './fractions.ts';
import type { MoneyItem } from './money.ts';
import type { PlaceItem } from './numbers.ts';
import { op, view } from './views.ts';

// Numbers to 99,999. They are printed with commas, as in the children's books.
const big = (n: number, f: Fmt) => f.n(comma(n));
const PLACES = ['दस हजार', 'हजार', 'सैकड़ा', 'दहाई', 'इकाई'];
const digitsOf = (n: number) => [...String(n)].map(Number);
const worths = (n: number) => digitsOf(n).map((d, at, all) => d * 10 ** (all.length - 1 - at));
const placeChart = (n: number, f: Fmt, filled: boolean) => {
  const digits = digitsOf(n);
  return `<table class="placechart"><tr>${PLACES.slice(-digits.length).map((p) => `<th>${p}</th>`).join('')}</tr><tr>${digits.map((d) => `<td>${filled ? f.n(d) : ''}</td>`).join('')}</tr></table>`;
};
const roomFor = (n: number) => (n > 9999 ? 'giant' : n > 999 ? 'huge' : n > 99 ? 'wide' : '');
const inPlaces = (i: PlaceItem, f: Fmt) => `${big(i.n, f)} = ${digitsOf(i.n).map((d) => f.n(d)).join(', ')}`;

// Money
const cash = (values: number[], f: Fmt, chosen: boolean[] = []) =>
  `<span class="cash">${values.map((v, at) => `<span class="${v < 10 ? 'coin' : 'banknote'}${chosen[at] ? ' taken-out' : ''}">₹${f.n(v)}</span>`).join('')}</span>`;
const plus = (values: number[], f: Fmt) => values.map((v) => f.n(v)).join(' + ');
const rupees = (n: number, f: Fmt) => `₹${f.n(n)}`;

// Clocks
const hourOf = (t: number) => Math.floor(t / 60);
const minutesOf = (t: number, f: Fmt) => f.n(String(t % 60).padStart(2, '0'));
const timeOf = (t: number, f: Fmt) => `${f.n(hourOf(t))}:${minutesOf(t, f)}`;
const around = (turn: number, r: number) => { const a = turn * 2 * Math.PI; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)].map((x) => x.toFixed(2)); };
const hand = (turn: number, r: number, cls: string) => `<path class="${cls}" d="M50 50L${around(turn, r).join(' ')}"/>`;
const face = (t: number, f: Fmt, hands: boolean) => `<svg class="clock" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48.5"/>${
  range(0, 59).map((k) => `<path class="${k % 5 ? 'minute' : 'five'}" d="M${around(k / 60, k % 5 ? 46 : 43.5).join(' ')}L${around(k / 60, 48.5).join(' ')}"/>`).join('')}${
  range(1, 12).map((h) => { const [x, y] = around(h / 12, 36.5); return `<text x="${x}" y="${(Number(y) + 4).toFixed(2)}">${f.n(h)}</text>`; }).join('')}${
  // The hour hand moves on as the minutes pass, as it does on a real clock.
  hands ? hand(t / 720, 19, 'hourhand') + hand((t % 60) / 60, 31, 'minutehand') : ''}<circle class="pin" cx="50" cy="50" r="2.4"/></svg>`;
const lasted = ({ at, end }: ClockItem) => [Math.floor((end - at) / 60), (end - at) % 60];

// Fractions
const W = 96, H = 36, R = 30;
/** Slanting pencil lines across a shape whose edges never turn inwards. They copy and print better than grey. */
function pencil(inside: (x: number, y: number) => boolean): string {
  let d = '';
  for (let c = 2; c < W + 2 * R; c += 4) {
    const on = range(0, 4 * R).map((k) => [c - k / 2, k / 2]).filter(([x, y]) => inside(x, y));
    if (on.length > 1) d += `M${on[0].join(' ')}L${on[on.length - 1].join(' ')}`;
  }
  return `<path class="pencil" d="${d}"/>`;
}
function shapeOf({ shape, parts, top }: FractionItem, shaded: boolean): string {
  if (shape === 'pie') {
    const edge = (k: number) => { const a = (k / parts) * 2 * Math.PI; return `${(R + (R - 1) * Math.sin(a)).toFixed(2)} ${(R - (R - 1) * Math.cos(a)).toFixed(2)}`; };
    const turn = (x: number, y: number) => ((Math.atan2(x - R, R - y) / (2 * Math.PI) + 1) % 1) * parts;
    const fill = shaded ? range(0, top - 1).map((k) => pencil((x, y) => Math.hypot(x - R, y - R) < R - 1 && Math.floor(turn(x, y)) === k)).join('') : '';
    return `<svg class="whole pie" viewBox="0 0 ${2 * R} ${2 * R}">${fill}<circle cx="${R}" cy="${R}" r="${R - 1}"/><path d="${range(0, parts - 1).map((k) => `M${R} ${R}L${edge(k)}`).join('')}"/></svg>`;
  }
  const down = shape === 'rows' ? 2 : 1;
  const [w, h] = [W / (parts / down), H / down];
  const cells = range(0, parts - 1).map((k) => [Math.floor(k / down) * w + 1, (k % down) * h + 1]);
  const fill = shaded ? cells.slice(0, top).map(([l, t]) => pencil((x, y) => x >= l && x <= l + w && y >= t && y <= t + h)).join('') : '';
  return `<svg class="whole" viewBox="0 0 ${W + 2} ${H + 2}">${fill}${cells.map(([x, y]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')}</svg>`;
}
const stacked = (top: string, bottom: string) => `<span class="fraction"><span>${top}</span><span>${bottom}</span></span>`;
const written = ({ top, parts }: FractionItem, f: Fmt) => `${f.n(top)}/${f.n(parts)}`;
const shared = (a: number, b: number): number => (b ? shared(b, a % b) : a);
/** 2/4, or 1/2: a child who sees the simpler one is right too. */
const eitherWay = (i: FractionItem, f: Fmt) => {
  const by = shared(i.top, i.parts);
  return written(i, f) + (by > 1 ? ` <small>or ${f.n(i.top / by)}/${f.n(i.parts / by)}</small>` : '');
};
const partOf = (i: FractionItem) => (i.total / i.parts) * i.top;

export const everydayViews: Record<string, KindView> = {
  split5: view<PlaceItem>((i, f, s) => `<div class="places"><b>${big(i.n, f)}</b>${op('=')}${placeChart(i.n, f, s)}</div>`, inPlaces),
  build5: view<PlaceItem>((i, f, s) => `<div class="places">${placeChart(i.n, f, true)}${op('=')}${box(s ? big(i.n, f) : '', 'giant')}</div>`, inPlaces),
  expand5: view<PlaceItem>((i, f, s) => `<div class="sum worths"><b>${big(i.n, f)}</b>${op('=')}${worths(i.n).map((w, at, all) => box(s ? big(w, f) : '', roomFor(10 ** (all.length - 1 - at)))).join(op('+'))}</div>`,
    (i, f) => `${big(i.n, f)} = ${worths(i.n).map((w) => big(w, f)).join(' + ')}`),
  worth5: view<PlaceItem>((i, f, s) => {
    let at = -1;
    // Commas are printed too, so digits are counted without them.
    const n = [...comma(i.n)].map((c) => (c === ',' ? c : ++at === i.at ? `<u>${f.n(c)}</u>` : f.n(c))).join('');
    return `<div class="sum apart"><b>${n}</b>${box(s ? big(worths(i.n)[i.at], f) : '', 'giant')}</div>`;
  }, (i, f) => `<b>${big(worths(i.n)[i.at], f)}</b> <small>${f.n(digitsOf(i.n)[i.at])} in ${big(i.n, f)}</small>`),
  commas: view<PlaceItem>((i, f, s) => `<div class="sum apart"><b>${f.n(i.n)}</b>${box(s ? big(i.n, f) : '', 'giant')}</div>`, (i, f) => big(i.n, f)),

  moneyCount: view<MoneyItem>((i, f, s) => `<div class="money">${cash(i.cash, f)}<span class="paid">₹${box(s ? f.n(i.amount) : '', 'wide')}</span></div>`, (i, f) => rupees(i.amount, f)),
  moneyPick: view<MoneyItem>((i, f, s) => `<div class="money"><b class="target">${rupees(i.amount, f)}</b>${cash(i.cash, f, s ? i.chosen : [])}</div>`,
    (i, f) => `${rupees(i.amount, f)} = ${plus(i.cash.filter((_, at) => i.chosen[at]).sort((a, b) => b - a), f)}`),
  moneyMake: view<MoneyItem>((i, f, s) => `<div class="money"><b class="target">${rupees(i.amount, f)}</b>${i.ways.map((w) => `<span class="purse">${s ? cash(w, f) : ''}</span>`).join('')}</div>`,
    (i, f) => `${rupees(i.amount, f)}, such as ${i.ways.map((w) => plus(w, f)).join(' or ')}`),

  clockRead: view<ClockItem>((i, f, s) => `<div class="time">${face(i.at, f, true)}<span class="digital">${box(s ? f.n(hourOf(i.at)) : '')}<b>:</b>${box(s ? minutesOf(i.at, f) : '')}</span></div>`, (i, f) => timeOf(i.at, f)),
  clockDraw: view<ClockItem>((i, f, s) => `<div class="time">${face(i.at, f, s)}<b class="given">${timeOf(i.at, f)}</b></div>`,
    (i, f) => `${timeOf(i.at, f)} <small>long hand at ${f.n((i.at % 60) / 5 || 12)}</small>`),
  howLong: view<ClockItem>((i, f, s) => {
    const [h, m] = lasted(i);
    return `<div class="sum lasted"><b>${timeOf(i.at, f)}</b><small>से</small><b>${timeOf(i.end, f)}</b><small>तक</small><span>${box(s ? f.n(h) : '')}<small>घंटे</small>${box(s ? f.n(m) : '')}<small>मिनट</small></span></div>`;
  }, (i, f) => { const [h, m] = lasted(i); return `${f.n(h)} h ${f.n(m)} min <small>${timeOf(i.at, f)} to ${timeOf(i.end, f)}</small>`; }),

  fracName: view<FractionItem>((i, f, s) => `<div class="portion">${shapeOf(i, true)}${stacked(box(s ? f.n(i.top) : ''), box(s ? f.n(i.parts) : ''))}</div>`, eitherWay),
  fracShade: view<FractionItem>((i, f, s) => `<div class="portion">${shapeOf(i, s)}${stacked(f.n(i.top), f.n(i.parts))}</div>`, (i, f) => `${written(i, f)} <small>any ${f.n(i.top)} of the ${f.n(i.parts)} parts</small>`),
  fracOf: view<FractionItem>((i, f, s) => `<div class="portion"><span class="things">${range(1, i.total).map((k) => `<span class="${s && k <= partOf(i) ? 'taken-out' : ''}">${pic(i.pic)}</span>`).join('')}</span>
    <span class="sum"><b>${f.n(i.total)}</b><small>का</small>${stacked(f.n(i.top), f.n(i.parts))}${op('=')}${box(s ? f.n(partOf(i)) : '')}</span></div>`, (i, f) => `<b>${f.n(partOf(i))}</b> <small>${written(i, f)} of ${f.n(i.total)}</small>`),
};
