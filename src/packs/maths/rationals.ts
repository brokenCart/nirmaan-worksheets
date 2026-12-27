// Fractions from class 6 on: simplest form, mixed numbers, decimals, and fractions below zero.
import { askedViews, topic } from './asked.ts';
import { range } from './facts.ts';
import { hcf, lcm } from './factors.ts';
import { rounds } from './numbers.ts';

/** A fraction in its simplest form, with any minus sign on top. */
export type Rational = [top: number, parts: number];
export const reduced = (top: number, parts: number): Rational => { const by = hcf([Math.abs(top), Math.abs(parts)]) * (parts < 0 ? -1 : 1); return [top / by, parts / by]; };
const written = ([top, parts]: Rational) => `{${top}|${parts}}`;
/** After a sign, one below zero goes in brackets. */
const second = (r: Rational) => (r[0] < 0 ? `(${written(r)})` : written(r));
const boxed = ([top, parts]: Rational) => `{[${top}]|[${parts}]}`;
/** 1{1|2} is one and a half. */
const mixed = ([top, parts]: Rational) => `${Math.floor(top / parts)}{${top % parts}|${parts}}`;
const mixedBoxes = ([top, parts]: Rational) => `[${Math.floor(top / parts)}]{[${top % parts}]|[${parts}]}`;

export const simplest = topic('simplest', (ctx, rng) => {
  const [lo, hi] = ctx.range('parts');
  const sort = rounds(rng, ['उचित भिन्न', 'विषम भिन्न', 'मिश्रित भिन्न']);
  return {
    simplestForm: () => {
      const [parts, by] = [rng.int(lo, hi), rng.int(2, 9)];
      const top = rng.int(1, parts - 1);
      return hcf([top, parts]) === 1 && parts > 1 ? { ask: `{${top * by}|${parts * by}} = ${boxed([top, parts])}` } : undefined;
    },
    fracSort: () => {
      const [right, parts] = [sort(), rng.int(Math.max(lo, 2), Math.max(hi, 3))];
      const top = right === 'उचित भिन्न' ? rng.int(1, parts - 1) : rng.int(parts + 1, 3 * parts);
      if (right === 'मिश्रित भिन्न' && top % parts === 0) return undefined;
      return { ask: right === 'मिश्रित भिन्न' ? mixed([top, parts]) : written([top, parts]), choices: ['उचित भिन्न', 'विषम भिन्न', 'मिश्रित भिन्न'], right: [right], how: { 'उचित भिन्न': 'proper', 'विषम भिन्न': 'improper', 'मिश्रित भिन्न': 'mixed' }[right] };
    },
  };
});

export const mixedSums = topic('mixedSums', (ctx, rng) => {
  const [lo, hi] = ctx.range('parts');
  const most = ctx.range('whole')[1];
  const least = ctx.range('whole')[0];
  const sign = rounds(rng, ctx.many('ops'));
  const one = (): Rational | undefined => { const parts = rng.int(lo, hi); const top = rng.int(1, parts - 1); return parts > 1 && hcf([top, parts]) === 1 ? [rng.int(least, most) * parts + top, parts] : undefined; };
  /** The answer has a whole number and a part, or there would be nothing to put in some of the boxes. */
  const fits = ([top, parts]: Rational) => top > parts && parts > 1 && parts < 100;
  return {
    mixedSum: () => {
      const [a, b, s] = [one(), one(), sign()];
      if (!a || !b) return undefined;
      const parts = lcm([a[1], b[1]]);
      const r = reduced(a[0] * (parts / a[1]) + (s === '+' ? 1 : -1) * b[0] * (parts / b[1]), parts);
      return fits(r) && parts <= 60 ? { ask: `${mixed(a)} ${s} ${mixed(b)} = ${mixedBoxes(r)}` } : undefined;
    },
    mixedTimes: () => {
      const [a, b] = [one(), one()];
      const r = a && b && reduced(a[0] * b[0], a[1] * b[1]);
      return r && fits(r) ? { ask: `${mixed(a!)} × ${mixed(b!)} = ${mixedBoxes(r)}`, how: `(${written(a!)} × ${written(b!)})` } : undefined;
    },
    mixedDivide: () => {
      const [a, b] = [one(), one()];
      const r = a && b && reduced(a[0] * b[1], a[1] * b[0]);
      return r && fits(r) ? { ask: `${mixed(a!)} ÷ ${mixed(b!)} = ${mixedBoxes(r)}`, how: `(${written(a!)} × ${written([b![1], b![0]])})` } : undefined;
    },
  };
});

export const swaps = topic('swaps', (ctx, rng) => {
  const all = ctx.many('parts').map(Number).flatMap((parts) => range(1, parts - 1).filter((top) => hcf([top, parts]) === 1).map((top): Rational => [top, parts]));
  const next = rounds(rng, all);
  const dec = ([top, parts]: Rational) => String(Math.round((top / parts) * 1000) / 1000);
  return {
    fracDecimal: () => { const x = next(); return { key: `${x}`, ask: `${written(x)} = [${dec(x).length > 4 ? 'h' : 'w'}:${dec(x)}]` }; },
    decFraction: () => { const x = next(); return { key: `${x}`, ask: `${dec(x)} = ${boxed(x)}` }; },
  };
});

export const rationals = topic('rationals', (ctx, rng) => {
  const [lo, hi] = ctx.range('parts');
  const any = (): Rational | undefined => { const parts = rng.int(lo, hi); const top = rng.int(1, Math.max(2, Math.floor(parts * 1.5))) * (rng.next() < 0.6 ? -1 : 1); return parts > 1 && hcf([Math.abs(top), parts]) === 1 ? [top, parts] : undefined; };
  const two = () => { const [a, b] = [any(), any()]; return a && b && (a[0] < 0 || b[0] < 0) && `${a}` !== `${b}` ? [a, b] as const : undefined; };
  const sign = rounds(rng, ['+', '-']);
  const fits = ([top, parts]: Rational) => top && parts > 1 && parts < 100 && Math.abs(top) < 100;
  return {
    ratLine: () => {
      const parts = rng.int(Math.max(2, lo), Math.min(6, Math.max(2, hi)));
      const at = rng.int(-2 * parts + 1, 2 * parts - 1);
      if (at % parts === 0) return undefined;
      const r = reduced(at, parts);
      return { draw: { is: 'numline', from: -2, to: 2, parts, at }, ask: `A = ${boxed([at, parts])}`, how: r[1] === parts ? undefined : `or ${written(r)}` };
    },
    ratBigger: () => { const t = two(); if (!t) return undefined; const by = t[0][0] * t[1][1] - t[1][0] * t[0][1]; return { key: `?${[...t].sort()}`, ask: `${written(t[0])} ~${by < 0 ? '<' : '>'} ${written(t[1])}` }; },
    ratSimple: () => { const x = any(); const by = rng.int(2, 7) * (rng.next() < 0.4 ? -1 : 1); return x && (x[0] < 0 || by < 0) ? { ask: `${written([x[0] * by, x[1] * by])} = ${boxed(x)}` } : undefined; },
    ratBetween: () => {
      const t = two();
      if (!t) return undefined;
      const [a, b] = t[0][0] / t[0][1] < t[1][0] / t[1][1] ? t : [t[1], t[0]];
      const r = reduced(a[0] * b[1] + b[0] * a[1], 2 * a[1] * b[1]);
      return fits(r) ? { key: `b${a} ${b}`, ask: `${written(a)} < ${boxed(r)} < ${written(b)}`, how: 'or any other between them' } : undefined;
    },
    ratSum: () => { const [t, s] = [two(), sign()]; if (!t) return undefined; const [a, b] = t; const r = reduced(a[0] * b[1] + (s === '+' ? 1 : -1) * b[0] * a[1], a[1] * b[1]); return fits(r) ? { ask: `${written(a)} ${s} ${second(b)} = ${boxed(r)}` } : undefined; },
    ratTimes: () => { const t = two(); if (!t) return undefined; const r = reduced(t[0][0] * t[1][0], t[0][1] * t[1][1]); return fits(r) ? { key: `t${[...t].sort()}`, ask: `${written(t[0])} × ${second(t[1])} = ${boxed(r)}` } : undefined; },
    ratDivide: () => { const t = two(); if (!t) return undefined; const r = reduced(t[0][0] * t[1][1], t[0][1] * t[1][0]); return fits(r) ? { ask: `${written(t[0])} ÷ ${second(t[1])} = ${boxed(r)}` } : undefined; },
  };
});

export const rationalViews = askedViews({
  stacked: ['simplestForm', 'mixedSum', 'mixedTimes', 'mixedDivide', 'fracDecimal', 'decFraction', 'ratLine', 'ratBigger', 'ratSimple', 'ratBetween', 'ratSum', 'ratTimes', 'ratDivide'],
  row: ['fracSort'],
});
