// How shapes, angles and figures with sides to add up look on paper.
import type { Fmt, KindView } from '../../core/types.ts';
import { box, ring } from '../../sheet/parts.ts';
import { range } from './facts.ts';
import { SQUARES, type AngleItem, type FigureItem, type NamedShape, type Point, type Shape } from './geometry.ts';
import { size, view } from './views.ts';

const n1 = (n: number) => Number(n.toFixed(2));
const path = (points: Point[]) => `M${points.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z`;
const turned = (points: Point[], degrees: number): Point[] => {
  const a = (degrees * Math.PI) / 180;
  return points.map(([x, y]) => [30 + (x - 30) * Math.cos(a) - (y - 30) * Math.sin(a), 30 + (x - 30) * Math.sin(a) + (y - 30) * Math.cos(a)]);
};
const regular = (sides: number, r = 26): Point[] => range(0, sides - 1).map((k) => { const a = (2 * Math.PI * k) / sides; return [30 + r * Math.sin(a), 30 - r * Math.cos(a)]; });
const rect = (w: number, h: number): Point[] => [[30 - w / 2, 30 - h / 2], [30 + w / 2, 30 - h / 2], [30 + w / 2, 30 + h / 2], [30 - w / 2, 30 + h / 2]];

/** Each shape three ways, so that a child looks at its sides and not at how it stands. */
const FLAT: Record<string, Point[][]> = {
  triangle: [regular(3), [[8, 8], [8, 50], [54, 50]], [[4, 44], [38, 12], [56, 44]]],
  square: [rect(42, 42), turned(rect(38, 38), 45), turned(rect(38, 38), 20)],
  rectangle: [rect(54, 27), rect(25, 50), turned(rect(50, 25), -25)],
  pentagon: [regular(5), turned(regular(5), 180), turned(regular(5), 20)],
  hexagon: [regular(6), turned(regular(6), 30), turned(regular(6), 15)],
};
/** A box seen from the front and a little above, w wide, h high and d deep. */
const block = (w: number, h: number, d: number) => {
  const [l, t] = [(60 - w - d) / 2, (60 - h - d) / 2 + d];
  return `<path d="M${l} ${t}h${w}v${h}h${-w}ZM${l} ${t}l${d} ${-d}h${w}l${-d} ${d}M${l + w + d} ${t - d}v${h}l${-d} ${d}"/>`;
};
const can = (w: number, h: number) => {
  const [l, r, t, b] = [30 - w / 2, 30 + w / 2, 30 - h / 2, 30 + h / 2];
  return `<ellipse cx="30" cy="${t}" rx="${w / 2}" ry="${w / 7}"/><path d="M${l} ${t}V${b}A${w / 2} ${w / 7} 0 0 0 ${r} ${b}V${t}"/>`;
};
const cone = (w: number, h: number) => { const b = 28 + h / 2; return `<path d="M${30 - w / 2} ${b}L30 ${28 - h / 2}L${30 + w / 2} ${b}A${w / 2} ${w / 7} 0 0 1 ${30 - w / 2} ${b}"/><path class="behind" d="M${30 - w / 2} ${b}A${w / 2} ${w / 7} 0 0 1 ${30 + w / 2} ${b}"/>`; };
const SOLID: Record<string, string[]> = {
  cube: [block(34, 34, 14), block(28, 28, 12), block(38, 38, 16)],
  cuboid: [block(42, 20, 12), block(20, 40, 10), block(44, 12, 14)],
  cylinder: [can(30, 38), can(44, 18), can(18, 44)],
  cone: [cone(36, 42), cone(48, 30), cone(24, 46)],
  sphere: ['<circle cx="30" cy="30" r="25"/><path class="behind" d="M5 30A25 8 0 0 1 55 30"/><path d="M5 30A25 8 0 0 0 55 30"/>'],
};
const drawn = ({ shape: { id }, turn }: NamedShape) => `<svg class="outline" viewBox="0 0 60 60">${id === 'circle' ? '<circle cx="30" cy="30" r="24"/>' : FLAT[id] ? `<path d="${path(FLAT[id][turn])}"/>` : SOLID[id][turn]}</svg>`;

const names = (choices: Shape[], right: string, s: boolean) => `<span class="namesto">${choices.map((c) => ring(c.hi, s && c.id === right)).join('')}</span>`;
const nameKey = (s: Shape) => `${s.hi} <small>${s.en}</small>`;

const at = (r: number, degrees: number): Point => { const a = (degrees * Math.PI) / 180; return [r * Math.cos(a), -r * Math.sin(a)]; };
const arm = ([x, y]: Point, cx: number, cy: number) => `M${cx} ${cy}L${n1(cx + x)} ${n1(cy + y)}`;
/** Two arms and the curve between them. */
const corner = ({ angle, turn }: AngleItem) => {
  const [a, b] = [at(24, turn), at(24, turn + angle)];
  const mid = (k: 0 | 1) => (Math.min(0, a[k], b[k]) + Math.max(0, a[k], b[k])) / 2;
  const [cx, cy] = [n1(26 - mid(0)), n1(21 - mid(1))];
  const [p, q] = [at(6, turn), at(6, turn + angle)];
  return `<svg class="corner" viewBox="0 0 52 42"><path d="${arm(a, cx, cy)}${arm(b, cx, cy)}"/><path class="between" d="M${n1(cx + p[0])} ${n1(cy + p[1])}A6 6 0 0 0 ${n1(cx + q[0])} ${n1(cy + q[1])}"/></svg>`;
};
const kindOf = (i: AngleItem) => i.choices.find((c) => c.id === (i.angle < 90 ? 'acute' : i.angle > 90 ? 'obtuse' : 'right'))!;

// One unit of the drawing is 1 mm.
const PX = 37, PY = 37, PR = 33;
const protractor = (i: AngleItem, f: Fmt, withArm: boolean) => {
  const mark = (r: number, k: number) => { const [x, y] = at(r, k); return `${n1(PX + x)} ${n1(PY + y)}`; };
  const numbers = (r: number, cls: string, put: (k: number) => number) => range(0, 18).map((k) => { const [x, y] = at(r, k * 10); return `<text class="${cls}" x="${n1(PX + x)}" y="${n1(PY + y + 1)}">${f.n(put(k * 10))}</text>`; }).join('');
  const way = (a: number) => (i.left ? 180 - a : a);
  return `<svg class="protractor" viewBox="0 0 74 41"><path d="M${PX - PR} ${PY}A${PR} ${PR} 0 0 1 ${PX + PR} ${PY}Z"/><path class="notches" d="${
    range(0, 36).map((k) => `M${mark(PR, k * 5)}L${mark(PR - (k % 2 ? 1.8 : 3), k * 5)}`).join('')}"/><path class="arms" d="${
    arm(at(PR + 3.5, way(0)), PX, PY)}${withArm ? arm(at(PR + 3.5, way(i.angle)), PX, PY) : ''}"/><circle cx="${PX}" cy="${PY}" r=".8"/>${
    // On top of the arms, so that no number is hidden by one.
    numbers(PR - 5, 'outer', (k) => (i.both ? 180 - k : k))}${i.both ? numbers(PR - 10, 'inner', (k) => k) : ''}</svg>`;
};
const degrees = (i: AngleItem, f: Fmt) => `${f.n(i.angle)}°`;

// Also in mm.
const CELL = 6;
const onSquares = ({ points }: FigureItem) => {
  const [w, h] = [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))];
  const [cols, rows] = [SQUARES[0] + 2, SQUARES[1] + 1];
  const [l, t] = [Math.floor((cols - w) / 2), Math.floor((rows - h) / 2)];
  return `<svg class="figureon" viewBox="-.5 -.5 ${cols * CELL + 1} ${rows * CELL + 1}"><path class="squares" d="${range(0, cols).map((k) => `M${k * CELL} 0V${rows * CELL}`).join('')}${range(0, rows).map((k) => `M0 ${k * CELL}H${cols * CELL}`).join('')}"/><path class="edge" d="${path(points.map(([x, y]) => [(x + l) * CELL, (y + t) * CELL]))}"/></svg>`;
};
/** Drawn to scale, with a length beside each side that has one. */
const withSides = ({ points, marked, sides3, height }: FigureItem, f: Fmt) => {
  const [w, h] = [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))];
  const by = Math.min(50 / w, 26 / h);
  const [l, t] = [(74 - w * by) / 2, 6.5 + (26 - h * by) / 2];
  const put = points.map(([x, y]): Point => [l + x * by, t + y * by]);
  const text = (x: number, y: number, anchor: string, n: number) => `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}">${f.n(n)}</text>`;
  const labels = marked.map((k) => {
    const [a, b] = [put[k], put[(k + 1) % put.length]];
    const long = sides3?.[k] ?? Math.round(Math.hypot(points[k][0] - points[(k + 1) % points.length][0], points[k][1] - points[(k + 1) % points.length][1]));
    // Going clockwise, the outside is on the left.
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ox, oy] = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
    const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return text(mx + ox * 1.8, my + 1.9 + oy * 3.6, Math.abs(ox) < 0.3 ? 'middle' : ox < 0 ? 'end' : 'start', long);
  });
  const up = height ? `<path class="upright" d="M${n1(put[0][0])} ${n1(put[0][1])}V${n1(put[1][1])}"/>${text(put[0][0] + (points[0][0] < w / 2 ? 1.5 : -1.5), put[1][1] - h * by * 0.18, points[0][0] < w / 2 ? 'start' : 'end', height)}` : '';
  return `<svg class="figureon" viewBox="0 0 74 39"><path class="edge" d="${path(put)}"/>${up}${labels.join('')}</svg>`;
};
const figure = (squares: boolean, unit: string, short: string) => view<FigureItem>((i, f, s) => `<div class="measured">${squares ? onSquares(i) : withSides(i, f)}<span class="sum">${box(s ? f.n(i.r) : '', size(i.r) || 'wide')}<small>${unit}</small></span></div>`, (i, f) => `${f.n(i.r)} ${short}`);

export const geometryViews: Record<string, KindView> = {
  nameShape: view<NamedShape>((i, _, s) => `<div class="naming">${drawn(i)}${names(i.choices, i.shape.id, s)}</div>`, (i) => nameKey(i.shape)),
  countSides: view<NamedShape>((i, f, s) => { const b = box(s ? f.n(i.shape.sides) : ''); return `<div class="naming">${drawn(i)}<span class="sidesof"><span>भुजाएँ</span>${b}<span>कोने</span>${b}</span></div>`; }, (i, f) => `${f.n(i.shape.sides)}, ${f.n(i.shape.sides)} <small>${i.shape.en}</small>`),
  angleName: view<AngleItem>((i, _, s) => `<div class="naming">${corner(i)}${names(i.choices, kindOf(i).id, s)}</div>`, (i) => nameKey(kindOf(i))),
  angleRead: view<AngleItem>((i, f, s) => `<div class="measured">${protractor(i, f, true)}<span class="sum">${box(s ? f.n(i.angle) : '', 'wide')}<b>°</b></span></div>`, degrees),
  angleDraw: view<AngleItem>((i, f, s) => `<div class="measured">${protractor(i, f, s)}<span class="sum"><b>${degrees(i, f)}</b></span></div>`, degrees),
  rimSquares: figure(true, 'सेमी', 'cm'),
  rimSides: figure(false, 'सेमी', 'cm'),
  areaSquares: figure(true, 'वर्ग सेमी', 'sq cm'),
  areaSides: figure(false, 'वर्ग सेमी', 'sq cm'),
};
