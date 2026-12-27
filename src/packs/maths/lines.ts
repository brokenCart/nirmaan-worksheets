// Lines, circles, angles, triangles, polygons, symmetry, solids and drawing with a compass.
import type { Rng } from '../../core/rng.ts';
import type { Ctx, Stream } from '../../core/types.ts';
import { askedViews, topic, type Asked } from './asked.ts';
import { range } from './facts.ts';
import { NET_WAYS, OUTLINES, polar, roomy, type Polygon } from './figures.ts';
import type { Point } from './geometry.ts';
import { rounds } from './numbers.ts';
import { withProblems, yesNo } from './rates.ts';
import list from './shapes.json';
import facts from './statements.json';

/** Two wrong names beside the right one. "also" has names that would be right too, so they are left out. */
function nameOf(rng: Rng, what: string, id: string, also: string[] = []): Partial<Asked> {
  const it = list.find((s) => s.what === what && s.id === id)!;
  const wrong = rng.shuffle(list.filter((s) => s.what === what && s.id !== id && !also.includes(s.id))).slice(0, 2);
  return { choices: rng.shuffle([it, ...wrong]).map((s) => s.hi), right: [it.hi], how: it.en, reviewed: it.reviewed && wrong.every((s) => s.reviewed) };
}
const idsOf = (what: string) => list.filter((s) => s.what === what).map((s) => s.id);
/** Every one of these once, then again drawn another way. */
const waysOf = (rng: Rng, ids: string[], ways = 3) => { const all = range(0, ways - 1).flatMap((turn) => rng.shuffle(ids).map((id) => ({ id, turn }))); return () => all.shift(); };

export const lineNames = topic('lineNames', (_, rng) => {
  const [lines, parts] = [waysOf(rng, idsOf('line')), waysOf(rng, idsOf('round'))];
  // Lines that meet at a right angle do cross.
  const also: Record<string, string[]> = { perpendicular: ['crossing'], crossing: [], diameter: ['chord'] };
  return {
    lineName: () => { const x = lines(); return x && { draw: { is: 'strokes', ...x }, ...nameOf(rng, 'line', x.id, also[x.id]) }; },
    circlePart: () => { const x = parts(); return x && { draw: { is: 'circlePart', ...x }, ...nameOf(rng, 'round', x.id, also[x.id]) }; },
    radiusTwice: () => { const r = rng.int(2, 50); return { key: `r${r}`, ask: rng.next() < 0.5 ? `त्रिज्या = ${r} सेमी, व्यास = [w:${2 * r}] सेमी` : `व्यास = ${2 * r} सेमी, त्रिज्या = [w:${r}] सेमी` }; },
  };
});

/** Corners of a triangle with these angles at its first two, lying on the side between them. */
const withAngles = (a: number, b: number, side = 10): Point[] => {
  const c = 180 - a - b;
  const [x, y] = polar(a, (side * Math.sin((b * Math.PI) / 180)) / Math.sin((c * Math.PI) / 180));
  return [[0, 0], [side, 0], [x, y]];
};
/** And with these sides: the first is the one it lies on. */
const withSides = (a: number, b: number, c: number): Point[] => { const x = (a * a + c * c - b * b) / (2 * a); return [[0, 0], [a, 0], [x, -Math.sqrt(c * c - x * x)]]; };
const turned = (points: Point[], degrees: number): Point[] => points.map(([x, y]) => { const [c, s] = polar(degrees); return [x * c + y * s * -1, x * s + y * c]; });
const flipped = (points: Point[]): Point[] => points.map(([x, y]) => [-x, y]);
const steps = (ctx: Ctx) => Number(ctx.one('step'));
/** Angles of a triangle, none too thin to write in. */
function three(rng: Rng, step: number): [number, number, number] | undefined {
  const [a, b] = [step * rng.int(Math.ceil(32 / step), Math.floor(110 / step)), step * rng.int(Math.ceil(32 / step), Math.floor(110 / step))];
  const c = 180 - a - b;
  return c >= 32 && roomy(withAngles(a, b), 60, 42) ? [a, b, c] : undefined;
}

const QUADS: Record<string, { points: Point[]; ticks: number[]; right?: number[] }> = {
  square: { points: [[0, 0], [10, 0], [10, 10], [0, 10]], ticks: [1, 1, 1, 1], right: [0, 1, 2, 3] },
  rectangle: { points: [[0, 0], [17, 0], [17, 9], [0, 9]], ticks: [2, 1, 2, 1], right: [0, 1, 2, 3] },
  parallelogram: { points: [[4, 0], [19, 0], [15, 9], [0, 9]], ticks: [2, 1, 2, 1] },
  rhombus: { points: [[0, 6], [9, 0], [18, 6], [9, 12]], ticks: [1, 1, 1, 1] },
  trapezium: { points: [[4, 0], [12, 0], [18, 9], [0, 9]], ticks: [0, 0, 0, 0] },
  kite: { points: [[7, 0], [14, 6], [7, 18], [0, 6]], ticks: [1, 2, 2, 1] },
};
export const shapeKinds = topic('shapeKinds', (_, rng) => {
  const [sides, angles, quads] = [rounds(rng, idsOf('sides')), rounds(rng, idsOf('corners')), waysOf(rng, Object.keys(QUADS))];
  const statements = rng.shuffle(facts.shapes);
  const cm = (nums: number[]) => nums.map((n) => `${n}`);
  return {
    triSides: () => {
      const [id, a] = [sides(), rng.int(4, 12)];
      const [b, c] = id === 'equilateral' ? [a, a] : id === 'isosceles' ? Array(2).fill(rng.int(4, 14)) : [rng.int(4, 14), rng.int(4, 14)];
      if (id !== 'equilateral' && new Set([a, b, c]).size !== (id === 'isosceles' ? 2 : 3)) return undefined;
      const longest = Math.max(a, b, c);
      if (a + b + c < 2.3 * longest) return undefined;
      return { key: `s${[a, b, c].sort()}`, draw: { is: 'polygon', w: 60, h: 42, points: withSides(a, b, c), sides: cm([a, b, c]) }, ...nameOf(rng, 'sides', id) };
    },
    triAngles: () => {
      const [id, t] = [angles(), three(rng, 5)];
      if (!t || (Math.max(...t) < 90 ? 'acuteTri' : Math.max(...t) === 90 ? 'rightTri' : 'obtuseTri') !== id) return undefined;
      return { key: `a${[...t].sort()}`, draw: { is: 'polygon', w: 60, h: 42, points: withAngles(t[0], t[1]), angles: t.map((n) => `${n}°`) }, ...nameOf(rng, 'corners', id) };
    },
    quadName: () => {
      const x = quads();
      if (!x) return undefined;
      const { points, ticks, right } = QUADS[x.id];
      return { key: `q${x.id}${x.turn}`, draw: { is: 'polygon', w: 60, h: 40, points: turned(points, [0, 15, -25][x.turn]), ticks, right }, ...nameOf(rng, 'quad', x.id) };
    },
    shapeFact: () => { const s = statements.pop(); return s && { key: s.text, say: s.text, choices: ['सही', 'गलत'], right: [s.right ? 'सही' : 'गलत'], reviewed: s.reviewed }; },
  };
});

const deg = (n: number) => `${n}°`;
export const anglePairs = topic('anglePairs', (ctx, rng) => {
  const step = steps(ctx);
  const some = (lo: number, hi: number) => step * rng.int(Math.ceil(lo / step), Math.floor(hi / step));
  const sums = rounds(rng, [90, 180]);
  return {
    anglePair: () => { const all = sums(); const a = some(8, all - 8); return { ask: `${a}° का ${all === 90 ? 'पूरक' : 'संपूरक'} कोण = [${all - a}]°`, how: `(${all}° - ${a}°)` }; },
    angleLine: () => {
      const many = rng.int(2, 3);
      const parts = many === 2 ? [some(35, 145)] : [some(32, 90), some(32, 90)];
      const last = 180 - parts.reduce((a, b) => a + b);
      if (last < 32) return undefined;
      const all = rng.shuffle([...parts, last]);
      const gap = rng.int(0, all.length - 1);
      const at = all.reduce((sum: number[], n) => [...sum, sum[sum.length - 1] + n], [0]);
      return { draw: { is: 'rays', at, labels: all.map((n, k) => (k === gap ? 'x' : deg(n))) }, ask: `x = [${all[gap]}]°`, how: `(180° - ${all.filter((_, k) => k !== gap).map(deg).join(' - ')})` };
    },
    angleCross: () => {
      const [a, turn] = [some(40, 140), rng.int(0, 35)];
      const [k, order] = [rng.int(0, 3), rng.shuffle(['x', 'y'])];
      if (a === 90) return undefined;
      const size = (n: number) => (n % 2 ? 180 - a : a);
      const labels = ['', '', '', ''];
      labels[k] = deg(size(k));
      labels[(k + 1) % 4] = order[0];
      labels[(k + 2) % 4] = order[1];
      const [x, y] = ['x', 'y'].map((l) => size(labels.indexOf(l)));
      return { draw: { is: 'rays', closed: true, at: [turn, turn + a, turn + 180, turn + 180 + a], labels }, ask: `x = [w:${x}]°  y = [w:${y}]°` };
    },
    anglePoint: () => {
      const parts = range(1, rng.int(2, 3)).map(() => some(40, 150));
      const last = 360 - parts.reduce((a, b) => a + b);
      if (last < 40 || last > 170) return undefined;
      const all = rng.shuffle([...parts, last]);
      const [gap, turn] = [rng.int(0, all.length - 1), rng.int(0, 40)];
      const at = all.slice(0, -1).reduce((sum: number[], n) => [...sum, sum[sum.length - 1] + n], [turn]);
      return { draw: { is: 'rays', closed: true, at, labels: all.map((n, k) => (k === gap ? 'x' : deg(n))) }, ask: `x = [w:${all[gap]}]°`, how: `(360° - ${all.filter((_, k) => k !== gap).map(deg).join(' - ')})` };
    },
  };
});

export const parallels = topic('parallels', (ctx, rng) => {
  const step = steps(ctx);
  return {
    angleParallel: () => {
      const a = step * rng.int(Math.ceil(50 / step), Math.floor(130 / step));
      if (a === 90) return undefined;
      const size = (k: number) => (k % 2 ? 180 - a : a);
      // One angle is given at one line, and the other is asked for at the other line.
      const [given, asked] = rng.shuffle([rng.int(0, 3), rng.int(4, 7)]);
      return { draw: { is: 'parallel', angle: a, labels: { [given]: deg(size(given)), [asked]: 'x' } }, ask: `x = [w:${size(asked)}]°`, how: size(asked) === size(given) ? '(equal angles)' : `(180° - ${size(given)}°)` };
    },
  };
});

export const triangles = topic('triangles', (ctx, rng) => {
  const step = steps(ctx);
  return {
    triThird: () => {
      const t = three(rng, step);
      if (!t) return undefined;
      const gap = rng.int(0, 2);
      return { key: `t${t}`, draw: { is: 'polygon', h: 46, points: withAngles(t[0], t[1]), angles: t.map((n, k) => (k === gap ? 'x' : deg(n))) }, ask: `x = [w:${t[gap]}]°`, how: `(180° - ${t.filter((_, k) => k !== gap).map(deg).join(' - ')})` };
    },
    triEqual: () => {
      const base = step * rng.int(Math.ceil(35 / step), Math.floor(72 / step));
      const top = 180 - 2 * base;
      const byTop = rng.next() < 0.5;
      if (base === top) return undefined;
      const angles = byTop ? ['x', undefined, deg(top)] : [deg(base), undefined, 'x'];
      return { key: `e${base}`, draw: { is: 'polygon', h: 46, points: withAngles(base, base), angles, ticks: [0, 1, 1] }, ask: `x = [w:${byTop ? base : top}]°`, how: byTop ? `((180° - ${top}°) ÷ 2)` : `(180° - 2 × ${base}°)` };
    },
    triOuter: () => {
      const t = three(rng, step);
      if (!t) return undefined;
      const outer = t[0] + t[2];
      const points = withAngles(t[0], t[1], 8);
      const far: Point = [12, 0];
      const askOuter = rng.next() < 0.6;
      // The outer angle belongs to a thin second triangle, whose far side is not drawn.
      return { key: `o${t}`, draw: { is: 'polygon', h: 46, points, angles: [askOuter ? deg(t[0]) : 'x', undefined, deg(t[2])], extra: [{ from: points[1], to: far, solid: true }], outer: { at: 1, label: askOuter ? 'x' : deg(outer) } }, ask: `x = [w:${askOuter ? outer : t[0]}]°`, how: askOuter ? `(${t[0]}° + ${t[2]}°)` : `(${outer}° - ${t[2]}°)` };
    },
  };
});

export const polygons = topic('polygons', (ctx, rng) => {
  const step = steps(ctx);
  const sides = rounds(rng, range(5, 20));
  const regular = rounds(rng, [5, 6, 8, 9, 10, 12, 15, 18, 20]);
  return {
    quadAngle: () => {
      const [a, b, c] = [0, 0, 0].map(() => step * rng.int(Math.ceil(55 / step), Math.floor(135 / step)));
      const d = 360 - a - b - c;
      if (d < 50 || d > 145) return undefined;
      // The first side lies flat, then each arm goes up at its angle until they are cut by the last side.
      const left = polar(a, rng.int(7, 10));
      const way = polar(180 - b);
      const last = polar(a + d + 180);
      const cut = last[0] * way[1] - last[1] * way[0];
      const t = ((10 - left[0]) * last[1] * -1 + (0 - left[1]) * last[0]) / -cut;
      const right: Point = [10 + way[0] * t, way[1] * t];
      const back = Math.hypot(right[0] - left[0], right[1] - left[1]);
      const onward = (right[0] - left[0]) * last[0] + (right[1] - left[1]) * last[1];
      if (!(t > 4) || t > 15 || onward < 4 || back > 16) return undefined;
      const all = [a, b, c, d];
      if (!roomy([[0, 0], [10, 0], right, left], 74, 48)) return undefined;
      const gap = rng.int(0, 3);
      return { key: `q${all}`, draw: { is: 'polygon', h: 48, points: [[0, 0], [10, 0], right, left], angles: all.map((n, k) => (k === gap ? 'x' : deg(n))) }, ask: `x = [w:${all[gap]}]°`, how: `(360° - ${all.filter((_, k) => k !== gap).map(deg).join(' - ')})` };
    },
    paraAngle: () => {
      const a = step * rng.int(Math.ceil(50 / step), Math.floor(130 / step));
      if (a === 90) return undefined;
      const arm = polar(a, 7);
      const gap = rng.int(0, 3);
      const others = rng.shuffle(range(0, 3).filter((k) => k !== gap));
      const size = (k: number) => (k % 2 ? 180 - a : a);
      const angles = range(0, 3).map((k) => (k === gap ? deg(size(k)) : k === others[0] ? 'x' : k === others[1] ? 'y' : undefined));
      return { key: `p${a}${gap}`, draw: { is: 'polygon', h: 42, points: [[0, 0], [13, 0], [13 + arm[0], arm[1]], arm], angles }, ask: `x = [w:${size(others[0])}]°  y = [w:${size(others[1])}]°` };
    },
    polySum: () => { const n = sides(); return { ask: `${n} भुजाओं के सब कोणों का जोड़ = [h:${(n - 2) * 180}]°`, how: `(${n - 2} × 180°)` }; },
    polyEach: () => { const n = regular(); return rng.next() < 0.5 ? { key: `r${n}`, ask: `${n} बराबर भुजाएँ: हर कोण = [w:${180 - 360 / n}]°`, how: `(180° - 360° ÷ ${n})` } : { key: `r${n}`, ask: `हर बाहरी कोण ${360 / n}°: भुजाएँ = [${n}]`, how: `(360° ÷ ${360 / n}°)` }; },
  };
});

const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41], [12, 35, 37]];
export const rightTriangles = topic('rightTriangles', (ctx, rng) => {
  const max = Number(ctx.one('max'));
  const all = TRIPLES.flatMap((t) => range(1, 20).map((k) => t.map((n) => n * k))).filter((t) => t[2] <= max);
  const next = rounds(rng, all);
  const good = rounds(rng, [true, false]);
  return withProblems(ctx, ['pythagoras'], {
    pythagFind: () => {
      const t = next();
      const [a, b] = rng.shuffle(t.slice(0, 2));
      // Too thin to draw with its lengths beside it.
      if (Math.min(a, b) / Math.max(a, b) < 0.25) return undefined;
      const [sides, gap] = [[a, t[2], b], rng.int(0, 2)];
      const flat = Math.max(a, b);
      const points: Point[] = [[0, 0], [a, 0], [0, -b]];
      return { key: `f${t}:${sides[gap]}`, draw: { is: 'polygon', h: flat === b ? 48 : 40, points: rng.next() < 0.5 ? points : flipped(points), right: [0], sides: sides.map((n, k) => (k === gap ? 'x' : String(n))) }, ask: `x = [w:${sides[gap]}]`, how: gap === 1 ? `= √{${a}^2 + ${b}^2}` : `= √{${t[2]}^2 - ${gap ? a : b}^2}` };
    },
    pythagPick: () => {
      const [a, b, c] = next();
      const long = c + (good() ? 0 : rng.one([-1, 1, 2]));
      return long > b ? { ask: `${a}, ${b}, ${long}`, ...yesNo(long === c), how: `${a}^2 + ${b}^2 = ${a * a + b * b}, ${long}^2 = ${long * long}` } : undefined;
    },
  });
});

const RULES = ['SSS', 'SAS', 'ASA', 'RHS'];
export const congruent = topic('congruent', (_, rng) => {
  const rule = rounds(rng, RULES);
  return {
    congruentRule: () => {
      const right = rule();
      const [a, b] = right === 'RHS' ? [90, rng.int(35, 55)] : [rng.int(40, 80), rng.int(40, 80)];
      if (right !== 'RHS' && [a, b, 180 - a - b].some((n) => n > 84 || n < 38)) return undefined;
      // The first two corners are at the ends of the first side.
      const marks: Omit<Polygon, 'points'> = { SSS: { ticks: [1, 2, 3] }, SAS: { ticks: [1, 0, 2], arcs: [1, 0, 0] }, ASA: { ticks: [1, 0, 0], arcs: [1, 2, 0] }, RHS: { ticks: [1, 2, 0], right: [0] } }[right]!;
      const points = withAngles(a, b);
      const turn = rng.one([25, 50, 160, 200, 310]);
      const other = turned(rng.next() < 0.5 ? points : flipped(points), turn);
      return { key: `${right}${a}${b}`, draw: { is: 'twins', pair: [{ points, ...marks }, { points: other, ...marks }] }, choices: RULES, right: [right] };
    },
  };
});

const same = (a: Point[], b: Point[]) => a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01));
/** Flipped over a line through the middle at this many degrees. */
export const mirrored = (points: Point[], degrees: number): Point[] => { const [c, s] = polar(2 * degrees); return points.map(([x, y]) => [x * c + y * s, x * s - y * c]); };
/** Where its lines of symmetry are. A line is looked for at every half degree, and those of these shapes all fall on one. */
export const mirrorLines = (id: string) => range(0, 359).map((k) => k / 2).filter((d) => same(mirrored(OUTLINES[id], d), OUTLINES[id]));
const turnsOf = (id: string) => range(1, 360).filter((d) => same(turned(OUTLINES[id], d), OUTLINES[id])).length;
const shapeIds = Object.keys(OUTLINES);

export const symmetry = topic('symmetry', (_, rng) => {
  const [count, order, test] = [waysOf(rng, shapeIds, 2), waysOf(rng, shapeIds, 2), waysOf(rng, shapeIds, 3)];
  const tilt = (turn: number) => [0, 20][turn] ?? 0;
  const good = rounds(rng, [true, false]);
  return {
    mirrorPick: () => {
      const x = test();
      if (!x) return undefined;
      const lines = mirrorLines(x.id);
      const yes = Boolean(lines.length) && good();
      const line = yes ? rng.one(lines) : rng.one([0, 45, 90, 135, 30, 60].filter((d) => !lines.some((l) => Math.abs(l - d) < 8 || Math.abs(l - d) > 172)));
      return line === undefined ? undefined : { key: `p${x.id}${line}`, draw: { is: 'outline', id: x.id, turn: 0, line }, ...yesNo(yes) };
    },
    mirrorCount: () => { const x = count(); return x && { draw: { is: 'outline', id: x.id, turn: tilt(x.turn) }, ask: `[${mirrorLines(x.id).length}]` }; },
    turnOrder: () => { const x = order(); return x && { draw: { is: 'outline', id: x.id, turn: tilt(x.turn) }, ask: `[${turnsOf(x.id)}]` }; },
    mirrorDraw: () => {
      const half: Point[] = [[0, rng.int(0, 1)]];
      const foot = rng.int(5, 6);
      // From the top of the dotted line, out and back to it, a row lower each time.
      for (let y = half[0][1]; y < foot; y++) { const out = y === half[0][1] || rng.next() < 0.7 ? rng.int(1, 5) : half[half.length - 1][0]; if (out !== half[half.length - 1][0]) half.push([out, rng.next() < 0.5 ? y : Math.min(y + 1, foot)]); }
      half.push([0, foot]);
      const flat = half.every(([x]) => x < 2);
      return flat || half.length < 5 ? undefined : { draw: { is: 'mirror', half }, answer: 'The same shape on the right, each corner as far from the dotted line' };
    },
  };
});

/** Flat faces, edges and corners. */
const partsOf = (id: string) => { const n = Number(id.replace(/\D/g, '')); return id.startsWith('prism') ? [n + 2, 3 * n, 2 * n] : [n + 1, 2 * n, n + 1]; };
export const solids = topic('solids', (_, rng) => {
  const all = waysOf(rng, ['prism3', 'prism4', 'prism5', 'prism6', 'pyramid3', 'pyramid4', 'pyramid5', 'pyramid6'], 2);
  const nets = rng.shuffle(Object.entries(NET_WAYS).flatMap(([id, ways]) => range(0, ways - 1).map((turn) => ({ id, turn }))));
  return {
    solidParts: () => { const x = all(); if (!x) return undefined; const [f, e, v] = partsOf(x.id); return { draw: { is: 'solid', ...x }, ask: `[${f}] फलक\n[${e}] किनारे\n[${v}] कोने`, answer: `[${f}], [${e}], [${v}]`, how: 'faces, edges, corners' }; },
    netName: () => { const x = nets.pop(); return x && { draw: { is: 'net', ...x }, ...nameOf(rng, 'net', x.id, x.id === 'cube' ? ['cuboid', 'prism'] : x.id === 'cuboid' ? ['prism'] : []) }; },
  };
});

const across = (points: Point[], a: number, b: number) => Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]).toFixed(1);
const drawnByHand = topic('constructions', (ctx, rng) => {
  const next = rounds(rng, ctx.many('what'));
  // Small enough to be drawn in half the width of the page.
  const cm = () => rng.int(4, 6);
  const angle = () => 5 * rng.int(7, 20);
  const tasks: Record<string, () => { say: string; check: string } | undefined> = {
    circle: () => { const r = rng.int(2, 3) + rng.one([0, 0.5]); return { say: `${r} सेमी त्रिज्या का वृत्त बनाओ।`, check: `${2 * r} cm across` }; },
    bisect: () => { const a = cm() + rng.one([0, 1]); return { say: `${a} सेमी लंबा रेखाखंड AB बनाओ। फिर उसका लंब समद्विभाजक बनाओ।`, check: `${a / 2} cm on each side, at 90°` }; },
    halve: () => { const a = 10 * rng.int(4, 14); return { say: `${a}° का कोण बनाओ। फिर उसे परकार से दो बराबर भागों में बाँटो।`, check: `${a / 2}° each` }; },
    sss: () => {
      const [a, b, c] = [cm(), cm(), cm()];
      if (a + b + c < 2.3 * Math.max(a, b, c)) return undefined;
      const at = (Math.acos((a * a + c * c - b * b) / (2 * a * c)) * 180) / Math.PI;
      return { say: `त्रिभुज ABC बनाओ: AB = ${a} सेमी, BC = ${b} सेमी, CA = ${c} सेमी।`, check: `angle A is about ${Math.round(at)}°` };
    },
    sas: () => { const [a, b, t] = [cm(), cm(), angle()]; const c = Math.sqrt(a * a + b * b - 2 * a * b * polar(t)[0]); return { say: `त्रिभुज ABC बनाओ: AB = ${a} सेमी, BC = ${b} सेमी, कोण B = ${t}°।`, check: `CA is about ${c.toFixed(1)} cm` }; },
    asa: () => { const [side, a, b] = [cm(), angle(), angle()]; if (a + b > 135 || a + b < 80) return undefined; return { say: `त्रिभुज ABC बनाओ: AB = ${side} सेमी, कोण A = ${a}°, कोण B = ${b}°।`, check: `angle C = ${180 - a - b}°, CA is about ${across(withAngles(a, b, side), 0, 2)} cm` }; },
    quad: () => { const [a, b, t] = [rng.int(4, 5), rng.int(3, 4), 5 * rng.int(11, 25)]; const c = Math.sqrt(a * a + b * b - 2 * a * b * polar(t)[0]); return a === b ? undefined : { say: `समांतर चतुर्भुज ABCD बनाओ: AB = ${a} सेमी, BC = ${b} सेमी, कोण B = ${t}°।`, check: `AC is about ${c.toFixed(1)} cm` }; },
  };
  return { construct: () => { const t = tasks[next()](); return t && { say: t.say.replace(/ (=) | (?=सेमी)/g, (_, is) => (is ? '\u00a0=\u00a0' : '\u00a0')), answer: t.check }; } };
});

/** There is no example, because the drawing is the answer and the words alone would show nothing. */
export const constructions = (ctx: Ctx): Stream => ({ ...drawnByHand(ctx), examples: [] });

export const lineViews = askedViews({
  stacked: ['radiusTwice', 'anglePair', 'angleLine', 'angleCross', 'anglePoint', 'angleParallel', 'triThird', 'triEqual', 'triOuter', 'quadAngle', 'paraAngle', 'polySum', 'polyEach', 'pythagFind', 'mirrorDraw', 'construct'],
  row: ['shapeFact', 'pythagPick'],
  beside: ['lineName', 'circlePart', 'triSides', 'triAngles', 'quadName', 'congruentRule', 'mirrorPick', 'mirrorCount', 'turnOrder', 'solidParts', 'netName'],
});
