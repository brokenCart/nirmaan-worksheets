// The sums behind word problems from class 6 on. Their wording is in problems.json.
import { hcf, lcm } from './factors.ts';
import type { How } from './problems.ts';

/** a × b is rarely worth asking when the two are the same. */
const longer = (l: number, b: number) => l > b && l < 4 * b;
const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [15, 20, 25], [10, 24, 26], [20, 21, 29], [24, 32, 40]];
const part = (n: number, q: number) => { const p = (n * q) / 100; return Number.isInteger(p) ? p : undefined; };
/** Money after each year, or nothing if it does not come out in whole rupees. */
const grown = (p: number, r: number) => { const first = part(p, r); const second = first && part(p + first, r); return first && second ? [first, p + first, second, p + first + second] : undefined; };
const lent = (int: (lo: number, hi: number) => number) => { const [p, r, t] = [100 * int(10, 100), int(3, 12), int(2, 5)]; return { p, r, t, i: (p * r * t) / 100 }; };

export const SCHOOL: Record<string, How> = {
  hcfShare(rng) {
    const [r, p, q] = [rng.int(4, 15), rng.int(2, 7), rng.int(2, 7)];
    if (p === q || hcf([p, q]) > 1) return undefined;
    return { vars: { a: r * p, b: r * q }, work: [`${r * p} = ${r} × ${p},  ${r * q} = ${r} × ${q}`, `HCF = ${r}`], answer: `${r}` };
  },
  lcmMeet(rng) {
    const [a, b] = [rng.int(4, 20), rng.int(4, 20)];
    const r = lcm([a, b]);
    // Neither is the answer already, and they share something, so that it is not only a × b.
    return a >= b || r === b || hcf([a, b]) === 1 || r > 120 ? undefined : { vars: { a, b }, work: [`LCM (${a}, ${b}) = ${r}`], answer: `${r}` };
  },
  pctPart(rng, n) {
    const [all, q] = [n('n'), 5 * rng.int(1, 18)];
    const p = part(all, q);
    return p === undefined ? undefined : { vars: { n: all, q }, work: [`${all} × ${q} ÷ 100 = ${p}`], answer: `${p}` };
  },
  pctFind(rng, n) {
    const [all, q] = [n('n'), 5 * rng.int(6, 19)];
    const p = part(all, q);
    return p === undefined ? undefined : { vars: { n: all, p }, work: [`${p} ÷ ${all} × 100 = ${q}`], answer: `${q}` };
  },
  pctGrow(rng, n) {
    const [all, q] = [n('n'), rng.one([2, 4, 5, 8, 10, 12, 18, 20])];
    const p = part(all, q);
    return p === undefined ? undefined : { vars: { n: all, q }, work: [`${all} × ${q} ÷ 100 = ${p}`, `${all} + ${p} = ${all + p}`], answer: `${all + p}` };
  },
  cutPay(rng, n) {
    const [all, q] = [n('n'), 5 * rng.int(1, 10)];
    const p = part(all, q);
    return p === undefined ? undefined : { vars: { n: all, q }, work: [`${all} × ${q} ÷ 100 = ${p}`, `${all} − ${p} = ${all - p}`], answer: `${all - p}` };
  },
  cutPercent(rng, n) {
    const [all, q] = [n('n'), 5 * rng.int(1, 10)];
    const p = part(all, q);
    return p === undefined ? undefined : { vars: { n: all, p: all - p }, work: [`${all} − ${all - p} = ${p}`, `${p} ÷ ${all} × 100 = ${q}`], answer: `${q}` };
  },
  simpleInterest(rng) {
    const { p, r, t, i } = lent(rng.int);
    return { vars: { p, r, t }, work: [`${p} × ${r} × ${t} ÷ 100 = ${i}`], answer: `${i}` };
  },
  simpleTotal(rng) {
    const { p, r, t, i } = lent(rng.int);
    return { vars: { p, r, t }, work: [`${p} × ${r} × ${t} ÷ 100 = ${i}`, `${p} + ${i} = ${p + i}`], answer: `${p + i}` };
  },
  compoundTotal(rng) {
    const [p, r] = [500 * rng.int(4, 40), rng.one([4, 5, 10, 20])];
    const g = grown(p, r);
    return g && { vars: { p, r }, work: [`${p} × ${r} ÷ 100 = ${g[0]},  ${p} + ${g[0]} = ${g[1]}`, `${g[1]} × ${r} ÷ 100 = ${g[2]},  ${g[1]} + ${g[2]} = ${g[3]}`], answer: `${g[3]}` };
  },
  speedFar(rng, n) { const [v, t] = [n('v'), rng.int(2, 9)]; return { vars: { v, t }, work: [`${v} × ${t} = ${v * t}`], answer: `${v * t}` }; },
  speedLong(rng, n) { const [v, t] = [n('v'), rng.int(2, 9)]; return { vars: { v, d: v * t }, work: [`${v * t} ÷ ${v} = ${t}`], answer: `${t}` }; },
  speedRate(rng, n) { const [v, t] = [n('v'), rng.int(2, 6)]; return { vars: { d: v * t, t }, work: [`${v * t} ÷ ${t} = ${v}`], answer: `${v}` }; },
  longSide(rng) { const [a, b, c] = rng.one(TRIPLES); return { vars: { a, b }, work: [`${a} × ${a} + ${b} × ${b} = ${c * c}`, `${c} × ${c} = ${c * c}`], answer: `${c}` }; },
  shortSide(rng) { const [a, b, c] = rng.one(TRIPLES); return { vars: { a, c }, work: [`${c} × ${c} − ${a} × ${a} = ${b * b}`, `${b} × ${b} = ${b * b}`], answer: `${b}` }; },
  rimLong(_, n) { const [l, b] = [n('l'), n('b')]; return longer(l, b) ? { vars: { l, b }, work: [`2 × (${l} + ${b}) = ${2 * (l + b)}`], answer: `${2 * (l + b)}` } : undefined; },
  rimCost(_, n) { const [l, b, c] = [n('l'), n('b'), n('c')]; const r = 2 * (l + b); return longer(l, b) ? { vars: { l, b, c }, work: [`2 × (${l} + ${b}) = ${r}`, `${r} × ${c} = ${r * c}`], answer: `${r * c}` } : undefined; },
  rimLaps(_, n) { const [l, b, c] = [n('l'), n('b'), n('c')]; const r = 2 * (l + b); return longer(l, b) ? { vars: { l, b, c }, work: [`2 × (${l} + ${b}) = ${r}`, `${r} × ${c} = ${r * c}`], answer: `${r * c}` } : undefined; },
  areaCost(_, n) { const [l, b, c] = [n('l'), n('b'), n('c')]; return longer(l, b) ? { vars: { l, b, c }, work: [`${l} × ${b} = ${l * b}`, `${l * b} × ${c} = ${l * b * c}`], answer: `${l * b * c}` } : undefined; },
  areaTiles(_, n) { const [l, b] = [n('l'), n('b')]; return longer(l, b) ? { vars: { l, b }, work: [`${l * 100} ÷ 50 = ${2 * l},  ${b * 100} ÷ 50 = ${2 * b}`, `${2 * l} × ${2 * b} = ${4 * l * b}`], answer: `${4 * l * b}` } : undefined; },
  areaPart(_, n) { const [l, b, p] = [n('l'), n('b'), n('p')]; return longer(l, b) && p < l * b * 0.8 ? { vars: { l, b, p }, work: [`${l} × ${b} = ${l * b}`, `${l * b} − ${p} = ${l * b - p}`], answer: `${l * b - p}` } : undefined; },
  tankFull(_, n) { const [l, b, h] = [n('l'), n('b'), n('h')]; const v = l * b * h; return l >= b ? { vars: { l, b, h }, work: [`${l} × ${b} × ${h} = ${v}`, `${v} × 1000 = ${v * 1000}`], answer: `${v * 1000}` } : undefined; },
  boxesIn(rng) {
    const [s, x, y, z] = [rng.int(2, 5), rng.int(3, 8), rng.int(2, 6), rng.int(2, 5)];
    return x > y ? { vars: { l: s * x, b: s * y, h: s * z, s }, work: [`${s * x} ÷ ${s} = ${x},  ${s * y} ÷ ${s} = ${y},  ${s * z} ÷ ${s} = ${z}`, `${x} × ${y} × ${z} = ${x * y * z}`], answer: `${x * y * z}` } : undefined;
  },
  canFull(_, n) { const h = n('h'); return { vars: { h }, work: [`22/7 × 7 × 7 × ${h} = ${154 * h}`], answer: `${154 * h}` }; },
  eqThink(rng) { const [x, a, b] = [rng.int(2, 25), rng.int(2, 9), rng.int(2, 30)]; const c = a * x + b; return { vars: { a, b, c }, work: [`${a}x + ${b} = ${c}`, `${a}x = ${a * x},  x = ${x}`], answer: `${x}` }; },
  eqLess(rng) { const [x, a, b] = [rng.int(2, 25), rng.int(2, 9), rng.int(2, 30)]; const c = a * x - b; return c > 0 ? { vars: { a, b, c }, work: [`${a}x − ${b} = ${c}`, `${a}x = ${a * x},  x = ${x}`], answer: `${x}` } : undefined; },
  eqAge(rng) { const [x, a] = [rng.int(6, 15), rng.int(3, 6)]; return a * x >= 28 && a * x <= 55 ? { vars: { a, c: (a + 1) * x }, work: [`x + ${a}x = ${(a + 1) * x}`, `${a + 1}x = ${(a + 1) * x},  x = ${x}`], answer: `${x}` } : undefined; },
  eqNext(rng) { const x = rng.int(4, 60); return { vars: { c: 3 * x + 3 }, work: [`x + (x + 1) + (x + 2) = ${3 * x + 3}`, `3x = ${3 * x},  x = ${x}`], answer: `${x}` }; },
  eqRect(rng) { const [x, b] = [rng.int(3, 25), rng.int(2, 12)]; return { vars: { b, c: 4 * x + 2 * b }, work: [`2 × (x + x + ${b}) = ${4 * x + 2 * b}`, `4x = ${4 * x},  x = ${x}`], answer: `${x}` }; },
  eqShare(rng) { const [x, b] = [10 * rng.int(4, 50), 10 * rng.int(1, 20)]; return { vars: { b, c: 2 * x + b }, work: [`x + (x + ${b}) = ${2 * x + b}`, `2x = ${2 * x},  x = ${x}`], answer: `${x}` }; },
  eqCoins(rng) { const [x, y] = [rng.int(3, 15), rng.int(3, 15)]; const n = x + y; const c = 10 * x + 5 * y; return x === y ? undefined : { vars: { n, c }, work: [`10x + 5 × (${n} − x) = ${c}`, `5x = ${5 * x},  x = ${x}`], answer: `${x}` }; },
};
