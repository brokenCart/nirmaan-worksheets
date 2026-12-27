// Algebra from class 6 to 8: writing expressions, adding, multiplying, identities, factors and longer equations.
import { askedViews, topic } from './asked.ts';
import { hcf } from './factors.ts';
import { rounds } from './numbers.ts';
import { plus, show, term, tidyUp, times, valueOf, type Poly } from './poly.ts';
import facts from './statements.json';

export const writing = topic('writing', (ctx, rng) => {
  const letter = () => rng.one(['x', 'y', 'n', 'p']);
  const next = rounds(rng, facts.expressions);
  const small = () => rng.int(1, 9) * (rng.next() < 0.35 ? -1 : 1);
  return {
    exprWrite: () => {
      const e = next();
      const [a, b, x] = [rng.int(2, 12), rng.int(2, 9), letter()];
      const put = (t: string) => t.replace(/#/g, x).replace(/A/g, String(a)).replace(/B/g, String(b));
      return { say: put(e.text), ask: `[[${put(e.sum)}]]`, reviewed: e.reviewed };
    },
    exprValue: () => {
      const two = rng.next() < 0.4;
      const p = two ? [term(rng.int(1, 6), 'x'), term(small(), 'y')] : [term(rng.int(1, 4), rng.next() < 0.6 ? 'xx' : 'x'), term(small(), rng.next() < 0.4 ? 'x' : '')];
      const at = { x: rng.int(1, 6) * (ctx.one('sign') === 'any' && rng.next() < 0.5 ? -1 : 1), y: rng.int(1, 6) };
      const tidied = tidyUp(p);
      const r = valueOf(tidied, at);
      if (tidied.length < 2 || (ctx.one('sign') === 'plus' && r < 0)) return undefined;
      return { ask: `x = ${at.x}${two ? `, y = ${at.y}` : ''}\n${show(tidied)} = [w:${r}]` };
    },
    coefPick: () => {
      const p = tidyUp([term(small(), 'xx'), term(small(), rng.one(['x', 'xy'])), term(small(), 'y'), term(rng.int(1, 12))]).slice(rng.int(0, 1));
      const t = rng.one(p.slice(0, -1));
      return { ask: `${show(p)}\n${show([{ ...t, n: 1 }])} का गुणांक = [w:${t.n}]` };
    },
  };
});

export const adding = topic('adding', (ctx, rng) => {
  const letters = ctx.one('letters') === 'one' ? ['x', ''] : ctx.one('letters') === 'two' ? ['x', 'y', ''] : ['xx', 'x', ''];
  const n = () => rng.int(1, 9) * (rng.next() < 0.35 ? -1 : 1);
  const some = (): Poly => letters.map((l) => term(n(), l)).slice(0, letters.length === 3 && rng.next() < 0.4 ? 2 : 3);
  const sign = rounds(rng, ctx.many('ops'));
  return {
    likeTerms: () => {
      const p = rng.shuffle([...letters.slice(0, 2).flatMap((l) => [term(n(), l), term(n(), l)])]);
      const first = p.findIndex((t) => t.n > 0);
      if (first < 0) return undefined;
      const row = [p[first], ...p.filter((_, k) => k !== first)];
      const r = tidyUp(row);
      return r.length ? { ask: `${show(row)} = [[${show(r)}]]` } : undefined;
    },
    exprSum: () => {
      const [a, b, s] = [some(), some(), sign()];
      const r = plus(a, b, s === '+' ? 1 : -1);
      return r.length > 1 && a[0].n > 0 ? { ask: `(${show(a)}) ${s} (${show(b)}) = [[${show(r)}]]` } : undefined;
    },
  };
});

export const multiplying = topic('multiplying', (ctx, rng) => {
  const form = rounds(rng, ctx.many('forms'));
  const n = (most = 9) => rng.int(1, most) * (rng.next() < 0.3 ? -1 : 1);
  const one = () => term(rng.int(2, 9), rng.one(['x', 'x', 'y', 'xx', 'xy']));
  const two = (): Poly => [term(rng.int(1, 4), 'x'), term(n(), '')];
  return {
    exprTimes: () => {
      const f = form();
      const [a, b]: [Poly, Poly] = f === 'one' ? [[one()], [{ ...one(), n: n(9) }]] : f === 'bracket' ? [[rng.next() < 0.4 ? term(rng.int(2, 9)) : one()], [term(rng.int(1, 6), 'x'), term(n(), rng.one(['', 'y']))]] : [two(), two()];
      const [left, right] = [a, b].map((p) => (p.length > 1 ? `(${show(p)})` : show(p)));
      const middle = a.length > 1 || b.length > 1 ? '' : ' × ';
      return { ask: `${left}${middle}${middle && b[0].n < 0 ? `(${right})` : right} = [[${show(times(a, b))}]]` };
    },
    exprDivide: () => {
      const by = one();
      const r = form() === 'one' ? [one()] : [term(rng.int(1, 6), 'x'), term(n(), rng.one(['', 'y']))];
      const all = times([by], r);
      return { ask: `${r.length > 1 ? `(${show(all)})` : show(all)} ÷ ${show([by])} = [[${show(r)}]]` };
    },
  };
});

export const identities = topic('identities', (ctx, rng) => {
  const form = rounds(rng, ctx.many('forms'));
  const hard = ctx.one('terms') === 'any';
  return {
    identExpand: () => {
      const f = form();
      const x = term(hard ? rng.int(2, 5) : 1, 'x');
      const second = term(rng.int(1, 12), hard && rng.next() < 0.5 ? 'y' : '');
      const other = { ...second, n: -second.n };
      if (f === 'ab') {
        const [a, b] = [rng.int(1, 12) * (rng.next() < 0.3 ? -1 : 1), rng.int(1, 12) * (rng.next() < 0.3 ? -1 : 1)];
        return Math.abs(a) === Math.abs(b) ? undefined : { ask: `(${show([x, term(a)])})(${show([x, term(b)])}) = [[${show(times([x, term(a)], [x, term(b)]))}]]` };
      }
      const [p, q]: [Poly, Poly] = f === 'plus' ? [[x, second], [x, second]] : f === 'minus' ? [[x, other], [x, other]] : [[x, second], [x, other]];
      return { ask: `${f === 'both' ? `(${show(p)})(${show(q)})` : `(${show(p)})^2`} = [[${show(times(p, q))}]]` };
    },
    identNumber: () => {
      const f = form();
      const [ten, by] = [rng.one([50, 100, 100, 200]), rng.int(1, 5)];
      if (f === 'both') return { ask: `${ten + by} × ${ten - by} = (${ten} + [${by}])(${ten} - [${by}]) = [h:${ten * ten - by * by}]` };
      if (f === 'ab') { const c = rng.int(1, 9); return c === by ? undefined : { ask: `${ten + by} × ${ten + c} = (${ten} + [${by}])(${ten} + [${c}]) = [h:${(ten + by) * (ten + c)}]` }; }
      const s = f === 'plus' ? 1 : -1;
      return { ask: `${ten + s * by}^2 = (${ten} ${s > 0 ? '+' : '-'} [${by}])^2 = [g:${(ten + s * by) ** 2}]` };
    },
  };
});

export const factorising = topic('factorising', (ctx, rng) => {
  const form = rounds(rng, ctx.many('forms'));
  const n = () => rng.int(1, 9) * (rng.next() < 0.35 ? -1 : 1);
  return {
    factorOut: () => {
      const f = form();
      if (f === 'common') {
        const out = term(rng.int(2, 9), rng.one(['', '', 'x', 'y', 'xy']));
        const inside = [term(rng.int(1, 6), 'x'), term(n(), rng.one(['', 'y']))];
        // Nothing more may come out of the bracket.
        return hcf(inside.map((t) => Math.abs(t.n))) > 1 ? undefined : { ask: `${show(times([out], inside))} = [[${show([out])}(${show(inside)})]]` };
      }
      const a = rng.int(1, f === 'squares' ? 5 : 3);
      const b = rng.int(2, 12);
      if (hcf([a, b]) > 1) return undefined;
      const [p, m]: [Poly, Poly] = [[term(a, 'x'), term(b)], [term(a, 'x'), term(-b)]];
      if (f === 'squares') return { ask: `${show(times(p, m))} = [[(${show(p)})(${show(m)})]]` };
      if (f === 'perfect') { const q = rng.next() < 0.5 ? p : m; return { ask: `${show(times(q, q))} = [[(${show(q)})^2]]` }; }
      const [c, d] = [n(), n()].sort((x, y) => y - x);
      if (c === d || c === -d) return undefined;
      const [q, r]: [Poly, Poly] = [[term(1, 'x'), term(c)], [term(1, 'x'), term(d)]];
      return { ask: `${show(times(q, r))} = [[(${show(q)})(${show(r)})]]` };
    },
  };
});

export const equations = topic('equations', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const form = rounds(rng, ctx.many('forms'));
  const below = ctx.one('sign') === 'any';
  const lin = (a: number, b: number) => show([term(a, 'x'), term(b)].filter((t) => t.n));
  const make: Record<string, (x: number) => string | undefined> = {
    bracket: (x) => { const [a, b, c] = [rng.int(2, 9), rng.int(1, 4), rng.int(1, 9) * (rng.next() < 0.4 ? -1 : 1)]; return `${a}(${lin(b, c)}) = ${a * (b * x + c)}`; },
    double: (x) => {
      const [a, b, c, d] = [rng.int(2, 9), rng.int(2, 9), rng.int(1, 9) * (rng.next() < 0.4 ? -1 : 1), 0];
      const e = (a * (x + c)) / b - x + d;
      return a !== b && Number.isInteger(e) && e && Math.abs(e) < 40 ? `${a}(${lin(1, c)}) = ${b}(${lin(1, e)})` : undefined;
    },
    fraction: (x) => { const [a, b] = [rng.int(2, 9), rng.int(1, 9) * (rng.next() < 0.4 ? -1 : 1)]; return x % a ? undefined : `{x|${a}} ${b < 0 ? '-' : '+'} ${Math.abs(b)} = ${x / a + b}`; },
    pair: (x) => { const [a, b, s] = [rng.int(2, 8), rng.int(2, 8), rng.next() < 0.6 ? 1 : -1]; const r = x / a + (s * x) / b; return a < b && Number.isInteger(r) && r ? `{x|${a}} ${s > 0 ? '+' : '-'} {x|${b}} = ${r}` : undefined; },
    cross: (x) => {
      const [a, b, c, d] = [rng.int(1, 5), rng.int(-9, 9), rng.int(1, 4), rng.int(-9, 9)];
      const [top, parts] = [a * x + b, c * x + d];
      if (!b || !d || parts < 2 || top < 1 || a * d === b * c) return undefined;
      const by = hcf([top, parts]);
      return by === parts || by === 1 ? undefined : `{${lin(a, b)}|${lin(c, d)}} = {${top / by}|${parts / by}}`;
    },
  };
  return {
    solveMore: () => {
      const x = rng.int(lo, hi) * (below && rng.next() < 0.4 ? -1 : 1);
      const left = make[form()](x);
      return left ? { key: left, ask: `${left}\nx = [w:${x}]`, answer: `x = [${x}]`, how: left } : undefined;
    },
  };
});

export const expressionViews = askedViews({
  stacked: ['exprWrite', 'exprValue', 'coefPick', 'likeTerms', 'exprSum', 'exprTimes', 'exprDivide', 'identExpand', 'identNumber', 'factorOut', 'solveMore'],
});
