// Names of shapes, angles, perimeter and area.
import type { Rng } from '../../core/rng.ts';
import { lineUp } from '../../core/stream.ts';
import type { Ctx, Item, Stream } from '../../core/types.ts';
import { range } from './facts.ts';
import { base, rounds } from './numbers.ts';
import list from './shapes.json';

export type Shape = (typeof list)[number];
export type Point = [number, number];
/** "turn" is how it is drawn: 0, 1 or 2. */
export interface NamedShape extends Item { shape: Shape; turn: number; choices: Shape[] }
/** The angle in degrees, and how far round the whole drawing is turned. "both" prints numbers from each end of the protractor, and "left" measures from the left. */
export interface AngleItem extends Item { angle: number; turn: number; both: boolean; left: boolean; choices: Shape[] }
/** Corners in cm, clockwise from the top left. "marked" has the sides with a number on them, by the corner they start from, and "sides3" the sides of a triangle in the same order. */
export interface FigureItem extends Item { points: Point[]; marked: number[]; sides3?: [number, number, number]; height?: number; r: number; hi: number }

/** How many ways each is drawn. */
const WAYS: Record<string, number> = { circle: 1, sphere: 1 };

export function namedShapes(ctx: Ctx): Stream {
  const rng = ctx.rng('namedShapes');
  const all = list.filter((s) => ctx.many('what').includes(s.what));
  const decks: Record<string, () => { shape: Shape; turn: number }> = {};
  return lineUp(ctx, (kind): NamedShape | undefined => {
    // A solid has no sides to count, and nor has a circle.
    const fit = kind === 'countSides' ? all.filter((s) => s.sides) : all;
    if (!fit.length) return undefined;
    decks[kind] ??= (() => {
      // Every shape comes once before any comes again, drawn another way.
      const orders = range(0, 2).flatMap((turn) => rng.shuffle(fit.filter((s) => turn < (WAYS[s.id] ?? 3))).map((shape) => ({ shape, turn })));
      return () => orders.shift()!;
    })();
    const next = decks[kind]();
    if (!next) return undefined;
    // A square is also a rectangle, so that would not be a wrong answer.
    const wrong = rng.shuffle(list.filter((s) => s.what === next.shape.what && s !== next.shape && !(next.shape.id === 'square' && s.id === 'rectangle') && !(next.shape.id === 'cube' && s.id === 'cuboid')));
    return { ...base(kind, `${kind}${next.shape.id}${next.turn}`), ...next, choices: rng.shuffle([next.shape, ...wrong.slice(0, 2)]), reviewed: next.shape.reviewed };
  });
}

const ANGLES = list.filter((s) => s.what === 'angle');
export function angles(ctx: Ctx): Stream {
  const rng = ctx.rng('angles');
  const step = Number(ctx.one('step'));
  const both = ctx.one('scale') === 'both';
  const read = rounds(rng, range(2, 180 / step - 2).map((n) => n * step));
  const sort = rounds(rng, ['acute', 'right', 'obtuse']);
  return lineUp(ctx, (kind): AngleItem => {
    // By eye, 85 degrees could be a right angle, so only clear ones are asked about.
    const angle = kind !== 'angleName' ? read() : { acute: () => 5 * rng.int(5, 14), right: () => 90, obtuse: () => 5 * rng.int(22, 32) }[sort()]!();
    const turn = kind === 'angleName' ? 15 * rng.int(0, 23) : 0;
    const left = both && kind !== 'angleName' && rng.next() < 0.5;
    // Reading 60 degrees and drawing 60 degrees on one sheet would only be the same again.
    return { ...base(kind, kind === 'angleName' ? `n${angle}:${turn}` : `${angle}`), angle, turn, both, left, choices: kind === 'angleName' ? ANGLES : [], reviewed: kind !== 'angleName' || ANGLES.every((a) => a.reviewed) };
  });
}

/** A rectangle with a smaller one cut out of its bottom right corner, turned over so that the gap can be at any corner. */
function ell(rng: Rng, w: number, h: number): Point[] | undefined {
  const cut = (n: number) => { const fit = range(1, n - 1).filter((c) => c >= n * 0.3 && c <= n * 0.7); return fit.length ? rng.one(fit) : 0; };
  const [cw, ch] = [cut(w), cut(h)];
  if (!cw || !ch) return undefined;
  let points: Point[] = [[0, 0], [w, 0], [w, h - ch], [w - cw, h - ch], [w - cw, h], [0, h]];
  if (rng.next() < 0.5) points = points.map(([x, y]): Point => [w - x, y]).reverse();
  if (rng.next() < 0.5) points = points.map(([x, y]): Point => [x, h - y]).reverse();
  return points;
}
const box = (w: number, h: number): Point[] => [[0, 0], [w, 0], [w, h], [0, h]];
/** What fits on the printed squares. */
export const SQUARES: Point = [10, 5];

/** With params.area, the area. Otherwise the perimeter. */
export function figures(ctx: Ctx): Stream {
  const rng = ctx.rng('figures');
  const area = Boolean(ctx.params.area);
  const [lo, hi] = ctx.range('num');
  const all = !area && ctx.one('marked') === 'all';
  const turns: Record<string, () => string> = {};
  const make = (kind: string, onSquares: boolean, figure: string): FigureItem | undefined => {
    const [w, h] = onSquares
      ? figure === 'square' ? Array(2).fill(rng.int(2, SQUARES[1])) : [rng.int(2, SQUARES[0] - 1), rng.int(2, SQUARES[1])]
      : figure === 'square' ? Array(2).fill(rng.int(lo, hi)) : [rng.int(lo, hi), rng.int(lo, hi)].sort((a, b) => b - a);
    const item = (points: Point[], r: number, more: Partial<FigureItem> = {}): FigureItem =>
      ({ ...base(kind, `${figure}${points.length > 4 ? points : [w, h]}:${more.sides3 ?? ''}`), points, marked: [], r, hi, ...more });
    if (figure === 'triangle') {
      if (onSquares) return undefined;
      if (area) {
        // Half of an odd number is not a whole number.
        if ((w * h) % 2 || h > w * 0.9 || h < w * 0.35) return undefined;
        const tip = w * rng.one([0.25, 0.3, 0.7]);
        return item([[tip, 0], [w, h], [0, h]], (w * h) / 2, { marked: [1], height: h });
      }
      const [a, b, c] = [w, h, rng.int(lo, hi)].sort((x, y) => y - x);
      // Long enough to meet, and not so flat that it is hard to see.
      if (b + c < a * 1.25) return undefined;
      const x = (a * a + b * b - c * c) / (2 * a);
      const up = Math.sqrt(b * b - x * x);
      return up < a * 0.35 ? undefined : item([[x, 0], [a, up], [0, up]], a + b + c, { marked: [0, 1, 2], sides3: [c, a, b] });
    }
    if (figure !== 'square' && (w === h || (!onSquares && w > h * 3))) return undefined;
    const points = figure === 'ell' ? ell(rng, w, h) : box(w, h);
    if (!points) return undefined;
    const size = (n: number) => { const [a, b] = [points[n], points[(n + 1) % points.length]]; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); };
    const sides = points.map((_, n) => size(n));
    const around = sides.reduce((a, b) => a + b);
    let marked = onSquares ? [] : all || figure === 'ell' ? sides.map((_, n) => n) : [0, 1];
    if (!all && !area && figure === 'ell') {
      // The two sides past the ends of the cut can be worked out from the others.
      const cut = points.findIndex(([x, y]) => x > 0 && x < w && y > 0 && y < h);
      marked = marked.filter((n) => n !== (cut + 4) % 6 && n !== (cut + 1) % 6);
    }
    const space = Math.abs(points.reduce((sum, [x, y], n) => { const [p, q] = points[(n + 1) % points.length]; return sum + x * q - p * y; }, 0)) / 2;
    return item(points, area ? space : around, { marked });
  };
  return lineUp(ctx, (kind) => {
    const onSquares = kind === 'rimSquares' || kind === 'areaSquares';
    const next = turns[kind] ??= rounds(rng, ctx.many('shapes'));
    for (let tries = 0; tries < 200; tries++) { const made = make(kind, onSquares, next()); if (made) return made; }
    return undefined;
  });
}
