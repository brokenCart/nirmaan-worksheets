import { expect, test } from 'vitest';
import { called, everySheet, itemsOf, make, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
const numbersIn = (html: string) => (text(html).match(/\d+/g) ?? []).map(Number);
const same = ([a, b]: number[], [c, d]: number[]) => a * d === b * c;
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: x.view.answer(x.item, s.fmt) };
}
/** Each bar as [parts shaded, parts]. */
const bars = (html: string) => [...html.matchAll(/<svg class="whole".*?<\/svg>/g)].map(([b]) => [b.split('class="pencil"').length - 1, b.split('<rect').length - 1, b.split('class="crossed"').length - 1]);
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());

test('equal fractions are equal, and the bars show them', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M32')) {
    kinds.add(kind);
    const [a, b, c, d] = numbersIn(done);
    expect(same([a, b], [c, d]) && c > a, called(s)).toBe(true);
    expect(numbersIn(asked).length).toBe(3);
    expect(numbersIn(key).slice(1)).toEqual([a, b, c, d]);
    // The answer is the number that is missing from the question.
    const left = numbersIn(asked);
    expect(numbersIn(key)[0]).toBe(left[2] === c && c !== d && asked.lastIndexOf('box') > asked.lastIndexOf(`>${c}<`) ? d : c);
    if (kind === 'equalBars') {
      expect(bars(asked).map((x) => x.slice(0, 2))).toEqual([[a, b], [0, d]]);
      expect(bars(done).map((x) => x.slice(0, 2))).toEqual([[a, b], [c, d]]);
      expect(done).not.toContain('class="pencil" d=""');
    }
  }
  seen(kinds, 'equalBars', 'equalNums');
});

test('comparing fractions: the right sign, and only the sort of pair chosen', () => {
  const kinds = new Set<string>();
  const signs = new Set<string>();
  for (const { kind, asked, key, s } of printed('M33')) {
    kinds.add(kind);
    const [a, b, c, d] = numbersIn(asked);
    const sign = text(key).match(/[<>=]/)![0];
    signs.add(sign);
    expect(sign, called(s)).toBe(a * d < c * b ? '<' : a * d > c * b ? '>' : '=');
    const like = b === d ? 'parts' : a === c ? 'top' : 'other';
    expect(s.spec.values.like, called(s)).toContain(like);
    if (kind === 'biggerBars') expect(bars(asked).map((x) => x.slice(0, 2))).toEqual([[a, b], [c, d]]);
  }
  seen(kinds, 'biggerBars', 'biggerNums');
  expect(signs.size).toBe(3);
});

test('adding and subtracting fractions: right answers, no more than a whole, and the simpler one in the key', () => {
  const kinds = new Set<string>();
  const keys = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M34')) {
    kinds.add(kind);
    const [a, p, b, q, r, t, ...simple] = numbersIn(key);
    const plus = text(key).includes('+');
    keys.add(text(key));
    expect(s.spec.values.ops, called(s)).toContain(plus ? '+' : '-');
    expect([p, q, t]).toEqual([p, p, p]);
    expect(r).toBe(plus ? a + b : a - b);
    expect(r > 0 && r <= p, called(s)).toBe(true);
    if (simple.length) expect(same([r, t], [simple[0], simple[1] ?? 1])).toBe(true);
    expect(numbersIn(asked)).toEqual([a, p, b, p]);
    expect(numbersIn(done)).toEqual([a, p, b, p, r, p]);
    if (kind === 'addBars') { expect(bars(asked)).toEqual([[a, p, 0]]); expect(bars(done)).toEqual([plus ? [r, p, 0] : [a, p, b]]); }
  }
  seen(kinds, 'addBars', 'addNums');
  expect([...keys].some((k) => / = (\d+)\/\1 or 1$/.test(k))).toBe(true);
});

test('each question type gets every sort of question', () => {
  for (let seed = 1; seed < 20; seed++) {
    const sorts = (code: string, sortOf: (i: any) => string) => {
      const found = new Set(itemsOf(make(code, { level: 'harder', seed, count: 30, pages: 4 })).map((x) => `${x.kind} ${sortOf(x.item)}`));
      expect(found.size, `${code} ${[...found]}`).toBe(4);
    };
    sorts('M34', (i) => i.sign);
    sorts('M33', (i) => (i.a.parts === i.b.parts ? 'parts' : 'top'));
  }
});

test('shape patterns repeat what was chosen, and show enough of it', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, key, item, s } of printed('M35')) {
    kinds.add(kind);
    const { row, gaps, choices } = item;
    // Named A, B, C in the order they come.
    const names = [...new Set(row as string[])];
    const letters = row.map((x: string) => 'ABC'[names.indexOf(x)]).join('');
    const fits = (s.spec.values.unit as string[]).filter((u) => u.repeat(9).startsWith(letters));
    expect(fits.length, `${called(s)} ${letters}`).toBeGreaterThan(0);
    // What is printed goes on in one way only, whatever may repeat.
    const units = ['AB', 'AAB', 'ABB', 'ABC', 'AABB'].filter((u) => [...u.repeat(9)].slice(0, row.length).every((c, i) => gaps.includes(i) || c === letters[i]));
    expect(new Set(units.map((u) => gaps.map((g: number) => u.repeat(9)[g]).join())).size, letters).toBe(1);
    expect(text(key)).toBe(gaps.map((g: number) => row[g]).join(', '));
    const drawn = asked.match(/class="figure"/g)!.length;
    expect(drawn).toBe(row.length - gaps.length + choices.length);
    if (kind === 'shapePick') { expect(new Set(choices).size).toBe(3); expect(choices.filter((c: string) => c === row[gaps[0]]).length).toBe(1); }
  }
  seen(kinds, 'shapeNext', 'shapePick', 'shapeGap');
});

test('number patterns: inside the range, with only one rule that fits', () => {
  const kinds = new Set<string>();
  /** Every simple rule that fits the numbers printed, as the whole row it makes. */
  const fitting = (row: number[], gaps: number[]) => {
    const [a, b] = row;
    const made = [row.map((_, i) => a + i * (b - a)), row.map((_, i) => a * 2 ** i), row.map((_, i) => a + i * (b - a) + (i * (i - 1)) / 2)];
    return new Set(made.filter((m) => m.every((n, i) => gaps.includes(i) || n === row[i])).map(String));
  };
  for (const { kind, asked, key, item, s } of printed('M36')) {
    kinds.add(kind);
    const { row, gaps } = item;
    const [lo, hi] = s.spec.values.num as [number, number];
    expect(row.every((n: number) => n >= lo && n <= hi), called(s)).toBe(true);
    expect([...fitting(row, gaps)], called(s)).toEqual([String(row)]);
    expect(numbersIn(asked)).toEqual(row.filter((_: number, i: number) => !gaps.includes(i)));
    if (kind !== 'numRule') { expect(numbersIn(key)).toEqual(gaps.map((g: number) => row[g])); continue; }
    const [, sign, by] = text(key).match(/^([+−×])(\d+)$/)!;
    row.slice(1).forEach((n: number, i: number) => expect(n).toBe(sign === '+' ? row[i] + Number(by) : sign === '−' ? row[i] - Number(by) : row[i] * Number(by)));
  }
  seen(kinds, 'numNext', 'numGap', 'numRule');
  expect(make('M36', { values: { num: [1, 5], by: [50, 60] } }).stream.blocked?.text).toContain('Change the numbers');
});
