import { expect, test } from 'vitest';
import list from '../src/packs/maths/measures.json';
import { called, everySheet, itemsOf, make, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
const SMALL: Record<string, [string, number]> = { mm: ['length', 1], cm: ['length', 10], m: ['length', 1000], km: ['length', 1e6], g: ['weight', 1], kg: ['weight', 1000], ml: ['capacity', 1], l: ['capacity', 1000] };
const HINDI: Record<string, string> = { मिमी: 'mm', सेमी: 'cm', मी: 'm', किमी: 'km', ग्राम: 'g', किग्रा: 'kg', मिली: 'ml', लीटर: 'l' };
/** "2 kg 50 g" as one number of the smallest unit. */
const worth = (side: string) => {
  const bits = side.replace(/(\d),(?=\d)/g, '$1').trim().split(' ');
  let sum = 0;
  for (let i = 0; i < bits.length; i += 2) sum += Number(bits[i]) * SMALL[HINDI[bits[i + 1]] ?? bits[i + 1]][1];
  expect(sum, side).toBeGreaterThan(0);
  return sum;
};
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: text(x.view.answer(x.item, s.fmt)) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());

test('the ruler: what is drawn is as long as the key says, and stays on the ruler', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M37')) {
    kinds.add(kind);
    const [, cm, mm = '0'] = key.match(/^(\d+) cm(?: (\d+) mm)?$/)!;
    const long = Number(cm) * 10 + Number(mm);
    const html = kind === 'rulerRead' ? asked : done;
    const [from, to] = kind === 'rulerRead'
      ? (([x, w]) => [x, x + w])(html.match(/class="strip" x="(\d+)" y="2" width="(\d+)"/)!.slice(1).map(Number))
      : html.match(/class="drawnline" d="M(\d+) 9H(\d+)"/)!.slice(1).map(Number);
    expect(to - from, called(s)).toBe(long);
    // Where 0 and 10 are printed.
    const at = (n: number) => Number(html.match(new RegExp(`<text x="(\\d+)" y="\\d+">${n}</text>`))![1]);
    expect(from >= at(0) && to <= at(10), called(s)).toBe(true);
    if (s.spec.values.start === 'zero' || kind === 'rulerDraw') expect(from).toBe(at(0));
    if (s.spec.values.to === 'cm') expect(mm).toBe('0');
    if (kind === 'rulerDraw') expect(asked).not.toContain('drawnline');
  }
  seen(kinds, 'rulerRead', 'rulerDraw');
});

test('choosing a unit: one right choice, two wrong ones, and one of those measures the same sort of thing', () => {
  expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  expect(new Set(list.map((x) => x.text)).size).toBe(list.length);
  for (const x of list) {
    expect(SMALL[x.unit][0], x.id).toBe(x.what);
    expect(new Set([x.unit, ...x.wrong]).size, x.id).toBe(3);
    // Near enough to be arguable would be unfair: a wrong unit is at least 100 times too big or too small, or 10 times bigger.
    const same = x.wrong.filter((w) => SMALL[w][0] === x.what);
    expect(same.length, x.id).toBeGreaterThan(0);
    for (const w of same) { const by = SMALL[w][1] / SMALL[x.unit][1]; expect(by >= 100 || by <= 0.001, `${x.id} ${w}`).toBe(true); }
  }
  for (const { item, s } of printed('M38')) expect(s.spec.values.what, called(s)).toContain(list.find((x) => x.id === item.key)!.what);
});

test('changing units: both sides are the same amount, and only the units chosen are used', () => {
  const kinds = new Set<string>();
  const signs = new Set<string>();
  for (const { kind, done, key, item, s } of printed('M39')) {
    kinds.add(kind);
    const line = text(done);
    const sign = line.match(/[<>=]/)![0];
    const [a, b] = line.split(sign).map(worth);
    expect(a === b ? '=' : a < b ? '<' : '>', `${called(s)} ${line}`).toBe(sign);
    const [c, d] = key.split(sign).map(worth);
    expect([c, d], key).toEqual([a, b]);
    expect(s.spec.values.units, called(s)).toContain(item.big);
    const [lo, hi] = s.spec.values.num as [number, number];
    expect(item.whole >= lo && item.whole <= hi, called(s)).toBe(true);
    if (kind === 'unitBigger') signs.add(sign);
  }
  seen(kinds, 'unitDown', 'unitUp', 'unitMixed', 'unitSplit', 'unitBigger');
  expect(signs.size).toBe(3);
});

test('every kind of question gets every unit', () => {
  for (let seed = 1; seed < 15; seed++) for (const kind of ['unitDown', 'unitUp']) {
    const s = make('M39', { seed, count: 20, pages: 3 });
    expect(new Set(itemsOf(s).filter((x) => x.kind === kind).map((x) => x.item.big)).size, called(s)).toBe(2);
  }
});
