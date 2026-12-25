// How fractions look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, pic } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { hcf } from './factors.ts';
import { sumOf, type Fraction, type FractionItem, type FractionSum, type TwoFractions } from './fractions.ts';
import { op, SIGN, view } from './views.ts';

const W = 96, H = 36, R = 30;
/** Slanting pencil lines across a shape whose edges never turn inwards. They copy and print better than grey. "other" slants them the other way. */
function pencil(inside: (x: number, y: number) => boolean, other = false): string {
  let d = '';
  for (let c = 2; c < W + 2 * R; c += 4) {
    const on = range(0, 4 * R).map((k) => [other ? W - c + k / 2 : c - k / 2, k / 2]).filter(([x, y]) => inside(x, y));
    if (on.length > 1) d += `M${on[0].join(' ')}L${on[on.length - 1].join(' ')}`;
  }
  return `<path class="pencil" d="${d}"/>`;
}
/** A shaded rectangle of any size. */
export function hatch(x: number, y: number, w: number, h: number, gap = 2.2): string {
  let d = '';
  for (let c = x + y + gap; c < x + w + y + h - 0.1; c += gap) {
    const [right, left] = [Math.min(c - y, x + w), Math.max(c - y - h, x)];
    d += `M${right.toFixed(1)} ${(c - right).toFixed(1)}L${left.toFixed(1)} ${(c - left).toFixed(1)}`;
  }
  return `<path class="hatchlines" d="${d}"/><rect class="hatched" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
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
export const stacked = (top: string, bottom: string) => `<span class="fraction"><span>${top}</span><span>${bottom}</span></span>`;
export const written = ({ top, parts }: Fraction, f: Fmt) => `${f.n(top)}/${f.n(parts)}`;
/** 2/4, or 1/2. 14/10, or 7/5, or 1 2/5: a child who writes any of them is right. */
export const eitherWay = (i: Fraction, f: Fmt) => {
  const by = hcf([i.top, i.parts]);
  const [top, parts] = [i.top / by, i.parts / by];
  const whole = Math.floor(top / parts);
  const ways = parts === 1 ? [f.n(top)] : [...(by > 1 ? [written({ top, parts }, f)] : []), ...(whole ? [`${f.n(whole)} ${written({ top: top % parts, parts }, f)}`] : [])];
  return written(i, f) + (ways.length ? ` <small>or ${ways.join(' or ')}</small>` : '');
};
const partOf = (i: FractionItem) => (i.total / i.parts) * i.top;

/** A bar with some parts shaded, then more shaded the other way, or some of the shaded ones crossed out. */
export function bar(parts: number, top: number, more = 0, crossed = 0): string {
  const w = W / parts;
  const cell = (k: number, other = false) => pencil((x, y) => x >= k * w + 1 && x <= (k + 1) * w + 1 && y >= 1 && y <= H + 1, other);
  const cells = range(0, parts - 1).map((k) => `<rect x="${(k * w + 1).toFixed(2)}" y="1" width="${w.toFixed(2)}" height="${H}"/>`).join('');
  const crosses = range(top + more - crossed, top + more - 1).map((k) => `<path class="crossed" d="M${(k * w + 1).toFixed(2)} 1L${((k + 1) * w + 1).toFixed(2)} ${H + 1}M${((k + 1) * w + 1).toFixed(2)} 1L${(k * w + 1).toFixed(2)} ${H + 1}"/>`).join('');
  return `<svg class="whole" viewBox="0 0 ${W + 2} ${H + 2}">${range(0, top - 1).map((k) => cell(k)).join('')}${range(top, top + more - 1).map((k) => cell(k, true)).join('')}${cells}${crosses}</svg>`;
}
export const plain = (x: Fraction, f: Fmt) => stacked(f.n(x.top), f.n(x.parts));

const equal = (bars: boolean) => view<TwoFractions>(({ a, b, gap }, f, s) => {
  const put = (part: 'top' | 'parts') => (part === gap ? box(s ? f.n(b[part]) : '') : f.n(b[part]));
  return `<div class="sum pairof">${bars ? bar(a.parts, a.top) : ''}${plain(a, f)}${op('=')}${stacked(put('top'), put('parts'))}${bars ? bar(b.parts, s ? b.top : 0) : ''}</div>`;
}, ({ a, b, gap }, f) => `<b>${f.n(b[gap!])}</b> <small>${written(a, f)} = ${written(b, f)}</small>`);

const signFor = ({ a, b }: TwoFractions) => { const by = a.top * b.parts - b.top * a.parts; return by ? (by < 0 ? '&lt;' : '&gt;') : '='; };
const bigger = (bars: boolean) => view<TwoFractions>((i, f, s) =>
  `<div class="sum pairof">${bars ? bar(i.a.parts, i.a.top) : ''}${plain(i.a, f)}<span class="mark">${s ? signFor(i) : ''}</span>${plain(i.b, f)}${bars ? bar(i.b.parts, i.b.top) : ''}</div>`,
(i, f) => `${written(i.a, f)} ${signFor(i)} ${written(i.b, f)}`);

const answerBoxes = (r: Fraction, f: Fmt, s: boolean) => stacked(box(s ? f.n(r.top) : ''), box(s ? f.n(r.parts) : ''));
const line = (terms: Fraction[], signs: string[], put: (t: Fraction) => string) => terms.map((t, i) => (i ? op(SIGN[signs[i - 1]]) : '') + put(t)).join('');
const inWords = (terms: Fraction[], signs: string[], f: Fmt) => terms.map((t, i) => (i ? ` ${SIGN[signs[i - 1]]} ` : '') + written(t, f)).join('');
const sumRow = ({ terms }: FractionSum, html: string) => `<div class="sum pairof${terms.length > 2 ? ' trio' : ''}">${html}</div>`;
/** The bar shows the first fraction. The child shades more of it, or crosses some out. */
const joined = (bars: boolean) => view<FractionSum>((i, f, s) => {
  const { terms: [first, ...rest], signs } = i;
  const total = (sign: string) => (s ? rest.reduce((n, t, k) => n + (signs[k] === sign ? t.top : 0), 0) : 0);
  return sumRow(i, `${bars ? bar(first.parts, first.top, total('+'), total('-')) : ''}${line(i.terms, signs, (t) => plain(t, f))}${op('=')}${answerBoxes(sumOf(i), f, s)}`);
}, (i, f) => `${inWords(i.terms, i.signs, f)} = ${eitherWay(sumOf(i), f)}`);

/** Each fraction again, over the bottom number they share. */
const over = (i: FractionSum) => { const { parts } = sumOf(i); return i.terms.map((t) => ({ top: t.top * (parts / t.parts), parts })); };
const unlike = (guided: boolean) => view<FractionSum>((i, f, s) => sumRow(i, `${line(i.terms, i.signs, (t) => plain(t, f))}${op('=')}${
  guided ? `${line(over(i), i.signs, (t) => answerBoxes(t, f, s))}${op('=')}` : ''}${answerBoxes(sumOf(i), f, s)}`),
(i, f) => `${inWords(i.terms, i.signs, f)} = ${inWords(over(i), i.signs, f)} = ${eitherWay(sumOf(i), f)}`);

export const fractionViews: Record<string, KindView> = {
  fracName: view<FractionItem>((i, f, s) => `<div class="portion">${shapeOf(i, true)}${stacked(box(s ? f.n(i.top) : ''), box(s ? f.n(i.parts) : ''))}</div>`, eitherWay),
  fracShade: view<FractionItem>((i, f, s) => `<div class="portion">${shapeOf(i, s)}${stacked(f.n(i.top), f.n(i.parts))}</div>`, (i, f) => `${written(i, f)} <small>any ${f.n(i.top)} of the ${f.n(i.parts)} parts</small>`),
  fracOf: view<FractionItem>((i, f, s) => `<div class="portion"><span class="things">${range(1, i.total).map((k) => `<span class="${s && k <= partOf(i) ? 'taken-out' : ''}">${pic(i.pic)}</span>`).join('')}</span>
    <span class="sum"><b>${f.n(i.total)}</b><small>का</small>${stacked(f.n(i.top), f.n(i.parts))}${op('=')}${box(s ? f.n(partOf(i)) : '')}</span></div>`, (i, f) => `<b>${f.n(partOf(i))}</b> <small>${written(i, f)} of ${f.n(i.total)}</small>`),

  equalBars: equal(true),
  equalNums: equal(false),
  biggerBars: bigger(true),
  biggerNums: bigger(false),
  addBars: joined(true),
  addNums: joined(false),
  unlikeSteps: unlike(true),
  unlikeNums: unlike(false),
};
