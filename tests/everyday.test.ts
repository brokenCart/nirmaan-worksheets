import { describe, expect, test } from 'vitest';
import { called, everySheet, itemsOf, make, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
const numbersIn = (html: string) => (text(html).replace(/(\d),(?=\d)/g, '$1').match(/\d+/g) ?? []).map(Number);
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: x.view.answer(x.item, s.fmt) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());

test('numbers to 99,999: places, worth and commas', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s, item } of printed('M27')) {
    kinds.add(kind);
    const [lo, hi] = s.spec.values.num as [number, number];
    expect(item.n >= lo && item.n <= hi, called(s)).toBe(true);
    const digits = [...String(item.n)].map(Number);
    const grouped = item.n.toLocaleString('en-IN');
    if (kind === 'split5') { expect(numbersIn(done)).toEqual([item.n, ...digits]); expect(numbersIn(asked)).toEqual([item.n]); }
    if (kind === 'build5') { expect(numbersIn(done)).toEqual([...digits, item.n]); expect(numbersIn(asked)).toEqual(digits); }
    if (kind === 'expand5') { const [n, ...parts] = numbersIn(done); expect(sum(parts)).toBe(n); expect(parts.length).toBe(digits.length); }
    if (kind === 'commas') { expect(text(asked)).toBe(String(item.n)); expect(text(key)).toBe(grouped); }
    if (kind === 'worth5') {
      const [, before, digit] = asked.match(/<b>(.*)<u>(\d)<\/u>/)!;
      const after = asked.match(/<\/u>(.*?)<\/b>/)![1].replace(/,/g, '');
      expect(`${before.replace(/,/g, '')}${digit}${after}`).toBe(String(item.n));
      expect(numbersIn(key)[0]).toBe(Number(digit) * 10 ** after.length);
      expect(Number(digit)).toBeGreaterThan(0);
    }
  }
  seen(kinds, 'split5', 'build5', 'expand5', 'worth5', 'commas');
});

test('money: what is printed makes the amount, and only one choice is right', () => {
  const kinds = new Set<string>();
  const pieces = (html: string) => [...html.matchAll(/class="(?:coin|banknote)( taken-out)?">₹(\d+)/g)].map((m) => ({ on: Boolean(m[1]), v: Number(m[2]) }));
  for (const { kind, asked, done, key, s, item } of printed('M28')) {
    kinds.add(kind);
    const [lo, hi] = s.spec.values.amount as [number, number];
    expect(item.amount >= lo && item.amount <= hi, called(s)).toBe(true);
    for (const { v } of pieces(done)) expect(s.spec.values.cash, called(s)).toContain(String(v));
    if (kind === 'moneyCount') expect(numbersIn(key)).toEqual([sum(pieces(asked).map((p) => p.v))]);
    if (kind === 'moneyPick') {
      const all = pieces(asked).map((p) => p.v);
      const right = new Set<string>();
      for (let bits = 0; bits < 2 ** all.length; bits++) { const some = all.filter((_, i) => bits >> i & 1); if (sum(some) === item.amount) right.add(String(some.sort((a, b) => a - b))); }
      expect([...right], called(s)).toEqual([String(pieces(done).filter((p) => p.on).map((p) => p.v).sort((a, b) => a - b))]);
      expect(pieces(asked).some((p) => p.on)).toBe(false);
    }
    if (kind === 'moneyMake') {
      const ways = text(key).split('such as ')[1].split(' or ').map((w) => w.split(' + ').map(Number));
      expect(ways.map(sum)).toEqual([item.amount, item.amount]);
      expect(String(ways[0])).not.toBe(String(ways[1]));
    }
  }
  seen(kinds, 'moneyCount', 'moneyPick', 'moneyMake');
  expect(make('M28', { values: { amount: [1, 4], cash: ['500'] } }).stream.blocked?.text).toContain('Tick smaller');
});

test('clocks: the hands show the time in the key', () => {
  const kinds = new Set<string>();
  /** Where a hand points, in parts of a full turn from 12. */
  const turn = (html: string, cls: string) => { const [x, y] = html.match(new RegExp(`class="${cls}" d="M50 50L([\\d.]+) ([\\d.]+)`))!.slice(1).map(Number); return (Math.atan2(x - 50, 50 - y) / (2 * Math.PI) + 1) % 1; };
  const near = (a: number, b: number) => expect(Math.min(Math.abs(a - b), 1 - Math.abs(a - b))).toBeLessThan(0.002);
  for (const code of ['M29', 'M30']) for (const { kind, asked, done, key, s } of printed(code)) {
    kinds.add(kind);
    const every = { hour: 60, half: 30, quarter: 15, five: 5 }[s.spec.values.to as string]!;
    if (kind === 'howLong') {
      const [h1, m1, h2, m2, h, m] = numbersIn(done);
      expect(h * 60 + m, called(s)).toBe(h2 * 60 + m2 - h1 * 60 - m1);
      expect(numbersIn(key).slice(0, 2)).toEqual([h, m]);
      expect(h * 60 + m).toBeGreaterThan(0);
      expect(m).toBeLessThan(60);
      expect(m1 % every + m2 % every).toBe(0);
      continue;
    }
    const [h, m] = numbersIn(key);
    expect(h >= 1 && h <= 12 && m % every === 0, called(s)).toBe(true);
    near(turn(done, 'minutehand'), m / 60);
    near(turn(done, 'hourhand'), (h % 12 + m / 60) / 12);
    expect(asked.includes('minutehand')).toBe(kind === 'clockRead');
  }
  seen(kinds, 'clockRead', 'clockDraw', 'howLong');
});

describe('fractions', () => {
  test('the shape has as many parts as the fraction, and as many shaded', () => {
    const kinds = new Set<string>();
    for (const { kind, asked, done, key, s, item } of printed('M31')) {
      kinds.add(kind);
      expect(s.spec.values.parts, called(s)).toContain(String(item.parts));
      expect(item.top).toBeLessThan(item.parts);
      if (s.spec.values.top === 'one') expect(item.top).toBe(1);
      if (kind === 'fracOf') {
        const [part, top, parts, of] = numbersIn(key);
        expect(part * parts).toBe(top * of);
        expect(asked.match(/<svg/g)!.length).toBe(of);
        expect(done.match(/class="taken-out"/g)!.length).toBe(part);
        continue;
      }
      const cells = asked.includes('whole pie') ? asked.match(/<circle.*?d="(.*?)"/)![1].split('M').length - 1 : asked.match(/<rect/g)!.length;
      expect(cells, called(s)).toBe(item.parts);
      expect(done.match(/class="pencil"/g)!.length).toBe(item.top);
      // Every shaded part has lines in it, however thin it is.
      expect(done).not.toContain('class="pencil" d=""');
      expect(asked.includes('pencil')).toBe(kind === 'fracName');
    }
    seen(kinds, 'fracName', 'fracShade', 'fracOf');
  });
  test('the key accepts the simpler fraction too', () => {
    const keys = [...printed('M31')].filter((x) => x.kind === 'fracName').map((x) => text(x.key));
    expect(keys).toContain('2/4 or 1/2');
    expect(keys).toContain('3/4');
  });
});
