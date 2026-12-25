// How fractions look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, pic } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import type { Fraction, FractionItem, TwoFractions } from './fractions.ts';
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
const written = ({ top, parts }: Fraction, f: Fmt) => `${f.n(top)}/${f.n(parts)}`;
const shared = (a: number, b: number): number => (b ? shared(b, a % b) : a);
/** 2/4, or 1/2: a child who sees the simpler one is right too. */
const eitherWay = (i: Fraction, f: Fmt) => {
  const by = shared(i.top, i.parts);
  return written(i, f) + (by > 1 ? ` <small>or ${f.n(i.top / by)}${by < i.parts ? `/${f.n(i.parts / by)}` : ''}</small>` : '');
};
const partOf = (i: FractionItem) => (i.total / i.parts) * i.top;

/** A bar with some parts shaded, then more shaded the other way, or some of the shaded ones crossed out. */
function bar(parts: number, top: number, more = 0, crossed = 0): string {
  const w = W / parts;
  const cell = (k: number, other = false) => pencil((x, y) => x >= k * w + 1 && x <= (k + 1) * w + 1 && y >= 1 && y <= H + 1, other);
  const cells = range(0, parts - 1).map((k) => `<rect x="${(k * w + 1).toFixed(2)}" y="1" width="${w.toFixed(2)}" height="${H}"/>`).join('');
  const crosses = range(top - crossed, top - 1).map((k) => `<path class="crossed" d="M${(k * w + 1).toFixed(2)} 1L${((k + 1) * w + 1).toFixed(2)} ${H + 1}M${((k + 1) * w + 1).toFixed(2)} 1L${(k * w + 1).toFixed(2)} ${H + 1}"/>`).join('');
  return `<svg class="whole" viewBox="0 0 ${W + 2} ${H + 2}">${range(0, top - 1).map((k) => cell(k)).join('')}${range(top, top + more - 1).map((k) => cell(k, true)).join('')}${cells}${crosses}</svg>`;
}
const plain = (x: Fraction, f: Fmt) => stacked(f.n(x.top), f.n(x.parts));

const equal = (bars: boolean) => view<TwoFractions>(({ a, b, gap }, f, s) => {
  const put = (part: 'top' | 'parts') => (part === gap ? box(s ? f.n(b[part]) : '') : f.n(b[part]));
  return `<div class="sum pairof">${bars ? bar(a.parts, a.top) : ''}${plain(a, f)}${op('=')}${stacked(put('top'), put('parts'))}${bars ? bar(b.parts, s ? b.top : 0) : ''}</div>`;
}, ({ a, b, gap }, f) => `<b>${f.n(b[gap!])}</b> <small>${written(a, f)} = ${written(b, f)}</small>`);

const signFor = ({ a, b }: TwoFractions) => { const by = a.top * b.parts - b.top * a.parts; return by ? (by < 0 ? '&lt;' : '&gt;') : '='; };
const bigger = (bars: boolean) => view<TwoFractions>((i, f, s) =>
  `<div class="sum pairof">${bars ? bar(i.a.parts, i.a.top) : ''}${plain(i.a, f)}<span class="mark">${s ? signFor(i) : ''}</span>${plain(i.b, f)}${bars ? bar(i.b.parts, i.b.top) : ''}</div>`,
(i, f) => `${written(i.a, f)} ${signFor(i)} ${written(i.b, f)}`);

const madeBy = ({ a, b, sign }: TwoFractions): Fraction => ({ top: sign === '+' ? a.top + b.top : a.top - b.top, parts: a.parts });
/** The bar shows the first fraction. The child shades more of it, or crosses some out. */
const joined = (bars: boolean) => view<TwoFractions>((i, f, s) => {
  const { a, b, sign } = i;
  const r = madeBy(i);
  const more = s ? b.top : 0;
  return `<div class="sum pairof">${bars ? bar(a.parts, a.top, sign === '+' ? more : 0, sign === '-' ? more : 0) : ''}${plain(a, f)}${op(SIGN[sign!])}${plain(b, f)}${op('=')}${stacked(box(s ? f.n(r.top) : ''), box(s ? f.n(r.parts) : ''))}</div>`;
}, (i, f) => `${written(i.a, f)} ${SIGN[i.sign!]} ${written(i.b, f)} = ${eitherWay(madeBy(i), f)}`);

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
};
