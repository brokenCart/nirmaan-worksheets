import { expect, test } from 'vitest';
import data from '../src/packs/maths/graphs.json';
import list from '../src/packs/maths/shapes.json';
import { called, everySheet, itemsOf, make, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: text(x.view.answer(x.item, s.fmt)) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());
type Point = [number, number];
const points = (d: string): Point[] => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const long = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d);
/** Between the arms at b, in degrees. */
const between = (a: Point, b: Point, c: Point) => { const [p, q] = [[a[0] - b[0], a[1] - b[1]], [c[0] - b[0], c[1] - b[1]]]; return (Math.acos((p[0] * q[0] + p[1] * q[1]) / Math.hypot(...p) / Math.hypot(...q)) * 180) / Math.PI; };

test('names of shapes: what is drawn has the sides it should, and one choice is right', () => {
  const kinds = new Set<string>();
  const names = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M41')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const shape = list.find((x) => key.endsWith(x.en))!;
    names.add(shape.id);
    expect(s.spec.values.what, say).toContain(shape.what);
    if (shape.sides) {
      const at = points(asked.match(/<path d="(M[^"]*Z)"/)![1]);
      expect(at.length, say).toBe(shape.sides);
      const lengths = at.map((p, i) => long(p, at[(i + 1) % at.length]));
      const angles = at.map((p, i) => between(at[(i + at.length - 1) % at.length], p, at[(i + 1) % at.length]));
      if (shape.sides === 4) for (const a of angles) expect(a, say).toBeCloseTo(90, 0);
      if (shape.id !== 'rectangle' && shape.id !== 'triangle') expect(Math.max(...lengths) - Math.min(...lengths), say).toBeLessThan(0.1);
      // Plainly not a square.
      if (shape.id === 'rectangle') expect(Math.max(...lengths) / Math.min(...lengths), say).toBeGreaterThan(1.6);
    }
    if (kind === 'countSides') { expect(key.startsWith(`${shape.sides}, ${shape.sides} `), say).toBe(true); expect(text(done).match(/\d/g), say).toEqual([`${shape.sides}`, `${shape.sides}`]); continue; }
    const choices = [...asked.matchAll(/class="pickme">([^<]+)</g)].map((m) => m[1]);
    expect([choices.length, new Set(choices).size], say).toEqual([3, 3]);
    expect([...done.matchAll(/ringed">([^<]+)</g)].map((m) => m[1]), say).toEqual([shape.hi]);
    // A square is a rectangle too, and a cube a cuboid.
    if (shape.id === 'square') expect(choices).not.toContain('आयत');
    if (shape.id === 'cube') expect(choices).not.toContain('घनाभ');
  }
  seen(kinds, 'nameShape', 'countSides');
  expect(names.size).toBe(11);
});

test('angles: as drawn, as named, and as read off the protractor', () => {
  const kinds = new Set<string>();
  const sorts = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M42')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    if (kind === 'angleName') {
      const [tip, a, , b] = points(asked.match(/<path d="([^"]*)"/)![1]);
      const angle = between(a, tip, b);
      const right = Math.abs(angle - 90) < 1 ? 'right' : angle < 90 ? 'acute' : 'obtuse';
      sorts.add(right);
      if (right !== 'right') expect(Math.abs(angle - 90), say).toBeGreaterThan(15);
      expect(key.endsWith(list.find((x) => x.id === right)!.en), say).toBe(true);
      expect([...done.matchAll(/ringed">([^<]+)</g)].map((m) => m[1]), say).toEqual([list.find((x) => x.id === right)!.hi]);
      continue;
    }
    const angle = Number(key.replace('°', ''));
    const { step, scale } = s.spec.values as Record<string, string>;
    expect(angle % Number(step), say).toBe(0);
    const arms = (html: string) => points(html.match(/class="arms" d="([^"]*)"/)![1]);
    const [tip, base, , end] = arms(kind === 'angleRead' ? asked : done);
    expect(between(base, tip, end), say).toBeCloseTo(angle, 0);
    if (kind === 'angleDraw') expect(arms(asked).length, say).toBe(2);
    // Start at the 0 the first arm lies on, and count along those numbers to the other arm.
    const left = base[0] < tip[0];
    if (scale === 'one') expect(left, say).toBe(false);
    const cls = scale === 'both' && !left ? 'inner' : 'outer';
    const marks = [...asked.matchAll(new RegExp(`<text class="${cls}" x="([\\d.]+)" y="([\\d.]+)">(\\d+)<`, 'g'))].map((m) => ({ at: [Number(m[1]), Number(m[2]) - 1] as Point, n: Number(m[3]) }));
    expect(marks.length, say).toBe(19);
    for (const m of marks) expect(between(base, tip, m.at), say).toBeCloseTo(m.n, 0);
  }
  seen(kinds, 'angleName', 'angleRead', 'angleDraw');
  expect(sorts.size).toBe(3);
});

const area = (at: Point[]) => Math.abs(at.reduce((n, [x, y], i) => { const [p, q] = at[(i + 1) % at.length]; return n + x * q - p * y; }, 0)) / 2;
const around = (at: Point[]) => at.reduce((n, p, i) => n + long(p, at[(i + 1) % at.length]), 0);
test.each([['M43', 'rimSquares', 'rimSides'], ['M44', 'areaSquares', 'areaSides']])('%s: the answer fits the drawing, and there is enough marked to work it out', (code, squares, sides) => {
  const kinds = new Set<string>();
  const sorts = new Set<string>();
  for (const { kind, asked, done, key, s } of printed(code)) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const { shapes, num, marked } = s.spec.values as Record<string, any>;
    const r = Number(key.match(/^\d+/)![0]);
    expect(Number(text(done).match(/(\d+) (वर्ग )?सेमी$/)![1]), say).toBe(r);
    const at = points(asked.match(/class="edge" d="([^"]*)"/)![1]);
    const same = Math.abs(long(at[0], at[1]) - long(at[1], at[2])) < 0.05;
    const shape = at.length === 3 ? 'triangle' : at.length === 6 ? 'ell' : same ? 'square' : 'rect';
    sorts.add(shape);
    expect(shapes, say).toContain(shape);
    if (kind === squares) {
      const cells = at.map(([x, y]): Point => [x / 6, y / 6]);
      for (const p of cells) for (const n of p) expect(Number.isInteger(n) && n >= 0, say).toBe(true);
      expect(cells.every(([x, y]) => x <= 12 && y <= 6), say).toBe(true);
      expect(code === 'M43' ? around(cells) : area(cells), say).toBeCloseTo(r, 5);
      continue;
    }
    // The drawing is to scale. Each number belongs to the side it is nearest to.
    const labels = [...asked.matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)" text-anchor="\w+">(\d+)</g)].map((m) => Number(m[3]));
    const mm = at.map((p, i) => long(p, at[(i + 1) % at.length]));
    if (shape === 'triangle' && code === 'M44') {
      const [high, wide] = labels;
      expect(r, say).toBe((wide * high) / 2);
      expect((2 * area(at)) / mm[1] / mm[1], say).toBeCloseTo(high / wide, 1);
    } else {
      expect(labels.length, say).toBe(shape === 'triangle' ? 3 : shape === 'ell' ? (code === 'M44' || marked === 'all' ? 6 : 4) : code === 'M43' && marked === 'all' ? 4 : 2);
      // One scale turns every marked side into its number.
      const scale = Math.max(...mm) / Math.max(...labels);
      const left = mm.map((m) => m / scale);
      for (const n of labels) { const k = left.findIndex((x) => Math.abs(x - n) < 0.15); expect(k, say).toBeGreaterThanOrEqual(0); left.splice(k, 1); }
      const real = at.map(([x, y]): Point => [x / scale, y / scale]);
      const want = code === 'M43' ? around(real) : area(real);
      expect(Math.abs(want - r) / r, say).toBeLessThan(0.02);
    }
    expect(Math.max(...labels) <= num[1], say).toBe(true);
  }
  seen(kinds, squares, sides);
  expect(sorts.size).toBe(4);
});

test('graphs: every answer can be read off the graph', () => {
  const asks = new Set<string>();
  for (const s of everySheet('M50', 60)) {
    if (s.stream.blocked) continue;
    const html = s.stream.intro!.html(s.fmt);
    const scale = Number(s.spec.values.scale);
    const names = data.boards.flatMap((b) => b.things);
    const counts: Record<string, number> = {};
    if (s.spec.values.look === 'bars') {
      const steps = [...html.matchAll(/class="step" x="[\d.]+" y="([\d.]+)">(\d+)</g)].map((m) => [Number(m[1]) - 1.8, Number(m[2])]);
      const labels = [...html.matchAll(/<text x="[\d.]+" y="[\d.]+">([^<]+)</g)].map((m) => m[1]);
      const tops = [...html.matchAll(/class="hatched" x="\d+" y="([\d.]+)"/g)].map((m) => Number(m[1]));
      labels.forEach((l, i) => { counts[l] = steps.find(([y]) => Math.abs(y - tops[i]) < 0.01)![1]; });
      expect(steps.map((x) => x[1])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => k * scale));
    } else {
      const each = Number(text(html).match(/= (\d+) बच्च/)![1]);
      for (const [, name, row] of html.matchAll(/<b>([^<]+)<\/b><span>(.*?)<\/span>/g)) counts[name] = (row.split('class="face"').length - 1) * each;
    }
    const ranked = Object.entries(counts).sort((a, b) => a[1] - b[1]);
    expect([ranked.length, new Set(Object.values(counts)).size]).toEqual([5, 5]);
    for (const { item, view } of itemsOf(s)) {
      const asked = text(view.question(item, s.fmt));
      const key = text(view.answer(item, s.fmt));
      const id = data.asks.find((a) => item.key.startsWith(`${a.id}:`))!.id;
      asks.add(id);
      const inIt = names.filter((t) => asked.split(/[ ?]/).some((w) => w === t.hi || w === t.than)).map((t) => counts[t.hi]);
      const want = { one: inIt[0], most: ranked[4][0], least: ranked[0][0], gap: Math.abs(inIt[0] - inIt[1]), both: inIt[0] + inIt[1], all: ranked.reduce((n, x) => n + x[1], 0) }[id];
      expect(key, `${called(s)} ${asked}`).toBe(String(want));
      if (id === 'gap') { const [than, more] = [names.find((t) => asked.startsWith(`${t.than} से`))!, names.find((t) => asked.includes(`को ${t.hi} पसंद`))!]; expect(counts[more.hi]).toBeGreaterThan(counts[than.hi]); }
    }
  }
  expect([...asks].sort()).toEqual(data.asks.map((a) => a.id).sort());
});

test('a graph is on every page of its sheet', () => {
  const s = make('M50', { level: 'harder', count: 25, pages: 3 });
  expect(s.pages.length).toBeGreaterThan(1);
  expect(s.pages.every((p) => p.blocks[0].intro)).toBe(true);
});
