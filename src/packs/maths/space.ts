// Area of slanting shapes and circles, volume, and surface area.
import type { Ctx } from '../../core/types.ts';
import { askedViews, topic } from './asked.ts';
import type { Point } from './geometry.ts';
import { rounds } from './numbers.ts';

export const slanted = topic('slanted', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const next = rounds(rng, ctx.many('shapes'));
  const n = () => rng.int(lo, hi);
  return {
    areaSlanted: () => {
      const shape = next();
      const [a, b, h] = [n(), n(), n()];
      if (shape === 'parallelogram') {
        // Not so thin or so tall that the lengths do not fit beside it.
        if (h > a * 0.8 || h < a * 0.35) return undefined;
        const lean = h * 0.5;
        return { draw: { is: 'polygon', points: [[0, h], [a, h], [a + lean, 0], [lean, 0]] as Point[], sides: [`${a}`], extra: [{ from: [lean, 0], to: [lean, h], label: `${h}` }] }, ask: `[h:${a * h}] वर्ग सेमी`, how: `(${a} × ${h})` };
      }
      if (shape === 'trapezium') {
        const area = ((a + b) * h) / 2;
        if (b >= a * 0.8 || b < a * 0.3 || h > a * 0.7 || h < a * 0.3 || !Number.isInteger(area)) return undefined;
        const l = (a - b) * 0.35;
        return { draw: { is: 'polygon', points: [[0, h], [a, h], [l + b, 0], [l, 0]] as Point[], sides: [`${a}`, undefined, `${b}`], extra: [{ from: [l, 0], to: [l, h], label: `${h}` }] }, ask: `[h:${area}] वर्ग सेमी`, how: `((${a} + ${b}) × ${h} ÷ 2)` };
      }
      const [p, q] = [Math.max(a, b), Math.min(a, b)];
      if ((p * q) % 2 || q < p * 0.4 || p === q) return undefined;
      return { draw: { is: 'polygon', points: [[0, q / 2], [p / 2, 0], [p, q / 2], [p / 2, q]] as Point[], ticks: [1, 1, 1, 1], extra: [{ from: [0, q / 2], to: [p, q / 2] }, { from: [p / 2, 0], to: [p / 2, q] }] }, say: `विकर्ण ${p} सेमी और ${q} सेमी`, ask: `[h:${(p * q) / 2}] वर्ग सेमी`, how: `(${p} × ${q} ÷ 2)` };
    },
  };
});

/** Sizes that come out evenly with 22/7, or as short decimals with 3.14. */
const pies = (ctx: Ctx) => {
  const easy = ctx.one('pi') === '22/7';
  const neat = (n: number) => Math.round(n * 100) / 100;
  return { radii: easy ? [7, 14, 21, 28, 35, 42] : [1, 2, 3, 4, 5, 6, 8, 10, 20, 30], round: (n: number) => (easy ? (n * 22) / 7 : neat((n * 314) / 100)), name: easy ? '(π = 22/7)' : '(π = 3.14)' };
};
export const circles = topic('circles', (ctx, rng) => {
  const { radii, round, name } = pies(ctx);
  const next = rounds(rng, radii.flatMap((r) => ctx.many('given').map((line) => ({ r, line: line as 'radius' | 'diameter' }))));
  const drawn = () => { const { r, line } = next(); return { r, draw: { is: 'circle' as const, line, label: `${line === 'radius' ? r : 2 * r}` } }; };
  return {
    rimCircle: () => { const { r, draw } = drawn(); return { draw, ask: `[h:${round(2 * r)}] सेमी`, how: `(2 × π × ${r}) ${name}` }; },
    areaCircle: () => { const { r, draw } = drawn(); return { draw, ask: `[h:${round(r * r)}] वर्ग सेमी`, how: `(π × ${r} × ${r}) ${name}` }; },
  };
});

export const volumes = topic('volumes', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const box = rounds(rng, [false, false, true]);
  const { radii, round, name } = pies(ctx);
  return {
    cubesCount: () => { const size: [number, number, number] = [rng.int(2, 5), rng.int(2, 4), rng.int(1, 4)]; return { draw: { is: 'cubes', size }, ask: `[${size.reduce((a, b) => a * b)}] घन`, how: `(${size.join(' × ')})` }; },
    volumeBox: () => { const d = sizes(rng.int, lo, hi, box()); return d && { draw: boxed(d), ask: `[g:${d[0] * d[1] * d[2]}] घन सेमी`, how: `(${d.join(' × ')})` }; },
    volumeCan: () => { const [r, h] = [rng.one(radii.slice(0, 4)), rng.int(2, 20)]; return h > 4 * r || h * 4 < r ? undefined : { draw: { is: 'can', r, h, labels: [`${r}`, `${h}`] }, ask: `[g:${round(r * r * h)}] घन सेमी`, how: `(π × ${r} × ${r} × ${h}) ${name}` }; },
  };
});
/** Length, breadth and height, none of them so small beside another that it cannot be drawn. */
function sizes(int: (lo: number, hi: number) => number, lo: number, hi: number, cube: boolean): [number, number, number] | undefined {
  const l = int(lo, hi);
  const d: [number, number, number] = cube ? [l, l, l] : [l, int(lo, hi), int(lo, hi)];
  return !cube && (d[0] < d[1] || new Set(d).size < 2 || Math.max(...d) > 4 * Math.min(...d)) ? undefined : d;
}
const boxed = (size: [number, number, number]) => ({ is: 'box' as const, size, labels: size.map(String) });

export const surfaces = topic('surfaces', (ctx, rng) => {
  const [lo, hi] = ctx.range('num');
  const cube = rounds(rng, [false, false, true]);
  const { radii, round, name } = pies(ctx);
  const part = rounds(rng, ctx.many('part'));
  const SAY: Record<string, string> = { all: 'पूरा', side: 'चारों ओर का' };
  return {
    surfaceBox: () => {
      const d = sizes(rng.int, lo, hi, cube());
      if (!d) return undefined;
      const [[l, b, h], p] = [d, part()];
      return { draw: boxed(d), ask: `${SAY[p]}: [h:${p === 'all' ? 2 * (l * b + b * h + h * l) : 2 * h * (l + b)}] वर्ग सेमी`, how: p === 'all' ? `(2 × (${l * b} + ${b * h} + ${h * l}))` : `(2 × ${h} × (${l} + ${b}))` };
    },
    surfaceCan: () => {
      const [r, h, p] = [rng.one(radii.slice(0, 4)), rng.int(2, 20), part()];
      if (h > 4 * r || h * 4 < r) return undefined;
      return { draw: { is: 'can', r, h, labels: [`${r}`, `${h}`] }, ask: `${SAY[p]}: [h:${round(2 * r * (p === 'all' ? r + h : h))}] वर्ग सेमी`, how: p === 'all' ? `(2 × π × ${r} × (${r} + ${h})) ${name}` : `(2 × π × ${r} × ${h}) ${name}` };
    },
  };
});

export const spaceViews = askedViews({ stacked: ['areaSlanted', 'cubesCount', 'volumeBox', 'volumeCan', 'surfaceBox', 'surfaceCan'], beside: ['rimCircle', 'areaCircle'] });
