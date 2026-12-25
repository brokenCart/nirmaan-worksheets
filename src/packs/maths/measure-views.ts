// How measuring looks on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, comma, ring } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { RULER, type RulerItem, type Unit, type UnitItem, type UnitPick } from './measures.ts';
import { op, view } from './views.ts';

const HINDI: Record<Unit, string> = { mm: 'मिमी', cm: 'सेमी', m: 'मी', km: 'किमी', g: 'ग्राम', kg: 'किग्रा', ml: 'मिली', l: 'लीटर' };
const small = (u: Unit) => `<small>${HINDI[u]}</small>`;
const big = (n: number, f: Fmt) => f.n(comma(n));

// One unit of the drawing is 1 mm, so the ruler is true to size when the page is printed at full size.
const LEFT = 4, EDGE = 13;
const rulerOf = (f: Fmt, above: string) => `<svg class="ruler" viewBox="0 0 ${RULER * 10 + 2 * LEFT} 28">${above}<rect x=".3" y="${EDGE}" width="${RULER * 10 + 2 * LEFT - 0.6}" height="14.5"/><path class="notches" d="${
  range(0, RULER * 10).map((k) => `M${LEFT + k} ${EDGE}v${k % 10 ? (k % 5 ? 2.5 : 4) : 5.5}`).join('')}"/>${
  range(0, RULER).map((k) => `<text x="${LEFT + k * 10}" y="${EDGE + 11}">${f.n(k)}</text>`).join('')}</svg>`;
/** A strip lying above the ruler, with a dotted line down from each end. */
const strip = ({ from, long }: RulerItem) => `<rect class="strip" x="${LEFT + from}" y="2" width="${long}" height="6"/><path class="ends" d="M${LEFT + from} 8.5V${EDGE}M${LEFT + from + long} 8.5V${EDGE}"/>`;
const drawnLine = ({ long }: RulerItem) => `<path class="drawnline" d="M${LEFT} 9H${LEFT + long}"/>`;
const lengthOf = ({ long, mm }: RulerItem, f: Fmt) => `${f.n(Math.floor(long / 10))} cm${mm && long % 10 ? ` ${f.n(long % 10)} mm` : ''}`;
const both = (i: RulerItem, put: (n: number) => string) => `${put(Math.floor(i.long / 10))}${small('cm')}${i.mm ? `${put(i.long % 10)}${small('mm')}` : ''}`;

const PAIR = (i: UnitItem, f: Fmt) => `${big(i.whole, f)} ${i.big}${i.rest ? ` ${big(i.rest, f)} ${i.small}` : ''}`;
const inSmall = (i: UnitItem) => i.whole * i.times + i.rest;
/** As wide as these units ever need, so its size gives nothing away. */
const roomy = (i: UnitItem) => (i.times === 1000 ? 'giant' : i.times === 100 ? 'huge' : 'wide');
const units = (html: string) => `<div class="sum inunits">${html}</div>`;
const amounts = (i: UnitItem, put: (n: number, cls?: string) => string) => `${put(i.whole)}${small(i.big)}${i.rest ? `${put(i.rest, i.times > 10 ? 'wide' : '')}${small(i.small)}` : ''}`;
/** The big unit given and the small one to find, or the other way round. */
const change = (toSmall: boolean) => view<UnitItem>((i, f, s) => {
  const given = (n: number) => `<b>${big(n, f)}</b>`;
  const asked = (n: number, cls = '') => box(s ? big(n, f) : '', cls);
  return units(toSmall ? `${amounts(i, given)}${op('=')}${asked(inSmall(i), roomy(i))}${small(i.small)}` : `${given(inSmall(i))}${small(i.small)}${op('=')}${amounts(i, asked)}`);
}, (i, f) => (toSmall ? `${PAIR(i, f)} = ${big(inSmall(i), f)} ${i.small}` : `${big(inSmall(i), f)} ${i.small} = ${PAIR(i, f)}`));

const signFor = (i: UnitItem) => { const by = (inSmall(i) - i.other) * (i.flip ? -1 : 1); return by ? (by < 0 ? '&lt;' : '&gt;') : '='; };
const inOrder = (i: UnitItem, a: string, b: string, sign: string) => (i.flip ? b + sign + a : a + sign + b);

export const measureViews: Record<string, KindView> = {
  rulerRead: view<RulerItem>((i, f, s) => `<div class="withruler">${rulerOf(f, strip(i))}<span class="sum">${both(i, (n) => box(s ? f.n(n) : ''))}</span></div>`, lengthOf),
  rulerDraw: view<RulerItem>((i, f, s) => `<div class="withruler">${rulerOf(f, s ? drawnLine(i) : '')}<span class="sum">${both(i, (n) => `<b>${f.n(n)}</b>`)}</span></div>`, lengthOf),
  unitPick: view<UnitPick>((i, _, s) => `<div class="unitpick"><span>${i.text}</span><span class="unitsto">${i.choices.map((u) => ring(HINDI[u], s && u === i.unit)).join('')}</span></div>`, (i) => `${i.unit} <small>${HINDI[i.unit]}</small>`),
  unitDown: change(true),
  unitMixed: change(true),
  unitUp: change(false),
  unitSplit: change(false),
  unitBigger: view<UnitItem>((i, f, s) => units(inOrder(i, `<b>${big(i.whole, f)}</b>${small(i.big)}`, `<b>${big(i.other, f)}</b>${small(i.small)}`, `<span class="mark">${s ? signFor(i) : ''}</span>`)),
    (i, f) => inOrder(i, `${big(i.whole, f)} ${i.big}`, `${big(i.other, f)} ${i.small}`, ` ${signFor(i)} `)),
};
