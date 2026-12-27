// Even and odd, Roman numerals, millions, shortcuts, signs, divisibility, prime factors, rules and puzzles.
import { comma } from '../../sheet/parts.ts';
import { after, askedViews, someOf, topic } from './asked.ts';
import { range } from './facts.ts';
import { rounds } from './numbers.ts';

/** The prime numbers that multiply to n, smallest first. */
export const primesOf = (n: number): number[] => { const p = range(2, n).find((d) => n % d === 0); return p ? [p, ...primesOf(n / p)] : []; };

export const evens = topic('evens', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const pick = (odd: number) => () => {
    const near = rng.shuffle(range(lo, hi));
    const made = someOf(rng, near.filter((n) => n % 2 === odd).map(String), near.filter((n) => n % 2 !== odd).map(String));
    return made && { ...made, key: `${odd}${[...made.choices].sort()}` };
  };
  return { evenPick: pick(0), oddPick: pick(1) };
});

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n: number): string => { const [worth, letters] = ROMAN.find(([w]) => w <= n) ?? [0, '']; return worth ? letters + roman(n - worth) : ''; };
export const romans = topic('romans', (ctx, rng) => {
  const next = rounds(rng, range(...ctx.range('num')));
  // One key for both, as XIV = 14 gives away 14 = XIV.
  return {
    romanRead: () => { const n = next(); return { key: `${n}`, ...(roman(n).length > 9 && { cols: 1 }), ask: `${roman(n)} = [w:${n}]` }; },
    romanWrite: () => { const n = next(); return { key: `${n}`, ask: `${n} = [[${roman(n)}]]` }; },
  };
});

const western = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const millions = topic('millions', (ctx, rng) => {
  const max = Number(ctx.one('max'));
  const way = rounds(rng, range(0, 4));
  return {
    westCommas: () => { const n = 10 * rng.int(100000, Math.floor(max / 10)); return { ask: `${comma(n)} = [[${western(n)}]]` }; },
    inMillions: () => {
      const n = rng.int(2, 40);
      return { ask: [`${n} मिलियन = [w:${10 * n}] लाख`, `${10 * n} लाख = [w:${n}] मिलियन`, `${n} करोड़ = [w:${10 * n}] मिलियन`, `${10 * n} मिलियन = [w:${n}] करोड़`, `${n} बिलियन = [w:${100 * n}] करोड़`][way()] };
    },
  };
});

export const shortcuts = topic('shortcuts', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const n = () => rng.int(lo, hi);
  const [swap, spread, quick] = [rounds(rng, ['+', '×', '(+)', '(×)']), rounds(rng, ['+', '-']), rounds(rng, ['less', 'more', 'pair'])];
  return {
    swapSides: () => {
      const [a, b, c, way] = [n(), n(), n(), swap()];
      const sign = way.replace(/[()]/g, '');
      if (new Set([a, b, c]).size < 3) return undefined;
      return { ask: way.length > 1 ? `(${a} ${sign} ${b}) ${sign} ${c} = ${a} ${sign} (${b} ${sign} [${c}])` : `${a} ${sign} ${b} = ${b} ${sign} [${a}]` };
    },
    spreadOut: () => {
      const [a, b, c, sign] = [rng.int(2, 12), 10 * rng.int(1, Math.max(1, Math.floor(hi / 10))), rng.int(1, 9), spread()];
      return { ask: `${a} × (${b} ${sign} ${c}) = ${a} × ${b} ${sign} ${a} × [${c}]` };
    },
    quickWay: () => {
      const [a, by, way] = [rng.int(3, 25), rng.int(1, 4), quick()];
      if (way === 'pair') { const [p, q] = rng.one([[2, 50], [4, 25], [5, 20], [8, 125]]); const x = rng.int(11, 99); return { ask: `${p} × ${x} × ${q} = ${p * q} × [${x}] = [g:${p * q * x}]` }; }
      const sign = way === 'less' ? '-' : '+';
      const near = 100 + (way === 'less' ? -by : by);
      return { ask: `${near} × ${a} = 100 × ${a} ${sign} [${by}] × ${a} = [h:${near * a}]` };
    },
  };
});

export const signs = topic('signs', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const some = () => rng.int(lo, hi) * (rng.next() < 0.6 ? -1 : 1);
  const two = () => { const [a, b] = [some(), some()]; return a < 0 || b < 0 ? [a, b] : undefined; };
  const divide = rounds(rng, [true, false]);
  return {
    negSign: () => { const n = two(); if (!n) return undefined; const [a, b] = n; const right = [a * b < 0 ? '-' : '+']; return divide() ? { ask: `${a * b} ÷ ${after(b)}`, choices: ['+', '-'], right: [a < 0 ? '-' : '+'] } : { ask: `${a} × ${after(b)}`, choices: ['+', '-'], right }; },
    negTimes: () => { const n = two(); return n && { key: `t${[...n].sort()}`, ask: `${n[0]} × ${after(n[1])} = [w:${n[0] * n[1]}]` }; },
    negDivide: () => { const n = two(); return n && { ask: `${n[0] * n[1]} ÷ ${after(n[1])} = [w:${n[0]}]` }; },
    negChain: () => { const n = [some(), some(), some()]; return n.some((x) => x < 0) && n.every((x) => Math.abs(x) > 1) ? { key: `c${[...n].sort()}`, ask: `${n[0]} × ${after(n[1])} × ${after(n[2])} = [h:${n[0] * n[1] * n[2]}]` } : undefined; },
  };
});

export const divisible = topic('divisible', (ctx, rng) => {
  const by = ctx.many('by').map(Number);
  const digits = Number(ctx.one('digits'));
  const [lo, hi] = [10 ** (digits - 1), 10 ** digits - 1];
  const table = rounds(rng, by);
  return {
    divPick: () => {
      const start = table();
      const n = Math.floor(rng.int(lo + start, hi) / start) * start;
      const right = by.filter((d) => n % d === 0);
      return right.length && right.length < by.length ? { key: `p${n}`, ask: `${n}`, choices: by.map(String), right: right.map(String), answer: `${n}: ${right.join(', ')}` } : undefined;
    },
    divDigit: () => {
      const d = table();
      // The last digits decide for these, so that is where the gap is.
      const at = [2, 4, 5, 8, 10].includes(d) ? digits - 1 : rng.int(1, digits - 1);
      const n = String(rng.int(lo, hi));
      const fit = range(0, 9).find((x) => Number(n.slice(0, at) + x + n.slice(at + 1)) % d === 0);
      if (fit === undefined) return undefined;
      const [before, rest] = [n.slice(0, at), n.slice(at + 1)];
      return { key: `d${before}_${rest}/${d}`, ask: `${before}[${fit}]${rest} ÷ ${d}`, answer: `[${fit}]`, how: `${before}${fit}${rest} ÷ ${d} = ${Number(before + fit + rest) / d}` };
    },
  };
});

export const primes = topic('primes', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const all = range(lo, hi).map((n) => ({ n, of: primesOf(n) })).filter(({ of }) => of.length > 1);
  const next = rounds(rng, all.filter(({ of }) => of.length < 9));
  const trees = rounds(rng, all.filter(({ of }) => of.length > 2 && of.length < 6));
  const powers = rounds(rng, all.filter(({ of }) => new Set(of).size > 1 && new Set(of).size < 4 && new Set(of).size < of.length));
  // The same number in two ways on one sheet would give one of them away.
  return {
    factorTree: () => {
      const x = trees();
      if (!x) return undefined;
      const splits = x.of.slice(0, -1).map((p, k) => ({ p, rest: x.of.slice(k + 1).reduce((a, b) => a * b), hide: (k % 2 ? 'p' : 'rest') as 'p' | 'rest' }));
      return { key: `${x.n}`, draw: { is: 'tree', n: x.n, splits }, answer: `${x.n} = ${x.of.join(' × ')}`, how: `(${splits.map((s) => s[s.hide]).join(', ')})`, tall: 16 + splits.length * 14.5 };
    },
    primeProduct: () => { const x = next(); return x && { key: `${x.n}`, ask: `${x.n} = [[${x.of.join(' × ')}]]` }; },
    primePowers: () => { const x = powers(); return x && { key: `${x.n}`, ask: `${x.n} = ${[...new Set(x.of)].map((p) => `${p}^{[${x.of.filter((q) => q === p).length}]}`).join(' × ')}` }; },
  };
});

/** 3n + 2, n − 4 or 5n. */
export const rule = (times: number, plus: number, letter = 'n') => `${times === 1 ? '' : times === -1 ? '-' : times}${letter}${plus ? ` ${plus < 0 ? '-' : '+'} ${Math.abs(plus)}` : ''}`;
const SHAPES: Record<number, string> = { 3: 'त्रिभुज', 4: 'वर्ग', 6: 'षट्भुज' };
export const terms = topic('terms', (ctx, rng) => {
  const [lo, hi] = ctx.range('by');
  const row = () => { const [by, plus] = [rng.int(lo, hi), rng.int(-5, 12)]; return by + plus > 0 && plus ? { by, plus, first: range(1, 4).map((n) => by * n + plus).join(', ') } : undefined; };
  const sides = rounds(rng, [3, 4, 6]);
  return {
    nthFind: () => { const r = row(); const n = rng.one([8, 10, 12, 15, 20, 25, 50, 100]); return r && { ask: `${r.first}, ...  ${n}वाँ पद = [h:${r.by * n + r.plus}]`, how: `(${rule(r.by, r.plus)})` }; },
    nthRule: () => { const r = row(); return r && { ask: `${r.first}, ...  nवाँ पद = [[${rule(r.by, r.plus)}]]`, answer: `${rule(r.by, r.plus)}`, how: `(${r.first}, ...)` }; },
    stickShapes: () => {
      const [s, n] = [sides(), rng.int(5, 30)];
      // Each new triangle shares a side, so it needs one stick less than it has sides.
      return { draw: { is: 'sticks', sides: s }, ask: `${n} ${SHAPES[s]} = [w:${(s - 1) * n + 1}] तीलियाँ`, answer: `[${(s - 1) * n + 1}]`, how: `${rule(s - 1, 1)}, n = ${n}` };
    },
  };
});

/** Whether each blank can be worked out in turn from a row, column or slant with one gap. */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
function fillable(blank: Set<number>): boolean {
  const left = new Set(blank);
  for (let going = true; going && left.size;) {
    going = false;
    for (const l of LINES) { const gaps = l.filter((c) => left.has(c)); if (gaps.length === 1) { left.delete(gaps[0]); going = true; } }
  }
  return !left.size;
}
export const puzzles = topic('puzzles', (ctx, rng) => {
  const digits = Number(ctx.one('digits'));
  const sums = rounds(rng, ctx.many('ops'));
  return {
    magic: () => {
      let square = [2, 7, 6, 9, 5, 1, 4, 3, 8];
      const turned = (s: number[]) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((k) => s[k]);
      for (let k = rng.int(0, 3); k; k--) square = turned(square);
      if (rng.next() < 0.5) square = [2, 1, 0, 5, 4, 3, 8, 7, 6].map((k) => square[k]);
      const [times, plus] = [rng.int(1, 3), rng.int(0, 10)];
      square = square.map((n) => n * times + plus);
      const blank = new Set(rng.shuffle(range(0, 8)).slice(0, 5));
      if (!fillable(blank)) return undefined;
      const rows = range(0, 2).map((r) => range(0, 2).map((c) => `${blank.has(r * 3 + c) ? '?' : ''}${square[r * 3 + c]}`));
      const all = square[0] + square[1] + square[2];
      return { draw: { is: 'table', cls: 'magicsquare', rows }, say: `जोड़ = ${all}`, answer: range(0, 2).map((r) => square.slice(r * 3, r * 3 + 3).join(', ')).join(' / '), how: `(${all})` };
    },
    lostDigits: () => {
      const sign = sums();
      const [x, y] = [0, 0].map(() => rng.int(10 ** (digits - 1), 10 ** digits - 1));
      const [a, b, r] = sign === '+' ? [x, y, x + y] : [Math.max(x, y), Math.min(x, y), Math.abs(x - y)];
      if (r < 10 ** (digits - 1)) return undefined;
      const wide = String(Math.max(a, r)).length;
      const rows = [a, b, r].map((n) => [...String(n).padStart(wide, ' ')]);
      // One gap in each column, so that each can be worked out from the right.
      for (let c = wide - 1; c >= wide - digits; c--) { const k = rng.int(0, 2); rows[k][c] = `?${rows[k][c]}`; }
      return { draw: { is: 'lost', sign: sign === '+' ? '+' : '−', rows }, answer: `${a} ${sign} ${b} = ${r}` };
    },
  };
});

export const moreNumberViews = askedViews({
  stacked: ['romanRead', 'romanWrite', 'westCommas', 'inMillions', 'swapSides', 'spreadOut', 'quickWay', 'negTimes', 'negDivide', 'negChain', 'divDigit', 'factorTree', 'primeProduct', 'primePowers', 'nthFind', 'nthRule', 'magic', 'lostDigits'],
  row: ['evenPick', 'oddPick', 'negSign', 'divPick'],
  beside: ['stickShapes'],
});
