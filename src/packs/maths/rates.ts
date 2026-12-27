// Percentages, proportion, discount, interest, speed, the 24-hour clock, units of area and scale.
import { askedViews, topic, type Makers } from './asked.ts';
import type { Ctx } from '../../core/types.ts';
import { range } from './facts.ts';
import { hcf } from './factors.ts';
import { rounds } from './numbers.ts';
import { problemsFor } from './problems.ts';
import facts from './statements.json';

/** Adds word problems, from problems.json, to a topic that has "problem" among its kinds. */
export const withProblems = (ctx: Ctx, asks: string[], makers: Makers): Makers => (ctx.kinds.includes('problem') ? { ...makers, problem: problemsFor(ctx, asks) } : makers);

const YES = ['हाँ', 'नहीं'];
export const yesNo = (yes: boolean) => ({ choices: YES, right: [YES[yes ? 0 : 1]] });

export const morePercents = topic('morePercents', (ctx, rng) => {
  const step = Number(ctx.one('step'));
  const pct = rounds(rng, range(1, Math.floor(95 / step)).map((n) => n * step));
  const parts = rounds(rng, [2, 4, 5, 10, 20, 25, 50]);
  const up = rounds(rng, [true, false]);
  const of = () => 20 * rng.int(1, 40);
  return withProblems(ctx, ['share'], {
    pctFrom: () => { const p = parts(); const top = rng.int(1, p - 1); return hcf([top, p]) === 1 ? { ask: `{${top}|${p}} = [${(100 * top) / p}]%` } : undefined; },
    pctDecimal: () => { const p = pct(); return rng.next() < 0.5 ? { key: `d${p}`, ask: `${p / 100} = [${p}]%` } : { key: `d${p}`, ask: `${p}% = [w:${p / 100}]` }; },
    pctWhat: () => { const [p, all] = [pct(), of()]; const part = (p * all) / 100; return Number.isInteger(part) ? { ask: `${all} में से ${part} = [${p}]%` } : undefined; },
    pctWhole: () => { const [p, all] = [pct(), of()]; const part = (p * all) / 100; return Number.isInteger(part) ? { ask: `[w:${all}] का ${p}% = ${part}` } : undefined; },
    pctChange: () => {
      const [p, was, more] = [pct(), of(), up()];
      const by = (p * was) / 100;
      if (!Number.isInteger(by) || p > 60) return undefined;
      const now = more ? was + by : was - by;
      return { ask: `पहले ₹${was}, अब ₹${now}: [${p}]%`, choices: ['बढ़ा', 'घटा'], right: [more ? 'बढ़ा' : 'घटा'], answer: `[${p}]% ${more ? 'बढ़ा' : 'घटा'}`, how: `(${by} ÷ ${was} × 100)` };
    },
  });
});

export const proportion = topic('proportion', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const drawn = () => { const [a, b, p, q] = [rng.int(lo, hi), rng.int(lo, hi), rng.int(1, 9), rng.int(2, 9)]; return a !== b && p !== q && hcf([a, b]) === 1 && hcf([p, q]) === 1 ? [a * p, b * p, a * q, b * q] : undefined; };
  const good = rounds(rng, [true, false]);
  return {
    propCheck: () => {
      const d = drawn();
      if (!d) return undefined;
      const [a, b, c] = d;
      const e = d[3] + (good() ? 0 : rng.one([-2, -1, 1, 2]));
      return e < 1 ? undefined : { key: `c${[a, b, c, e]}`, ask: `${a} : ${b},  ${c} : ${e}`, ...yesNo(a * e === b * c), how: `${a} × ${e} = ${a * e}, ${b} × ${c} = ${b * c}` };
    },
    propFind: () => {
      const d = drawn();
      if (!d) return undefined;
      const gap = rng.int(0, 3);
      const [a, b, c, e] = d.map((n, k) => (k === gap ? `[w:${n}]` : String(n)));
      return { key: `f${d}`, ask: `${a} : ${b} = ${c} : ${e}` };
    },
  };
});

const DIRECT = ['प्रत्यक्ष', 'प्रतिलोम'];
export const varying = topic('varying', (ctx, rng) => {
  const way = rounds(rng, ctx.many('way'));
  const lines = rng.shuffle(facts.varying.filter((v) => ctx.many('way').includes(v.way)));
  return {
    varyTable: () => {
      const direct = way() === 'direct';
      const xs = rng.shuffle(range(1, 12)).slice(0, 4).sort((a, b) => a - b);
      const by = direct ? rng.int(2, 15) : rng.one([12, 24, 36, 48, 60, 72, 120]);
      const ys = xs.map((x) => (direct ? x * by : by / x));
      if (!ys.every(Number.isInteger)) return undefined;
      // Two pairs are given, so that a child can see which sort it is.
      const hide = new Set(rng.shuffle(range(0, 3)).slice(0, 2));
      return { draw: { is: 'table', cls: 'varytable', rows: [['x', ...xs.map(String)], ['y', ...ys.map((y, k) => `${hide.has(k) ? '?' : ''}${y}`)]] }, choices: DIRECT, right: [DIRECT[direct ? 0 : 1]], answer: `${ys.map((y, k) => (hide.has(k) ? `[${y}]` : y)).join(', ')} ${DIRECT[direct ? 0 : 1]}`, how: direct ? `y = ${by}x` : `xy = ${by}` };
    },
    varyKind: () => { const v = lines.pop(); return v && { key: v.text, say: v.text, choices: DIRECT, right: [DIRECT[v.way === 'direct' ? 0 : 1]], how: v.way, reviewed: v.reviewed }; },
  };
});

export const priceCuts = topic('priceCuts', (ctx, rng) => {
  const max = Number(ctx.one('max'));
  const price = () => 50 * rng.int(2, max / 50);
  const whole = (n: number) => Number.isInteger(n);
  return withProblems(ctx, ['discount'], {
    discount: () => { const [m, d] = [price(), 5 * rng.int(1, 10)]; const off = (m * d) / 100; return whole(off) ? { ask: `अंकित मूल्य ₹${m}, छूट ${d}%\nछूट = ₹[w:${off}]  नया दाम = ₹[h:${m - off}]` } : undefined; },
    discountFind: () => { const [m, d] = [price(), 5 * rng.int(1, 10)]; const off = (m * d) / 100; return whole(off) ? { ask: `अंकित मूल्य ₹${m}, नया दाम ₹${m - off}\nछूट = ₹[w:${off}] = [${d}]%` } : undefined; },
    tax: () => { const [m, t] = [price(), rng.one([5, 18, 40])]; const more = (m * t) / 100; return whole(more) ? { ask: `दाम ₹${m}, GST ${t}%\nGST = ₹[w:${more}]  कुल = ₹[h:${m + more}]` } : undefined; },
  });
});

export const interest = topic('interest', (ctx, rng) => {
  const max = Number(ctx.one('max'));
  const drawn = () => { const [p, r, t] = [100 * rng.int(5, max / 100), rng.int(2, 15), rng.int(2, 6)]; return { p, r, t, i: (p * r * t) / 100 }; };
  const gap = rounds(rng, ['r', 't', 'p']);
  return withProblems(ctx, ['interest'], {
    interest: () => { const { p, r, t, i } = drawn(); return { ask: `मूलधन ₹${p}, दर ${r}%, समय ${t} साल\nब्याज = ₹[h:${i}]  मिश्रधन = ₹[g:${p + i}]` }; },
    interestFind: () => {
      const { p, r, t, i } = drawn();
      const g = gap();
      return { ask: `मूलधन ₹${g === 'p' ? `[g:${p}]` : p}, दर ${g === 'r' ? `[${r}]` : r}%, समय ${g === 't' ? `[${t}]` : t} साल, ब्याज ₹${i}` };
    },
  });
});

export const compound = topic('compound', (ctx, rng) => {
  const years = ctx.many('years').map(Number);
  const many = rounds(rng, years);
  const drawn = () => {
    const [t, r, p] = [many(), rng.one([4, 5, 10, 20]), 100 * rng.int(10, 200)];
    const each: number[] = [p];
    for (let k = 0; k < t; k++) each.push(each[k] + (each[k] * r) / 100);
    return each.every((n) => Number.isInteger(n)) ? { t, r, p, each, all: each[t] } : undefined;
  };
  return withProblems(ctx, ['compound'], {
    compound: () => { const d = drawn(); return d && { key: `${d.p}:${d.r}:${d.t}`, ask: `मूलधन ₹${d.p}, दर ${d.r}%, समय ${d.t} साल\nमिश्रधन = ₹[g:${d.all}]  ब्याज = ₹[h:${d.all - d.p}]` }; },
    compoundYears: () => {
      const d = drawn();
      return d && { key: `${d.p}:${d.r}:${d.t}`, ask: `मूलधन ₹${d.p}, दर ${d.r}%\n${range(1, d.t).map((k) => `${k} साल बाद ₹[h:${d.each[k]}]${k === 2 && d.t > 2 ? '\n' : '  '}`).join('').trim()}`, ...(d.t > 2 && { tall: 50 }) };
    },
  });
});

const hour = (t: number) => `${Math.floor(t / 60) % 12 || 12}:${String(t % 60).padStart(2, '0')}`;
const day = (t: number) => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const partOfDay = (t: number) => { const h = Math.floor(t / 60); return h < 4 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात'; };
export const dayClock = topic('dayClock', (ctx, rng) => {
  const every = Number(ctx.one('to'));
  // Mostly after noon, as nothing changes before it but a 0.
  const time = () => every * rng.int(0, 1440 / every - 1);
  const later = () => { const t = time(); return t < 720 && rng.next() < 0.6 ? t + 720 : t; };
  return {
    to24: () => { const t = later(); return { key: `${t}`, ask: `${partOfDay(t)} ${hour(t)} = [h:${day(t)}]` }; },
    from24: () => { const t = later(); return { key: `${t}`, ask: `${day(t)} = ${partOfDay(t)} [h:${hour(t)}]` }; },
    trainTime: () => { const [t, m] = [time(), every * rng.int(Math.ceil(70 / every), Math.floor(900 / every))]; return { ask: `${day(t)} से ${day(t + m)} = [${Math.floor(m / 60)}] घंटे [${m % 60}] मिनट` }; },
  };
});

export const speeds = topic('speeds', (ctx, rng) => {
  const ask = rounds(rng, ctx.many('find'));
  return withProblems(ctx, ['speed'], {
    speedFind: () => {
      const [v, t, gap] = [rng.int(1, 18) * 5, rng.int(2, 9), ask()];
      const put = (id: string, n: number) => (gap === id ? `[w:${n}]` : String(n));
      return { ask: `दूरी ${put('distance', v * t)} किमी, समय ${put('time', t)} घंटे, चाल ${put('speed', v)} किमी/घंटा` };
    },
    speedUnits: () => {
      const n = rng.int(1, 12);
      return rng.next() < 0.5 ? { key: `u${n}`, ask: `${18 * n} किमी/घंटा = [${5 * n}] मी/सेकंड` } : { key: `u${n}`, ask: `${5 * n} मी/सेकंड = [w:${18 * n}] किमी/घंटा` };
    },
  });
});

const SPACES: Record<string, [string, string, number][]> = {
  area: [['वर्ग सेमी', 'वर्ग मिमी', 100], ['वर्ग मी', 'वर्ग सेमी', 10000], ['हेक्टेयर', 'वर्ग मी', 10000], ['वर्ग किमी', 'हेक्टेयर', 100]],
  volume: [['लीटर', 'घन सेमी', 1000], ['घन मी', 'लीटर', 1000], ['घन सेमी', 'घन मिमी', 1000]],
};
export const spaceUnits = topic('spaceUnits', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const next = rounds(rng, ctx.many('what').flatMap((w) => SPACES[w]));
  const drawn = () => { const [big, small, times] = next(); const n = rng.int(lo, hi); return n * times < 100000 ? { key: `${big}${small}${n}`, n, big, small, all: n * times } : undefined; };
  return {
    spaceDown: () => { const d = drawn(); return d && { key: d.key, ask: `${d.n} ${d.big} = [g:${d.all}] ${d.small}` }; },
    spaceUp: () => { const d = drawn(); return d && { key: d.key, ask: `${d.all} ${d.small} = [w:${d.n}] ${d.big}` }; },
  };
});

export const scales = topic('scales', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const unit = rounds(rng, ['किमी', 'मी']);
  const drawn = () => { const [each, n, u] = [rng.int(lo, hi), rng.int(2, 15), unit()]; return { key: `${each}${u}${n}`, start: `1 सेमी = ${each} ${u},`, each, n, u }; };
  return {
    mapReal: () => { const d = drawn(); return { key: d.key, ask: `${d.start}  ${d.n} सेमी = [w:${d.each * d.n}] ${d.u}` }; },
    mapDrawn: () => { const d = drawn(); return { key: d.key, ask: `${d.start}  ${d.each * d.n} ${d.u} = [w:${d.n}] सेमी` }; },
    mapRatio: () => { const [by, n] = [rng.one([10, 20, 50, 100, 200, 500, 1000]), rng.int(2, 15)]; const cm = by * n; return cm % 100 ? { key: `r${by}:${n}`, ask: `1 : ${by},  ${n} सेमी = [w:${cm}] सेमी` } : { key: `r${by}:${n}`, ask: `1 : ${by},  ${n} सेमी = [w:${cm / 100}] मी` }; },
  };
});

export const rateViews = askedViews({
  stacked: ['pctFrom', 'pctDecimal', 'pctWhat', 'pctWhole', 'propFind', 'varyTable', 'discount', 'discountFind', 'tax', 'interest', 'interestFind', 'compound', 'compoundYears', 'to24', 'from24', 'trainTime', 'speedFind', 'speedUnits', 'spaceDown', 'spaceUp', 'mapReal', 'mapDrawn', 'mapRatio'],
  row: ['pctChange', 'propCheck', 'varyKind'],
});
