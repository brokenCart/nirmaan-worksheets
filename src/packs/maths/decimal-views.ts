// How decimals and percentages look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { hundredths, type Decimal, type DecimalPair, type PartItem, type PercentItem } from './decimals.ts';
import { bar, eitherWay, hatch, plain, stacked, written } from './fraction-views.ts';
import { op, SIGN, size, view } from './views.ts';

const show = ({ n, places }: Decimal, f: Fmt) => f.n((n / 10 ** places).toFixed(places));
/** 2.50, or 2.5: both are right. */
const eitherLength = (d: Decimal, f: Fmt) => show(d, f) + (d.n % 10 ? '' : ` <small>or ${f.n(String(d.n / 10 ** d.places))}</small>`);
const asDecimal = ({ top, parts }: PartItem): Decimal => ({ n: top, places: parts === 10 ? 1 : 2 });

/** A square of 100, shaded a column at a time. */
const hundred = (top: number) => {
  const [full, over] = [Math.floor(top / 10), top % 10];
  return `<svg class="hundred" viewBox="0 0 102 102">${full ? hatch(1, 1, full * 10, 100, 4) : ''}${over ? hatch(1 + full * 10, 1, 10, over * 10, 4) : ''}<path d="${range(0, 10).map((k) => `M${1 + k * 10} 1v100M1 ${1 + k * 10}h100`).join('')}"/></svg>`;
};
const portion = (drawing: string, answer: string) => `<div class="portion">${drawing}<span class="sum">${answer}</span></div>`;

const result = ({ a, b, sign }: DecimalPair): Decimal => {
  const places = Math.max(a.places, b.places);
  const n = hundredths(a) + (sign === '+' ? 1 : -1) * hundredths(b);
  return { n: places === 1 ? n / 10 : n, places };
};
const signFor = ({ a, b }: DecimalPair) => { const by = hundredths(a) - hundredths(b); return by ? (by < 0 ? '&lt;' : '&gt;') : '='; };
const sumWords = (i: DecimalPair, f: Fmt) => `${show(i.a, f)} ${SIGN[i.sign]} ${show(i.b, f)} = ${eitherLength(result(i), f)}`;

/** The points stand under one another, so the shorter number has a gap at its end. */
const column = (i: DecimalPair, f: Fmt, s: boolean) => {
  const r = result(i);
  const wholes = String(Math.floor(Math.max(hundredths(i.a), hundredths(i.b)) / 100)).length + (i.sign === '+' ? 1 : 0);
  const digits = (d: Decimal) => {
    const [whole, rest] = (d.n / 10 ** d.places).toFixed(d.places).split('.');
    return [...whole.padStart(wholes), '.', ...rest.padEnd(r.places)].map((c) => `<span>${c === ' ' ? '' : f.n(c)}</span>`).join('');
  };
  return `<div class="column pointed" style="--tracks:9mm repeat(${wholes}, 8mm) 3mm repeat(${r.places}, 8mm)"><i></i>${digits(i.a)}<i>${SIGN[i.sign]}</i>${digits(i.b)}<div class="under">${s ? `<i></i>${digits(r)}` : ''}</div></div>`;
};

export const decimalViews: Record<string, KindView> = {
  decName: view<PartItem>((i, f, s) => portion(i.parts === 10 ? bar(10, i.top) : hundred(i.top), box(s ? show(asDecimal(i), f) : '', 'wide')), (i, f) => eitherLength(asDecimal(i), f)),
  decWrite: view<PartItem>((i, f, s) => `<div class="sum pairof">${plain(i, f)}${op('=')}${box(s ? show(asDecimal(i), f) : '', 'wide')}</div>`, (i, f) => `${written(i, f)} = ${eitherLength(asDecimal(i), f)}`),
  decSplit: view<PartItem>((i, f, s) => `<div class="sum pairof"><b>${show(asDecimal(i), f)}</b>${op('=')}${stacked(box(s ? f.n(i.top) : '', 'wide'), box(s ? f.n(i.parts) : '', 'wide'))}</div>`, (i, f) => `${show(asDecimal(i), f)} = ${eitherWay(i, f)}`),
  decBigger: view<DecimalPair>((i, f, s) => `<div class="compare"><b>${show(i.a, f)}</b><span class="mark">${s ? signFor(i) : ''}</span><b>${show(i.b, f)}</b></div>`, (i, f) => `${show(i.a, f)} ${signFor(i)} ${show(i.b, f)}`),
  decColumn: view(column, sumWords),
  decSum: view<DecimalPair>((i, f, s) => `<div class="sum tight${i.cols ? '' : ' packed'}"><b>${show(i.a, f)}</b>${op(SIGN[i.sign])}<b>${show(i.b, f)}</b>${op('=')}${box(s ? show(result(i), f) : '', i.cols ? 'huge' : 'wide')}</div>`, sumWords),

  pctName: view<PercentItem>((i, f, s) => portion(hundred(i.pct), `${box(s ? f.n(i.pct) : '')}<b>%</b>`), (i, f) => `${f.n(i.pct)}%`),
  pctFrac: view<PercentItem>((i, f, s) => `<div class="sum pairof"><b>${f.n(i.pct)}%</b>${op('=')}${stacked(box(s ? f.n(i.pct) : '', 'wide'), box(s ? f.n(100) : '', 'wide'))}</div>`, (i, f) => `${f.n(i.pct)}% = ${eitherWay({ top: i.pct, parts: 100 }, f)}`),
  pctOf: view<PercentItem>((i, f, s) => `<div class="sum tight packed"><b>${f.n(i.of)}</b><small>का</small><b>${f.n(i.pct)}%</b>${op('=')}${box(s ? f.n(i.r) : '', size(i.r) || 'wide')}</div>`, (i, f) => `<b>${f.n(i.r)}</b> <small>${f.n(i.pct)}% of ${f.n(i.of)}</small>`),
};
