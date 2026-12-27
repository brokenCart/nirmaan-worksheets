// Squares, cubes, roots and powers.
import { comma } from '../../sheet/parts.ts';
import { askedViews, someOf, topic, type Makers } from './asked.ts';
import { range } from './facts.ts';
import { primesOf } from './more-numbers.ts';
import { rounds } from './numbers.ts';

/** Numbers, their squares or cubes, and back again. */
const raised = (power: 2 | 3) => topic(`raised${power}`, (ctx, rng): Makers => {
  const [lo, hi] = ctx.range('num');
  const next = rounds(rng, range(lo, hi));
  const root = power === 2 ? '√' : '∛';
  // 13² = 169 gives away the root of 169, so both have the same key.
  const up = () => { const n = next(); return { key: `${n}`, ask: `${n}^${power} = [h:${n ** power}]` }; };
  const down = () => { const n = next(); return { key: `${n}`, ask: `${root}{${n ** power}} = [w:${n}]` }; };
  const pick = () => {
    const from = rng.int(lo, Math.max(lo, hi - 5));
    const near = range(from, Math.max(from + 5, 6)).filter((n) => n > 1).map((n) => n ** power);
    // The wrong ones are close by, so that they have to be worked out.
    const made = someOf(rng, near.map(String), near.map((n) => String(n + rng.one([-3, -2, 2, 3, 6]))).filter((n) => Number.isInteger(Number(n)) && !near.includes(Number(n)) && !range(1, 60).some((k) => k ** power === Number(n))), 5);
    return made && { ...made, key: `p${[...made.choices].sort()}` };
  };
  return power === 2 ? {
    squareOf: up, rootOf: down, squarePick: pick,
    rootBetween: () => { const n = next(); const x = rng.int(n * n + 1, (n + 1) ** 2 - 1); return { key: `b${n}`, ask: `[${n}] < √{${x}} < [${n + 1}]` }; },
  } : { cubeOf: up, cubeRootOf: down, cubePick: pick };
});
export const squares = raised(2);
export const cubes = raised(3);

export const roots = topic('roots', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const next = rounds(rng, range(lo, hi));
  const rich = rounds(rng, range(lo, hi).filter((n) => primesOf(n).length > 1 && primesOf(n).length < 6));
  return {
    rootFactors: () => { const n = rich(); return n ? { key: `${n}`, ask: `${n * n} = [[${primesOf(n * n).join(' × ')}]]\n√{${n * n}} = [[${primesOf(n).join(' × ')}]]\n√{${n * n}} = [w:${n}]` } : undefined; },
    rootLong: () => { const n = next(); return { key: `${n}`, ask: `√{${n * n}} = [w:${n}]` }; },
    rootPoint: () => { const n = next(); return n % 10 ? { key: `${n}`, ask: `√{${(n * n / 100).toFixed(2)}} = [w:${n / 10}]` } : undefined; },
    rootFrac: () => { const [a, b] = [rng.int(2, 15), rng.int(3, 20)]; return a < b && range(2, a).every((d) => a % d || b % d) ? { ask: `√{{${a * a}|${b * b}}} = {[${a}]|[${b}]}` } : undefined; },
  };
});

export const powers = topic('powers', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const law = rounds(rng, ctx.many('laws'));
  const n = () => rng.int(lo, hi);
  const at = (max: number) => rng.int(2, max);
  const laws: Record<string, () => string | undefined> = {
    times: () => { const [a, p, q] = [n(), at(9), at(9)]; return `${a}^${p} × ${a}^${q} = ${a}^{[${p + q}]}`; },
    over: () => { const [a, p, q] = [n(), at(12), at(9)]; return p > q ? `${a}^{${p}} ÷ ${a}^${q} = ${a}^{[${p - q}]}` : undefined; },
    power: () => { const [a, p, q] = [n(), at(6), at(5)]; return `(${a}^${p})^${q} = ${a}^{[${p * q}]}`; },
    same: () => { const [a, b, p] = [rng.int(2, 9), rng.int(2, 9), at(7)]; return a === b ? undefined : `${a}^${p} × ${b}^${p} = [${a * b}]^${p}`; },
    zero: () => { const [a, b] = [rng.int(2, 30), rng.int(2, 9)]; return rng.next() < 0.5 ? `${a}^0 = [1]` : `${a}^0 + ${b}^0 = [2]`; },
  };
  return {
    powWrite: () => { const [a, p] = [n(), at(6)]; return { key: `w${a}^${p}`, ask: `${Array(p).fill(a).join(' × ')} = ${a}^{[${p}]}` }; },
    powValue: () => { const [a, p] = [n(), rng.int(2, 10)]; return a ** p > 10000 ? undefined : { key: `v${a}^${p}`, ask: `${a}^{${p}} = [h:${a ** p}]` }; },
    powBigger: () => {
      const [a, b] = [[n(), at(6)], [n(), at(6)]];
      const [x, y] = [a[0] ** a[1], b[0] ** b[1]];
      return Math.max(x, y) > 2000 || (a[0] === b[0] && a[1] === b[1]) ? undefined : { ask: `${a[0]}^${a[1]} ~${x === y ? '=' : x < y ? '<' : '>'} ${b[0]}^${b[1]}`, how: `(${x}, ${y})` };
    },
    powLaws: () => { const ask = laws[law()](); return ask ? { ask } : undefined; },
  };
});

/** 4.5 × 10⁷ written out, with commas when it is big. */
const longhand = (digits: number, power: number) => {
  const text = String(digits);
  // The point goes after the first digit, then moves by the power. Done on the digits, as 0.1 + 0.2 is not 0.3 to a computer.
  const at = 1 + power;
  return at >= text.length ? comma(text + '0'.repeat(at - text.length)) : `0.${'0'.repeat(-at)}${text}`;
};
export const tinyPowers = topic('tinyPowers', (ctx, rng) => {
  const size = rounds(rng, ctx.many('size'));
  const way = rounds(rng, ['value', 'flip', 'times', 'over']);
  const drawn = () => {
    const digits = rng.int(11, 999);
    if (digits % 10 === 0) return undefined;
    const power = size() === 'big' ? rng.int(4, 9) : -rng.int(3, 7);
    const front = `${String(digits)[0]}.${String(digits).slice(1)}`;
    return { key: `${digits}e${power}`, out: longhand(digits, power), front, power };
  };
  return {
    powBelow: () => {
      const [a, p, q] = [rng.int(2, 10), rng.int(1, 5), rng.int(2, 7)];
      const ask = {
        value: () => (a ** p > 1000 ? '' : `${a}^{-${p}} = {1|[w:${a ** p}]}`),
        flip: () => `{1|${a}^${q}} = ${a}^{[-${q}]}`,
        times: () => (p === q ? '' : `${a}^{-${p}} × ${a}^${q} = ${a}^{[${q - p}]}`),
        over: () => `${a}^${p} ÷ ${a}^{${p + q}} = ${a}^{[-${q}]}`,
      }[way()]!();
      return ask ? { ask } : undefined;
    },
    sciWrite: () => { const d = drawn(); return d && { key: d.key, ask: `${d.out} = [h:${d.front}] × 10^{[${d.power}]}` }; },
    sciRead: () => { const d = drawn(); return d && { key: d.key, ask: `${d.front} × 10^{${d.power}} = [[${d.out}]]` }; },
  };
});

export const powerViews = askedViews({
  stacked: ['squareOf', 'rootOf', 'rootBetween', 'cubeOf', 'cubeRootOf', 'rootFactors', 'rootLong', 'rootPoint', 'rootFrac', 'powWrite', 'powValue', 'powBigger', 'powLaws', 'powBelow', 'sciWrite', 'sciRead'],
  row: ['squarePick', 'cubePick'],
});
