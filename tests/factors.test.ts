import { expect, test } from 'vitest';
import { called, everySheet, itemsOf, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: text(x.view.answer(x.item, s.fmt)) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());
const numbersIn = (html: string) => (text(html).match(/\d+/g) ?? []).map(Number);
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

test('factors, multiples and prime numbers', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M45')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const { num, of } = s.spec.values as Record<string, [number, number]>;
    const [n, ...found] = numbersIn(key);
    const [first, ...among] = numbersIn(asked);
    const ringed = [...done.matchAll(/ringed">(\d+)</g)].map((m) => Number(m[1])).sort((a, b) => a - b);
    const inside = (x: number, [lo, hi]: [number, number]) => expect(x >= lo && x <= hi, say).toBe(true);
    if (kind === 'primePick') {
      const all = [first, ...among];
      const prime = all.filter((x) => upTo(x).filter((d) => x % d === 0).length === 2).sort((a, b) => a - b);
      expect([[n, ...found], ringed], say).toEqual([prime, prime]);
      expect([all.length, new Set(all).size], say).toEqual([6, 6]);
      expect(prime.length > 1 && prime.length < 5, say).toBe(true);
      all.forEach((x) => inside(x, num));
      continue;
    }
    expect(first, say).toBe(n);
    inside(n, kind === 'factorsOf' ? num : of);
    if (kind === 'multiplePick') {
      const right = among.filter((x) => x % n === 0).sort((a, b) => a - b);
      expect([found, ringed], say).toEqual([right, right]);
      expect([new Set(among).size, right.length > 1 && right.length < 5], say).toEqual([6, true]);
    } else expect(found, say).toEqual(kind === 'factorsOf' ? upTo(n).filter((d) => n % d === 0) : [1, 2, 3, 4, 5].map((k) => k * n));
  }
  seen(kinds, 'multiplesOf', 'factorsOf', 'multiplePick', 'primePick');
});

test('HCF and LCM', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s } of printed('M46')) {
    // Checked in school.test.ts.
    if (kind === 'problem') continue;
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const [r, ...nums] = numbersIn(key);
    expect(numbersIn(asked), say).toEqual(nums);
    expect(numbersIn(done), say).toEqual([...nums, r]);
    expect([nums.length, new Set(nums).size], say).toEqual([Number(s.spec.values.terms), nums.length]);
    const [lo, hi] = s.spec.values.num as [number, number];
    expect(nums.every((n) => n >= lo && n <= hi), say).toBe(true);
    if (kind === 'hcf') expect(Math.max(...upTo(hi).filter((d) => nums.every((n) => n % d === 0))), say).toBe(r);
    else expect(upTo(r).find((m) => nums.every((n) => m % n === 0)), say).toBe(r);
    if (kind === 'hcf') expect(r, say).toBeGreaterThan(1);
  }
  seen(kinds, 'hcf', 'lcm');
});
