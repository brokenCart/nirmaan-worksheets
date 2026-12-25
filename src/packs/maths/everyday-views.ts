// How big numbers, money and clocks look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, comma } from '../../sheet/parts.ts';
import type { ClockItem } from './clock.ts';
import { range } from './facts.ts';
import type { MoneyItem } from './money.ts';
import type { PlaceItem } from './numbers.ts';
import { op, view } from './views.ts';

// Numbers to 9,99,99,999. They are printed with commas, as in the children's books.
const big = (n: number, f: Fmt) => f.n(comma(n));
const PLACES = ['करोड़', 'दस लाख', 'लाख', 'दस हजार', 'हजार', 'सैकड़ा', 'दहाई', 'इकाई'];
const digitsOf = (n: number) => [...String(n)].map(Number);
const worths = (n: number) => digitsOf(n).map((d, at, all) => d * 10 ** (all.length - 1 - at));
const placeChart = (n: number, f: Fmt, filled: boolean) => {
  const digits = digitsOf(n);
  return `<table class="placechart"><tr>${PLACES.slice(-digits.length).map((p) => `<th>${p}</th>`).join('')}</tr><tr>${digits.map((d) => `<td>${filled ? f.n(d) : ''}</td>`).join('')}</tr></table>`;
};
const roomFor = (n: number) => (n > 9999 ? 'giant' : n > 999 ? 'huge' : n > 99 ? 'wide' : '');
/** 5 लाख 20 हजार 304. */
const said = (n: number, f: Fmt) => [[10000000, 'करोड़'], [100000, 'लाख'], [1000, 'हजार'], [1, '']].reduce(({ left, out }, [size, name]) =>
  ({ left: left % Number(size), out: left >= Number(size) ? [...out, `${f.n(Math.floor(left / Number(size)))}${name && ` ${name}`}`] : out }), { left: n, out: [] as string[] }).out.join(' ');
const placesRow = (n: number, html: string) => `<div class="places${n > 99999 ? ' lakhs' : ''}">${html}</div>`;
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

export const everydayViews: Record<string, KindView> = {
  split5: view<PlaceItem>((i, f, s) => placesRow(i.n, `<b>${big(i.n, f)}</b>${op('=')}${placeChart(i.n, f, s)}`), inPlaces),
  build5: view<PlaceItem>((i, f, s) => placesRow(i.n, `${placeChart(i.n, f, true)}${op('=')}${box(s ? big(i.n, f) : '', 'giant')}`), inPlaces),
  expand5: view<PlaceItem>((i, f, s) => `<div class="sum worths"><b>${big(i.n, f)}</b>${op('=')}${worths(i.n).map((w, at, all) => box(s ? big(w, f) : '', roomFor(10 ** (all.length - 1 - at)))).join(op('+'))}</div>`,
    (i, f) => `${big(i.n, f)} = ${worths(i.n).map((w) => big(w, f)).join(' + ')}`),
  worth5: view<PlaceItem>((i, f, s) => {
    let at = -1;
    // Commas are printed too, so digits are counted without them.
    const n = [...comma(i.n)].map((c) => (c === ',' ? c : ++at === i.at ? `<u>${f.n(c)}</u>` : f.n(c))).join('');
    return `<div class="sum apart${i.n > 99999 ? ' lakhs' : ''}"><b>${n}</b>${box(s ? big(worths(i.n)[i.at], f) : '', 'giant')}</div>`;
  }, (i, f) => `<b>${big(worths(i.n)[i.at], f)}</b> <small>${f.n(digitsOf(i.n)[i.at])} in ${big(i.n, f)}</small>`),
  commas: view<PlaceItem>((i, f, s) => `<div class="sum apart${i.n > 99999 ? ' lakhs' : ''}"><b>${f.n(i.n)}</b>${box(s ? big(i.n, f) : '', 'giant')}</div>`, (i, f) => big(i.n, f)),
  sayBig: view<PlaceItem>((i, f, s) => `<div class="sum apart lakhs"><b>${said(i.n, f)}</b>${box(s ? big(i.n, f) : '', 'giant')}</div>`, (i, f) => big(i.n, f)),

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
};
