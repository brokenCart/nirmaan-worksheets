import { expect, test } from 'vitest';
import { called, everySheet, itemsOf, make, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: text(x.view.answer(x.item, s.fmt)) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());
const numbersIn = (html: string) => (text(html).match(/\d+(\.\d+)?/g) ?? []).map(Number);
/** "7/5" or "1 2/5" or "2" as [top, bottom]. */
const read = (s: string): [number, number] => {
  const [, whole, top, parts] = s.trim().match(/^(?:(\d+)(?: |$))?(?:(\d+)\/(\d+))?$/)!;
  return [Number(whole ?? 0) * Number(parts ?? 1) + Number(top ?? 0), Number(parts ?? 1)];
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Adds up "1/2 − 1/4 + 1/3" from left to right, giving the answer and the least it was on the way. */
function work(side: string) {
  const bits = side.trim().split(/ ([+−]) /);
  let [t, p] = read(bits[0]);
  const on = [t / p];
  for (let i = 1; i < bits.length; i += 2) {
    const [a, b] = read(bits[i + 1]);
    [t, p] = [t * b + (bits[i] === '+' ? 1 : -1) * a * p, p * b];
    on.push(t / p);
  }
  return { r: [t, p] as [number, number], least: Math.min(...on), terms: (bits.length + 1) / 2, signs: bits.filter((_, i) => i % 2), parts: bits.filter((_, i) => !(i % 2)).map((x) => read(x)[1]) };
}
const same = ([a, b]: [number, number], [c, d]: [number, number]) => a * d === b * c;
/** Each bar as [parts shaded, parts, parts crossed out]. */
const bars = (html: string) => [...html.matchAll(/<svg class="whole".*?<\/svg>/g)].map(([b]) => [b.split('class="pencil"').length - 1, b.split('<rect').length - 1, b.split('class="crossed"').length - 1]);

test.each([['M34', ['addBars', 'addNums']], ['M40', ['unlikeSteps', 'unlikeNums']]] as const)('%s: every way the key writes the answer is right, and the settings are obeyed', (code, all) => {
  const kinds = new Set<string>();
  const ways = new Set<string>();
  for (const { kind, asked, done, key, s } of printed(code)) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const { values } = s.spec as { values: Record<string, any> };
    const [sum, ...rest] = key.split(' = ');
    const { r, least, terms, signs, parts } = work(sum);
    const answers = rest.pop()!.split(' or ');
    for (const a of answers) expect(same(read(a), r), say).toBe(true);
    // The last one is as simple as it can be.
    const last = answers[answers.length - 1].match(/(\d+)\/(\d+)$/);
    if (last) expect([gcd(+last[1], +last[2]), +last[1] < +last[2]], say).toEqual([1, true]);
    expect(least, say).toBeGreaterThan(0);
    for (const x of signs) expect(values.ops, say).toContain(x === '+' ? '+' : '-');
    if (values.terms !== 'mix') expect(String(terms), say).toBe(values.terms);
    if (values.most === 'one') expect(r[0] <= r[1], say).toBe(true);
    // What is printed is the same sum, with the first way of writing the answer in the boxes.
    const given = [...sum.matchAll(/\d+/g)].map((m) => Number(m[0]));
    expect(numbersIn(asked), say).toEqual(given);
    const boxes = numbersIn(done).slice(given.length);
    expect(boxes.slice(-2), say).toEqual([...answers[0].split('/').map(Number)]);
    if (code === 'M34') {
      expect(new Set(parts).size, say).toBe(1);
      expect(values.parts, say).toContain(String(parts[0]));
    } else {
      expect(new Set(parts).size, say).toBeGreaterThan(1);
      expect(parts.every((p) => p >= values.parts[0] && p <= values.parts[1]), say).toBe(true);
      const [step] = rest;
      const over = work(step);
      expect(same(over.r, r) && new Set(over.parts).size === 1 && over.parts[0] <= 60, say).toBe(true);
      if (values.like === 'into') expect(over.parts[0], say).toBe(Math.max(...parts));
      expect(boxes.slice(0, -2), say).toEqual(kind === 'unlikeSteps' ? [...step.matchAll(/\d+/g)].map((m) => Number(m[0])) : []);
    }
    if (kind === 'addBars') {
      const tops = sum.split(/ [+−] /).map((x) => read(x)[0]);
      const [plus, minus] = ['+', '−'].map((x) => tops.slice(1).reduce((n, t, i) => n + (signs[i] === x ? t : 0), 0));
      expect(bars(asked), say).toEqual([[tops[0], parts[0], 0]]);
      expect(bars(done), say).toEqual([[tops[0] + plus, parts[0], minus]]);
      expect(tops[0] + plus, say).toBeLessThanOrEqual(parts[0]);
    }
    ways.add(`${terms} ${signs.join('')}`).add(answers.length > 1 && /^\d+ \d/.test(answers[answers.length - 1]) ? 'mixed number' : 'simple');
  }
  seen(kinds, ...all);
  expect([...ways].sort()).toEqual(['2 +', '2 −', '3 ++', '3 +−', '3 −+', '3 −−', 'mixed number', 'simple']);
});

test('decimals: the picture, the fraction and the decimal agree, and bigger is bigger', () => {
  const kinds = new Set<string>();
  const signs = new Set<string>();
  for (const { kind, asked, key, item, s } of printed('M47')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const places = s.spec.values.places as string[];
    const long = (n: string) => String(10 ** n.split('.')[1].length);
    if (kind === 'decBigger') {
      const [a, sign, b] = key.split(' ');
      expect(sign, say).toBe(+a < +b ? '<' : +a > +b ? '>' : '=');
      expect(a, say).not.toBe(b);
      for (const n of [a, b]) if (sign !== '=') expect(places, say).toContain(long(n));
      signs.add(sign);
      continue;
    }
    const ways = key.split(' = ').flatMap((x) => x.split(' or '));
    const values = ways.map((w) => (w.includes('/') ? read(w)[0] / read(w)[1] : Number(w)));
    expect(new Set(values).size, say).toBe(1);
    expect(places, say).toContain(String(item.parts));
    if (kind === 'decName') expect(shadedOf(asked, item.parts), say).toBeCloseTo(values[0], 5);
  }
  seen(kinds, 'decName', 'decWrite', 'decSplit', 'decBigger');
  expect(signs.size).toBe(3);
});
/** How much of a bar of ten or a square of a hundred is shaded. */
function shadedOf(html: string, parts: number) {
  if (parts === 10) { const [[on, all]] = bars(html); return on / all; }
  return [...html.matchAll(/class="hatched" x="\d+" y="\d+" width="(\d+)" height="(\d+)"/g)].reduce((n, [, w, h]) => n + +w * +h, 0) / 10000;
}

test('adding and subtracting decimals: right answers, points in line, and the settings are obeyed', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M48')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const { ops, places, num, carry } = s.spec.values as Record<string, any>;
    const [, a, sign, b, r, short] = key.match(/^([\d.]+) ([+−]) ([\d.]+) = ([\d.]+)(?: or ([\d.]+))?$/)!;
    const h = (n: string) => Math.round(Number(n) * 100);
    expect(h(r), say).toBe(sign === '+' ? h(a) + h(b) : h(a) - h(b));
    if (short) expect(Number(short), say).toBe(Number(r));
    expect(h(r), say).toBeGreaterThan(0);
    expect(ops, say).toContain(sign === '+' ? '+' : '-');
    expect([a, b].map((n) => n.split('.')[1].length).sort().join(''), say).toBe({ 1: '11', 2: '22', mix: '12' }[places as string]);
    for (const n of [a, b]) expect(Math.floor(+n) >= num[0] && Math.floor(+n) <= num[1], say).toBe(true);
    const carried = [1, 10, 100, 1000, 10000].some((p) => { const [x, y] = [a, b].map((n) => Math.floor(h(n) / p) % 10); return sign === '+' ? x + y > 9 : x < y; });
    if (carry !== 'any') expect(carried, say).toBe(carry === 'yes');
    if (kind === 'decColumn') {
      // Read down the columns: every point is in the same one.
      const wide = html(asked).length / 2;
      const rows = html(done);
      const at = [0, 1, 2].map((k) => rows.slice(k * wide, (k + 1) * wide));
      expect(new Set(at.map((x) => x.indexOf('.'))).size, say).toBe(1);
      expect(at.map((x) => x.join('').replace(/[+−]/, '')), say).toEqual([a, b, r]);
    }
  }
  seen(kinds, 'decColumn', 'decSum');
  /** What is in each cell of a sum written one below the other. */
  function html(x: string) { return [...x.matchAll(/<(?:i|span)>([^<]*)<\/(?:i|span)>/g)].map((m) => m[1]); }
});

test('percentages', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M49')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const { step, of } = s.spec.values as Record<string, any>;
    const pct = Number(key.match(/(\d+)%/)![1]);
    expect(pct % step === 0 && pct > 0 && pct < 100, say).toBe(true);
    if (kind === 'pctName') { expect(shadedOf(asked, 100), say).toBeCloseTo(pct / 100, 5); expect(numbersIn(done), say).toEqual([pct]); }
    if (kind === 'pctFrac') for (const way of key.split(' = ')[1].split(' or ')) expect(same(read(way), [pct, 100]), say).toBe(true);
    if (kind === 'pctOf') {
      const [r, , all] = numbersIn(key);
      expect(r * 100, say).toBe(pct * all);
      expect(all >= of[0] && all <= of[1], say).toBe(true);
      expect(numbersIn(done), say).toEqual([all, pct, r]);
    }
  }
  seen(kinds, 'pctName', 'pctFrac', 'pctOf');
});

test('a sheet with + and − has both, for every type of question', () => {
  for (const code of ['M34', 'M40', 'M48']) for (let seed = 1; seed < 15; seed++) {
    const all = make(code, { level: 'harder', seed }).skill.kinds.options;
    const s = make(code, { level: 'harder', seed, count: 30, pages: 5, values: { kinds: all } });
    for (const kind of all) {
      const signs = itemsOf(s).filter((x) => x.kind === kind).map((x) => text(x.view.answer(x.item, s.fmt)));
      for (const sign of [' + ', ' − ']) expect(signs.some((k) => k.includes(sign)), `${called(s)} ${kind}`).toBe(true);
    }
  }
});
