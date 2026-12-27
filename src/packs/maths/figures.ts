// Drawings for questions about angles, shapes, solids, graphs and tables. One unit is 1 mm on paper.
import type { Fmt } from '../../core/types.ts';
import { box } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { hatch } from './fraction-views.ts';
import type { Point } from './geometry.ts';
import { maths } from './notation.ts';

type Labels = (string | undefined)[];
/** A shape with straight sides, corners in order. Everything about its corners and sides goes by the same order, a side starting at its corner. */
export interface Polygon {
  points: Point[]; angles?: Labels; sides?: Labels; names?: string;
  /** Corners with a square mark, how many curves a corner has, and how many small strokes a side has. */
  right?: number[]; arcs?: number[]; ticks?: number[];
  /** Other lines on it, dotted unless they are "solid". */
  extra?: { from: Point; to: Point; label?: string; solid?: boolean }[];
  /** The angle between the next side and the side before, drawn on past this corner. */
  outer?: { at: number; label: string };
}
export type Drawing =
  | ({ is: 'polygon'; w?: number; h?: number } & Polygon)
  | { is: 'twins'; pair: [Polygon, Polygon] }
  | { is: 'rays'; at: number[]; labels: string[]; closed?: boolean }
  | { is: 'parallel'; angle: number; labels: Record<number, string> }
  | { is: 'strokes'; id: string; turn: number }
  | { is: 'circle'; line: 'radius' | 'diameter'; label: string }
  | { is: 'circlePart'; id: string; turn: number }
  | { is: 'box'; size: Point3; labels: string[] }
  | { is: 'can'; r: number; h: number; labels: [string, string] }
  | { is: 'cubes'; size: Point3 }
  | { is: 'solid'; id: string; turn: number }
  | { is: 'net'; id: string; turn: number }
  | { is: 'outline'; id: string; turn: number; line?: number }
  | { is: 'mirror'; half: Point[] }
  | { is: 'plane'; all: boolean; points: { name: string; at: Point }[]; hidden?: boolean; joined?: boolean }
  | { is: 'numline'; from: number; to: number; parts: number; at: number }
  | { is: 'tree'; n: number; splits: { p: number; rest: number; hide: 'p' | 'rest' }[] }
  | { is: 'tally'; n: number; hidden?: boolean }
  | { is: 'sticks'; sides: number }
  | { is: 'lost'; sign: string; rows: string[][] }
  /** A cell that starts with ? is left for the child. */
  | { is: 'table'; cls: string; rows: string[][] };
type Point3 = [number, number, number];

const n1 = (n: number) => Number(n.toFixed(2));
const svg = (w: number, h: number, body: string, cls = '') => `<svg class="drawn ${cls}" style="width:${w}mm;height:${h}mm" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const path = (d: string, cls = '') => `<path${cls && ` class="${cls}"`} d="${d}"/>`;
const to = ([x, y]: Point) => `${n1(x)} ${n1(y)}`;
const loop = (points: Point[]) => `M${points.map(to).join('L')}Z`;
const seg = (a: Point, b: Point) => `M${to(a)}L${to(b)}`;
const dot = ([x, y]: Point, r = 0.9) => `<circle class="inked" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>`;
const label = ([x, y]: Point, text: string, f: Fmt, anchor = 'middle') =>
  `<text x="${n1(x)}" y="${n1(y + 1.8)}" text-anchor="${anchor}">${f.n(text).replace(/[a-z]/g, '<tspan class="unknown">$&</tspan>')}</text>`;
const add = ([a, b]: Point, [c, d]: Point, by = 1): Point => [a + c * by, b + d * by];
const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const long = ([x, y]: Point) => Math.hypot(x, y);
const unit = (p: Point): Point => [p[0] / long(p), p[1] / long(p)];
/** Degrees go round from the right, the way they do on a protractor. */
export const polar = (degrees: number, r = 1): Point => [r * Math.cos((degrees * Math.PI) / 180), -r * Math.sin((degrees * Math.PI) / 180)];
const degreesOf = ([x, y]: Point) => (Math.atan2(-y, x) * 180) / Math.PI;

/** The curve between two arms, and its label where there is room for it. */
function corner(at: Point, a: number, b: number, text: string | undefined, f: Fmt, arcs = 1, r = 6): string {
  const wide = (((b - a) % 360) + 360) % 360;
  const half = Math.min(wide / 2, 90);
  // Far enough in for the number to clear both arms, which takes more room next to a steep one.
  const clear = (arm: number) => { const [x, y] = polar(arm, 1); return (1.3 * (text?.length ?? 0) * Math.abs(y) + 1.8 * Math.abs(x) + 0.4) / Math.sin((half * Math.PI) / 180); };
  const far = Math.max(r + 5, clear(a), clear(b));
  return `${range(0, arcs - 1).map((k) => path(`M${to(add(at, polar(a, r + k * 1.3)))}A${r + k * 1.3} ${r + k * 1.3} 0 ${wide > 180 ? 1 : 0} 0 ${to(add(at, polar(b, r + k * 1.3)))}`, 'thin')).join('')}${text ? label(add(at, polar(a + wide / 2, far)), text, f) : ''}`;
}
const square = (at: Point, a: Point, b: Point, size = 3.6) => path(`M${to(add(at, a, size))}L${to(add(add(at, a, size), b, size))}L${to(add(at, b, size))}`, 'thin');

/** Fits a shape in a space, as big as it will go. */
function fitted(points: Point[], w: number, h: number, edge: number, left = 0): (p: Point) => Point {
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const by = Math.min((w - 2 * edge) / (wide || 1), (h - 2 * edge) / (high || 1));
  return (p) => [left + (w - wide * by) / 2 + (p[0] - x) * by, (h - high * by) / 2 + (p[1] - y) * by];
}

/** Whether the numbers in two neighbouring corners have room beside each other when it is drawn this big. */
export function roomy(points: Point[], w: number, h: number): boolean {
  const at = points.map(fitted(points, w, h, 3, 0));
  return at.every((p, k) => long(minus(p, at[(k + 1) % at.length])) > 25);
}
function polygon(d: Polygon, f: Fmt, w: number, h: number, left = 0): string {
  const edge = d.sides || d.names ? 7.5 : 3;
  const put = fitted([...d.points, ...(d.extra ?? []).flatMap((e) => [e.from, e.to])], w, h, edge, left);
  const at = d.points.map(put);
  const n = at.length;
  const middle: Point = [at.reduce((s, p) => s + p[0], 0) / n, at.reduce((s, p) => s + p[1], 0) / n];
  /** Away from the middle of the shape, at right angles to a side. */
  const outward = (a: Point, b: Point): Point => { const [x, y] = unit(minus(b, a)); const o: Point = [y, -x]; return minus(mid(a, b), middle)[0] * o[0] + minus(mid(a, b), middle)[1] * o[1] < 0 ? [-o[0], -o[1]] : o; };
  const beside = (a: Point, b: Point, text: string) => { const o = outward(a, b); return label(add(mid(a, b), o, 3.6 - 1.6 * Math.abs(o[0])), text, f, Math.abs(o[0]) < 0.35 ? 'middle' : o[0] < 0 ? 'end' : 'start'); };
  const corners = at.map((p, k) => {
    const [next, before] = [at[(k + 1) % n], at[(k + n - 1) % n]];
    if (d.right?.includes(k)) return square(p, unit(minus(next, p)), unit(minus(before, p)));
    const text = d.angles?.[k];
    if (!text && !d.arcs?.[k]) return '';
    const [a, b] = [degreesOf(minus(next, p)), degreesOf(minus(before, p))];
    return (((b - a) % 360) + 360) % 360 < 180 ? corner(p, a, b, text, f, d.arcs?.[k] || 1) : corner(p, b, a, text, f, d.arcs?.[k] || 1);
  });
  const strokes = at.map((a, k) => {
    const b = at[(k + 1) % n];
    const [along, out] = [unit(minus(b, a)), outward(a, b)];
    return range(1, d.ticks?.[k] ?? 0).map((t) => { const c = add(mid(a, b), along, (t - ((d.ticks![k] + 1) / 2)) * 1.4); return path(seg(add(c, out, 1.6), add(c, out, -1.6)), 'thin'); }).join('');
  });
  const extra = (d.extra ?? []).map((e) => {
    const [a, b] = [put(e.from), put(e.to)];
    return path(seg(a, b), e.solid ? '' : 'dotted') + (e.label ? label(add(mid(a, b), Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? [0, -3] : [1.6, 0]), e.label, f, Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 'middle' : 'start') : '');
  });
  const outer = d.outer && corner(at[d.outer.at], degreesOf(minus(at[d.outer.at], at[(d.outer.at + n - 1) % n])), degreesOf(minus(at[(d.outer.at + 1) % n], at[d.outer.at])), d.outer.label, f);
  return path(loop(at)) + (outer ?? '') + corners.join('') + strokes.join('') + extra.join('')
    + at.map((a, k) => (d.sides?.[k] ? beside(a, at[(k + 1) % n], d.sides[k]!) : '') + (d.names ? label(add(a, unit(minus(a, middle)), 4), d.names[k], f) : '')).join('');
}

const arrow = (tip: Point, way: Point) => { const [x, y] = way; return path(`M${to(add(add(tip, way, -3), [-y, x], 1.7))}L${to(tip)}L${to(add(add(tip, way, -3), [y, -x], 1.7))}`); };
/** Lines of each sort, about the middle of a space 52 by 34. */
function strokes(id: string, turn: number, f: Fmt): string {
  const c: Point = [26, 17];
  const way = polar([12, -20, 35][turn]);
  const across: Point = [-way[1], way[0]];
  const [a, b] = [add(c, way, -21), add(c, way, 21)];
  const both = (p: Point, q: Point, w: Point) => path(seg(p, q)) + arrow(q, w) + arrow(p, [-w[0], -w[1]]);
  const named = (p: Point, t: string) => dot(p) + label(add(p, across, 4.2), t, f);
  if (id === 'line') return both(a, b, way) + named(add(c, way, -10), 'A') + named(add(c, way, 10), 'B');
  if (id === 'segment') return path(seg(add(c, way, -17), add(c, way, 17))) + named(add(c, way, -17), 'A') + named(add(c, way, 17), 'B');
  if (id === 'ray') return path(seg(add(c, way, -16), b)) + arrow(b, way) + named(add(c, way, -16), 'A') + named(add(c, way, 5), 'B');
  if (id === 'parallel') return [-6, 6].map((k) => both(add(add(c, way, -17), across, k), add(add(c, way, 17), across, k), way)).join('');
  const other = id === 'perpendicular' ? across : polar([12, -20, 35][turn] + 48);
  return both(add(c, way, -16), add(c, way, 16), way) + both(add(c, other, -14), add(c, other, 14), other) + (id === 'perpendicular' ? square(c, way, other) : '');
}

/** A part of a circle, drawn thicker than the rest, or shaded. */
function circlePart(id: string, turn: number): string {
  const [c, r]: [Point, number] = [[21, 21], 18];
  const a = [20, 140, 255][turn];
  const on = (d: number) => add(c, polar(d, r));
  const area = (inside: (p: Point) => boolean) => {
    let d = '';
    for (let k = -40; k < 44; k += 2.6) {
      const row = range(0, 168).map((t): Point => [t / 4, t / 4 - k]).filter(inside);
      if (row.length > 1) d += seg(row[0], row[row.length - 1]);
    }
    return path(d, 'thin');
  };
  const within = (p: Point) => long(minus(p, c)) < r;
  const turned = (p: Point) => (((degreesOf(minus(p, c)) - a) % 360) + 360) % 360;
  const inner: Record<string, string> = {
    centre: dot(c, 1.8),
    radius: dot(c) + path(seg(c, on(a)), 'heavy'),
    diameter: dot(c) + path(seg(on(a), on(a + 180)), 'heavy'),
    chord: dot(c) + path(seg(on(a), on(a + 110)), 'heavy'),
    arc: dot(c) + path(`M${to(on(a))}A${r} ${r} 0 0 0 ${to(on(a + 80))}`, 'heavy'),
    sector: area((p) => within(p) && turned(p) < 75) + path(`M${to(on(a))}L${to(c)}L${to(on(a + 75))}`),
    segmentOf: dot(c) + area((p) => within(p) && minus(p, c)[0] * polar(a + 55)[0] + minus(p, c)[1] * polar(a + 55)[1] > r * Math.cos((55 * Math.PI) / 180)) + path(seg(on(a), on(a + 110))),
  };
  return `<circle cx="${c[0]}" cy="${c[1]}" r="${r}"/>${inner[id]}`;
}

/** A box seen from the front and a little above, to scale. */
function boxOf([l, b, h]: Point3, labels: string[], f: Fmt): string {
  const slant = 0.42;
  const by = Math.min(46 / (l + b * slant), 30 / (h + b * slant));
  const [w, d, up] = [l * by, b * by * slant, h * by];
  const [x, y] = [(74 - w - d) / 2 - 2, 4 + d + (32 - up - d) / 2];
  const front = `M${to([x, y])}h${n1(w)}v${n1(up)}h${n1(-w)}Z`;
  return path(`${front}M${to([x, y])}l${n1(d)} ${n1(-d)}h${n1(w)}l${n1(-d)} ${n1(d)}M${to([x + w + d, y - d])}v${n1(up)}l${n1(-d)} ${n1(d)}`)
    + label([x + w / 2, y + up + 3.8], labels[0], f) + label([x + w + d / 2 + 1.8, y + up - d / 2 + 2.6], labels[1], f, 'start') + label([x - 1.6, y + up / 2], labels[2], f, 'end');
}
function canOf(r: number, h: number, [across, up]: [string, string], f: Fmt): string {
  const by = Math.min(20 / r, 30 / (h + r * 0.6));
  const [w, high] = [r * by, Math.max(h * by, 7)];
  const e = w * 0.3;
  const [x, y] = [34, (42 - high) / 2];
  return `<ellipse cx="${x}" cy="${n1(y)}" rx="${n1(w)}" ry="${n1(e)}"/>${path(`M${n1(x - w)} ${n1(y)}v${n1(high)}A${n1(w)} ${n1(e)} 0 0 0 ${n1(x + w)} ${n1(y + high)}v${n1(-high)}`)}`
    + dot([x, y], 0.7) + path(seg([x, y], [x + w, y]), 'thin') + path(seg([x + w + 3, y], [x + w + 3, y + high]), 'dotted')
    // The radius is written beside the top, as there is seldom room on it.
    + path(seg([x + w * 0.5, y], [x + w * 0.5 + 5, y - e - 1.5]), 'thin') + label([x + w * 0.5 + 6, y - e - 2.5], across, f, 'start') + label([x + w + 4.6, y + high / 2], up, f, 'start');
}
/** A block of small cubes, seen from above one corner. */
function cubes([l, b, h]: Point3): string {
  const s = Math.min(7, 62 / (l + b), 36 / ((l + b) / 2 + h));
  const [cx, cy] = [37 + ((b - l) * s * 0.87) / 2, (42 - ((l + b) / 2 + h) * s) / 2 + h * s];
  const at = (x: number, y: number, z: number): Point => [cx + (x - y) * s * 0.87, cy + ((x + y) / 2 - z) * s];
  return path([
    ...range(0, l).flatMap((x) => [seg(at(x, 0, h), at(x, b, h)), seg(at(x, b, h), at(x, b, 0))]),
    ...range(0, b).flatMap((y) => [seg(at(0, y, h), at(l, y, h)), seg(at(l, y, h), at(l, y, 0))]),
    ...range(0, h).flatMap((z) => [seg(at(0, b, z), at(l, b, z)), seg(at(l, 0, z), at(l, b, z))]),
  ].join(''));
}
/** Solids with flat faces: "prism6" has two ends with 6 sides, and "pyramid4" one. Edges at the back are dotted. */
function solid(id: string, turn: number): string {
  const [, sort, n] = id.match(/^(prism|pyramid)(\d+)$/)!;
  const sides = Number(n);
  const [cx, top, high, r] = [22, 9, 22 - turn * 5, 17];
  // Turned a little, so that no edge hides another.
  const ring = (y: number) => range(0, sides - 1).map((k): Point => { const [x, d] = polar((360 * k) / sides + [250, 262][turn] + ({ 4: 25, 5: 14 }[sides] ?? 0), r); return [cx + x, y + d * 0.34]; });
  const base = ring(top + high);
  const centre = top + high;
  /** Whether the face on a side of the base is at the back. */
  const back = range(0, sides - 1).map((k) => mid(base[k], base[(k + 1) % sides])[1] < centre - 0.3);
  const hidden = (k: number) => back[k] && back[(k + sides - 1) % sides];
  const peak: Point = [cx, top - 4];
  const ends = sort === 'prism' ? ring(top) : base.map(() => peak);
  return (sort === 'prism' ? path(loop(ends)) : '')
    + base.map((p, k) => path(seg(p, base[(k + 1) % sides]), back[k] ? 'dotted' : '') + path(seg(p, ends[k]), hidden(k) ? 'dotted' : '')).join('');
}

const cells = (rows: string[], s = 9): string => rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x * s} ${y * s}h${s}v${s}h${-s}Z` : ''))).join('');
const NETS: Record<string, [number, number, string][]> = {
  cube: [[36, 27, path(cells([' #  ', '####', ' #  ']))], [36, 27, path(cells(['#   ', '####', '  # ']))], [45, 18, path(cells(['### ', '  ###']))]],
  cuboid: [[42, 28, path('M0 8h14v12H0ZM14 8h7v12h-7ZM21 8h14v12H21ZM35 8h7v12h-7ZM0 1h14v7H0ZM0 20h14v7H0Z')], [38, 34, path('M9 0h20v7H9ZM9 7h20v10H9ZM9 17h20v7H9ZM9 24h20v10H9ZM2 7h7v10H2ZM29 7h7v10h-7Z')]],
  cylinder: [[36, 38, `${path('M0 11.4h36v15.2H0Z')}<circle cx="18" cy="5.7" r="5.7"/><circle cx="18" cy="32.3" r="5.7"/>`], [44, 38, `${path('M0 14h44v10H0Z')}<circle cx="10" cy="7" r="7"/><circle cx="34" cy="31" r="7"/>`]],
  cone: [[40, 36, `${path('M20 0L4 20A25.6 25.6 0 0 0 36 20Z')}<circle cx="20" cy="31" r="5.2"/>`]],
  pyramid: [[36, 36, path('M12 12h12v12H12ZM12 12L18 0L24 12M24 12L36 18L24 24M24 24L18 36L12 24M12 24L0 18L12 12')]],
  prism: [[36, 34, path('M0 10.4h36v14H0ZM12 10.4v14M24 10.4v14M12 10.4L18 0L24 10.4M12 24.4L18 34.8L24 24.4')], [36, 34, path('M0 10.4h36v14H0ZM12 10.4v14M24 10.4v14M0 10.4L6 0L12 10.4M24 24.4L30 34.8L36 24.4')]],
};
/** How many ways each net is drawn. */
export const NET_WAYS = Object.fromEntries(Object.entries(NETS).map(([id, ways]) => [id, ways.length]));

const regular = (n: number, r = 15): Point[] => range(0, n - 1).map((k) => polar(90 + (360 * k) / n, r));
const starry = (n: number): Point[] => range(0, 2 * n - 1).map((k) => polar(90 + (180 * k) / n, k % 2 ? 6.5 : 16));
/** Shapes about their middle, for finding lines of symmetry. How many each has is worked out from its corners. */
export const OUTLINES: Record<string, Point[]> = {
  square: [[-13, -13], [13, -13], [13, 13], [-13, 13]],
  rectangle: [[-17, -9], [17, -9], [17, 9], [-17, 9]],
  equilateral: regular(3, 17),
  isosceles: [[0, -17], [9, 12], [-9, 12]],
  scalene: [[-15, 11], [16, 11], [-7, -12]],
  parallelogram: [[-9, -9], [18, -9], [9, 9], [-18, 9]],
  rhombus: [[0, -11], [17, 0], [0, 11], [-17, 0]],
  kite: [[0, -16], [11, -5], [0, 17], [-11, -5]],
  trapezium: [[-8, -9], [8, -9], [17, 9], [-17, 9]],
  pentagon: regular(5, 16),
  hexagon: regular(6, 16),
  octagon: regular(8, 16),
  star: starry(5),
  star4: starry(4),
  plus: [[-5, -15], [5, -15], [5, -5], [15, -5], [15, 5], [5, 5], [5, 15], [-5, 15], [-5, 5], [-15, 5], [-15, -5], [-5, -5]],
  arrow: [[0, -16], [12, -3], [5, -3], [5, 15], [-5, 15], [-5, -3], [-12, -3]],
  tee: [[-14, -14], [14, -14], [14, -5], [5, -5], [5, 15], [-5, 15], [-5, -5], [-14, -5]],
  ell: [[-10, -15], [-1, -15], [-1, 6], [11, 6], [11, 15], [-10, 15]],
  zed: [[-15, -13], [6, -13], [6, 5], [15, 5], [15, 13], [-6, 13], [-6, -5], [-15, -5]],
};
export const turnedBy = (points: Point[], degrees: number): Point[] => points.map(([x, y]) => { const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]; return [x * c + y * s, y * c - x * s]; });

const CELL = 6, COLS = 12, ROWS = 6;
/** Half a shape to the left of a dotted line. The other half is drawn only when solved. */
function mirror(half: Point[], solved: boolean): string {
  const at = (side: number) => half.map(([x, y]): Point => [(COLS / 2 + side * x) * CELL, y * CELL]);
  const open = (points: Point[]) => `M${points.map(to).join('L')}`;
  return path(`${range(0, COLS).map((k) => `M${k * CELL} 0V${ROWS * CELL}`).join('')}${range(0, ROWS).map((k) => `M0 ${k * CELL}H${COLS * CELL}`).join('')}`, 'squares')
    + path(`M${(COLS / 2) * CELL} 0V${ROWS * CELL}`, 'dotted') + path(open(at(-1)), 'heavy') + (solved ? path(open(at(1)), 'heavy') : '');
}

/** Squared paper with numbered axes: 0 to 8, or 5 below zero to 5 above. */
function plane(d: Extract<Drawing, { is: 'plane' }>, f: Fmt, solved: boolean): string {
  const [lo, hi, s] = d.all ? [-5, 5, 6.3] : [0, 8, 7.4];
  const [ox, oy] = [6 - lo * s, 4 + hi * s];
  const at = ([x, y]: Point): Point => [ox + x * s, oy - y * s];
  const nums = range(lo, hi).filter((n) => n || !d.all);
  const shown = solved || !d.hidden;
  // Clear of the edge of the paper and of the numbers along the axes.
  const beside = ([x, y]: Point): Point => [x === hi || x === -1 ? -2.8 : 2.8, y === -1 ? 3 : -2.8];
  return svg(72, 72, path(range(lo, hi).map((k) => seg(at([k, lo]), at([k, hi])) + seg(at([lo, k]), at([hi, k]))).join(''), 'squares')
    + path(seg(at([lo, 0]), at([hi + 0.25, 0])) + seg(at([0, lo]), at([0, hi + 0.25])))
    + nums.map((n) => label(add(at([n, 0]), [0, 3.4]), String(n).replace('-', '−'), f)).join('') + nums.filter(Boolean).map((n) => label(add(at([0, n]), [-1.4, 0]), String(n).replace('-', '−'), f, 'end')).join('')
    + (shown && d.joined ? path(seg(at(d.points[0].at), at(d.points[d.points.length - 1].at)), 'heavy') : '')
    + (shown ? d.points.map((p) => dot(at(p.at), 1.2) + (p.name ? label(add(at(p.at), beside(p.at)), p.name, f) : '')).join('') : ''), 'plane');
}

/** A number line cut into equal parts, with an arrow at one of them. */
function numline(d: Extract<Drawing, { is: 'numline' }>, f: Fmt): string {
  const x = (n: number) => 6 + ((n - d.from) * 158) / (d.to - d.from);
  return svg(170, 22, path(`M1 13H169${range(d.from * d.parts, d.to * d.parts).map((k) => `M${n1(x(k / d.parts))} ${k % d.parts ? 11.4 : 10}V${k % d.parts ? 14.6 : 16}`).join('')}`)
    + range(d.from, d.to).map((n) => label([x(n), 19.3], String(n).replace('-', '−'), f)).join('') + path(`M${n1(x(d.at / d.parts))} 5.5V10.5m-1.4 -2l1.4 2l1.4 -2`) + label([x(d.at / d.parts), 2.4], 'A', f));
}

/** A number, two that make it, two that make one of those, and so on down. */
function tree(d: Extract<Drawing, { is: 'tree' }>, f: Fmt, solved: boolean): string {
  const [w, h, step] = [14, 9, 14.5];
  const cell = (x: number, y: number, n: number, hide: boolean) => `<rect x="${n1(x - w / 2)}" y="${y}" width="${w}" height="${h}"${hide ? '' : ' class="none"'}/>${hide && !solved ? '' : label([x, y + h / 2 + 0.2], String(n), f)}`;
  const x = (k: number) => 14 + k * 9.5;
  return svg(70, 10 + d.splits.length * step, cell(x(0), 0.5, d.n, false) + d.splits.map(({ p, rest, hide }, k) => {
    const y = 0.5 + (k + 1) * step;
    return path(`M${x(k) - 1.5} ${y - step + h}L${x(k) - 6} ${y}M${x(k) + 1.5} ${y - step + h}L${x(k) + 8} ${y}`, 'thin') + cell(x(k) - 7, y, p, hide === 'p') + cell(x(k) + 9.5, y, rest, hide === 'rest');
  }).join(''), 'tree');
}

const tallies = (n: number) => svg(Math.ceil(n / 5) * 14 || 1, 12, path(range(0, n - 1).map((k) => { const [g, i] = [Math.floor(k / 5) * 14, k % 5]; return i < 4 ? `M${g + 2 + i * 2.6} 1V11` : `M${g + 0.5} 10L${g + 11.5} 2`; }).join('')), 'tally');

/** One, two and three shapes in a row, made of sticks that neighbours share. */
function sticks(sides: number): string {
  const s = sides === 6 ? 6.4 : 10;
  const shape = (x: number, n: number): string => range(0, n - 1).map((k) => {
    if (sides === 3) { const up = k % 2 === 0; const l = x + (k * s) / 2; return up ? loop([[l, 13], [l + s, 13], [l + s / 2, 13 - s * 0.87]]) : loop([[l, 13 - s * 0.87], [l + s, 13 - s * 0.87], [l + s / 2, 13]]); }
    if (sides === 4) return loop([[x + k * s, 13], [x + (k + 1) * s, 13], [x + (k + 1) * s, 13 - s], [x + k * s, 13 - s]]);
    const l = x + k * s * 1.73;
    return loop([[l, 10.6], [l + s * 0.866, 10.6 + s / 2], [l + s * 1.73, 10.6], [l + s * 1.73, 10.6 - s], [l + s * 0.866, 10.6 - s * 1.5], [l, 10.6 - s]]);
  }).join('');
  return svg(92, 16, path([1, 2, 3].map((n) => shape([1, 22, 53][n - 1], n)).join('')));
}

const lost = (d: Extract<Drawing, { is: 'lost' }>, f: Fmt, s: boolean) =>
  `<div class="lostsum" style="--w:${d.rows[0].length}">${d.rows.map((row, r) => `<i>${r === 1 ? d.sign : ''}</i>${row.map((c) => (c.startsWith('?') ? box(s ? f.n(c.slice(1)) : '') : `<span>${f.n(c)}</span>`)).join('')}${r === 1 ? '<hr>' : ''}`).join('')}</div>`;

const table = (d: Extract<Drawing, { is: 'table' }>, f: Fmt, s: boolean) =>
  `<table class="${d.cls}">${d.rows.map((row) => `<tr>${row.map((c) => `<td>${c.startsWith('?') ? (s ? maths(c.slice(1), f, 'solved') : '') : maths(c, f, 'asked').replace(/<\/?small>/g, '')}</td>`).join('')}</tr>`).join('')}</table>`;

export function figure(d: Drawing, f: Fmt, solved: boolean): string {
  switch (d.is) {
    case 'polygon': return svg(d.w ?? 74, d.h ?? 44, polygon(d, f, d.w ?? 74, d.h ?? 44));
    case 'twins': return svg(84, 38, polygon(d.pair[0], f, 41, 38) + polygon(d.pair[1], f, 41, 38, 43));
    case 'rays': {
      const c: Point = [37, d.closed ? 22 : 34];
      return svg(74, d.closed ? 44 : 38, path(d.at.map((a) => seg(c, add(c, polar(a, d.closed ? 21 : 31)))).join('')) + d.labels.map((t, k) => corner(c, d.at[k], d.at[(k + 1) % d.at.length], t, f)).join('') + dot(c, 0.7));
    }
    case 'parallel': {
      const [top, bottom] = [14, 34];
      const lean = 20 / Math.tan((d.angle * Math.PI) / 180);
      const at: Point[] = [[37 + lean / 2, top], [37 - lean / 2, bottom]];
      const way = polar(d.angle);
      const directions = [0, d.angle, 180, d.angle + 180];
      return svg(74, 48, path(`M5 ${top}H69M5 ${bottom}H69${seg(add(at[1], way, -13 / Math.sin((d.angle * Math.PI) / 180)), add(at[0], way, 13 / Math.sin((d.angle * Math.PI) / 180)))}`)
        // Arrows on both lines say that they are parallel.
        + [top, bottom].map((y) => path(`M9 ${y - 1.6}l2 1.6l-2 1.6`)).join('')
        + Object.entries(d.labels).map(([k, t]) => { const n = Number(k); return corner(at[n < 4 ? 0 : 1], directions[n % 4], directions[(n + 1) % 4], t, f, 1, 4.5); }).join(''));
    }
    case 'strokes': return svg(52, 34, strokes(d.id, d.turn, f));
    case 'circle': return svg(44, 42, `<circle cx="22" cy="21" r="19"/>${dot([22, 21])}${path(d.line === 'radius' ? 'M22 21H41' : 'M3 21H41')}${label([d.line === 'radius' ? 31.5 : 22, 17.4], d.label, f)}`);
    case 'circlePart': return svg(42, 42, circlePart(d.id, d.turn));
    case 'box': return svg(74, 44, boxOf(d.size, d.labels, f));
    case 'can': return svg(74, 44, canOf(d.r, d.h, d.labels, f));
    case 'cubes': return svg(74, 42, cubes(d.size));
    case 'solid': return svg(38, 42, `<g transform="translate(0 3) scale(.86)">${solid(d.id, d.turn)}</g>`);
    case 'net': { const [w, h, body] = NETS[d.id][d.turn]; return svg(46, 40, `<g transform="translate(${(46 - w) / 2} ${(40 - h) / 2})">${body}</g>`); }
    case 'outline': return svg(44, 40, `<g transform="translate(22 20)">${path(loop(turnedBy(OUTLINES[d.id], d.turn)))}${d.line === undefined ? '' : path(seg(polar(d.line + d.turn, 21), polar(d.line + d.turn + 180, 21)), 'dotted')}</g>`);
    case 'mirror': return svg(COLS * CELL, ROWS * CELL, mirror(d.half, solved));
    case 'plane': return plane(d, f, solved);
    case 'numline': return numline(d, f);
    case 'tree': return tree(d, f, solved);
    case 'tally': return d.hidden && !solved ? '' : tallies(d.n);
    case 'sticks': return sticks(d.sides);
    case 'lost': return lost(d, f, solved);
    case 'table': return table(d, f, solved);
  }
}
/** A shaded slice or bar, for graphs. */
export { hatch, svg as drawn, label as written, path as stroke };
