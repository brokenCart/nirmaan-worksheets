// How mixed numbers, and multiplying and dividing fractions, look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { flipped, timesOf, type FractionTimes, type MixedItem } from './fraction-times.ts';
import { bar, eitherWay, plain, stacked, written } from './fraction-views.ts';
import type { Fraction } from './fractions.ts';
import { op, SIGN, size, view } from './views.ts';

const boxes = (x: Fraction, f: Fmt, s: boolean) => stacked(box(s ? f.n(x.top) : '', size(x.top)), box(s ? f.n(x.parts) : '', size(x.top)));
const onTop = (i: MixedItem): Fraction => ({ top: i.whole * i.parts + i.top, parts: i.parts });
const mixed = (whole: string, part: string) => `<span class="mixednum">${whole}${part}</span>`;
const mixedBoxes = (i: MixedItem, f: Fmt, s: boolean) => mixed(box(s ? f.n(i.whole) : ''), boxes(i, f, s));
const say = (i: MixedItem, f: Fmt) => `${f.n(i.whole)} ${written(i, f)}`;

const one = (x: Fraction, f: Fmt) => (x.parts === 1 ? `<b>${f.n(x.top)}</b>` : plain(x, f));
const oneInKey = (x: Fraction, f: Fmt) => (x.parts === 1 ? f.n(x.top) : written(x, f));
const sum = (i: FractionTimes, f: Fmt) => `${one(i.a, f)}${op(SIGN[i.sign])}${one(i.b, f)}${op('=')}`;
const flip = (i: FractionTimes, f: Fmt) => `${oneInKey(i.a, f)} × ${written(flipped(i.b), f)}`;
const key = (guided: boolean) => (i: FractionTimes, f: Fmt) =>
  `${oneInKey(i.a, f)} ${SIGN[i.sign]} ${oneInKey(i.b, f)} = ${guided || i.sign === '/' ? `${flip(i, f)} = ` : ''}${eitherWay(timesOf(i), f)}`;
const answer = view<FractionTimes>((i, f, s) => `<div class="sum pairof">${sum(i, f)}${boxes(timesOf(i), f, s)}</div>`, key(false));

export const fractionTimesViews: Record<string, KindView> = {
  mixedBars: view<MixedItem>((i, f, s) => `<div class="sum pairof wholebars">${range(0, i.whole).map((k) => bar(i.parts, k < i.whole ? i.parts : i.top)).join('')}${op('=')}${mixedBoxes(i, f, s)}</div>`, say),
  toMixed: view<MixedItem>((i, f, s) => `<div class="sum pairof">${plain(onTop(i), f)}${op('=')}${mixedBoxes(i, f, s)}</div>`, (i, f) => `${written(onTop(i), f)} = ${say(i, f)}`),
  fromMixed: view<MixedItem>((i, f, s) => `<div class="sum pairof">${mixed(`<b>${f.n(i.whole)}</b>`, plain(i, f))}${op('=')}${boxes(onTop(i), f, s)}</div>`, (i, f) => `${say(i, f)} = ${written(onTop(i), f)}`),
  timesFrac: answer,
  divideFrac: answer,
  flipFrac: view<FractionTimes>((i, f, s) => `<div class="sum pairof">${sum(i, f)}${one(i.a, f)}${op('×')}${boxes(flipped(i.b), f, s)}${op('=')}${boxes(timesOf(i), f, s)}</div>`, key(true)),
};
