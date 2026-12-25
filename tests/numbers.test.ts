import { expect, test } from 'vitest';
import { called, everySheet, itemsOf, text } from './helpers.ts';

// Every check reads the printed page, without the generator's own functions.
function* printed(code: string) {
  for (const s of everySheet(code, 60)) if (!s.stream.blocked) for (const x of itemsOf(s)) yield { ...x, s, values: s.spec.values as Record<string, any>, asked: x.view.question(x.item, s.fmt), done: x.view.solved(x.item, s.fmt), key: text(x.view.answer(x.item, s.fmt)) };
}
const seen = (kinds: Set<string>, ...all: string[]) => expect([...kinds].sort()).toEqual(all.sort());
const plain = (html: string) => text(html).replace(/(\d),(?=\d)/g, '$1').replace(/−\s?(?=\d)/g, '−');
const numbersIn = (html: string) => (plain(html).match(/\d+(\.\d+)?/g) ?? []).map(Number);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** "7/5", "1 2/5" or "4" as one number. */
const worth = (s: string) => { const [, whole = '0', top = '0', parts = '1'] = s.trim().match(/^(?:(\d+)(?: |$))?(?:(\d+)\/(\d+))?$/)!; return Number(whole) + Number(top) / Number(parts); };
/** The boxes of a solved question, as printed. */
const boxes = (html: string) => [...html.matchAll(/class="box[^"]*">([^<]*)</g)].map((m) => m[1].replace(/,/g, ''));

test('mixed numbers: the picture, the fraction and the mixed number are the same amount', () => {
  const kinds = new Set<string>();
  for (const { kind, asked, done, key, s, values } of printed('M51')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const mixed = key.match(/(\d+) (\d+)\/(\d+)/)!.slice(1).map(Number);
    expect(gcd(mixed[1], mixed[2]) === 1 && mixed[1] < mixed[2], say).toBe(true);
    expect(values.parts, say).toContain(String(mixed[2]));
    expect(mixed[0] >= values.whole[0] && mixed[0] <= values.whole[1], say).toBe(true);
    if (kind === 'mixedBars') {
      const bars = [...asked.matchAll(/<svg class="whole".*?<\/svg>/g)].map(([b]) => (b.split('class="pencil"').length - 1) / (b.split('<rect').length - 1));
      expect(bars.reduce((a, b) => a + b), say).toBeCloseTo(worth(key), 9);
      expect(boxes(done).map(Number), say).toEqual(mixed);
      continue;
    }
    const [a, b] = key.split(' = ');
    expect(worth(a), say).toBeCloseTo(worth(b), 9);
    expect(numbersIn(asked), say).toEqual(numbersIn(a));
    expect(boxes(done).map(Number), say).toEqual(numbersIn(b));
  }
  seen(kinds, 'mixedBars', 'toMixed', 'fromMixed');
});

test('multiplying and dividing fractions', () => {
  const kinds = new Set<string>();
  const sorts = new Set<string>();
  for (const { kind, asked, done, key, s, values } of printed('M52')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const [, a, sign, b] = key.match(/^([\d/]+) ([×÷]) ([\d/]+) = /)!;
    const r = sign === '×' ? worth(a) * worth(b) : worth(a) / worth(b);
    expect(sign, say).toBe(kind === 'timesFrac' ? '×' : '÷');
    const last = key.split(' = ').pop()!.split(' or ');
    for (const way of last) expect(worth(way), say).toBeCloseTo(r, 9);
    if (kind !== 'timesFrac') { const [, c, d] = key.match(/ = ([\d/]+) × ([\d/]+) = /)!; expect(worth(c) * worth(d), say).toBeCloseTo(r, 9); }
    expect(numbersIn(asked).slice(0, numbersIn(`${a} ${b}`).length), say).toEqual(numbersIn(`${a} ${b}`));
    expect(boxes(done).slice(-2).map(Number), say).toEqual(last[0].split('/').map(Number));
    if (kind === 'flipFrac') expect(boxes(done).slice(0, 2).map(Number), say).toEqual([Number(b.split('/')[1] ?? 1), Number(b.split('/')[0])]);
    const sort = [a, b].some((x) => !x.includes('/')) ? 'whole' : 'fraction';
    sorts.add(sort);
    expect(values.with, say).toContain(sort);
    for (const x of [a, b]) if (x.includes('/')) expect(values.parts, say).toContain(x.split('/')[1]);
  }
  seen(kinds, 'timesFrac', 'divideFrac', 'flipFrac');
  expect(sorts.size).toBe(2);
});

test('multiplying and dividing decimals', () => {
  const kinds = new Set<string>();
  const signs = new Set<string>();
  for (const { kind, asked, done, key, s, values } of printed('M53')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const [, a, sign, b, r] = key.match(/^([\d.]+) ([×÷]) ([\d.]+) = ([\d.]+)$/)!;
    signs.add(`${kind}${sign}`);
    expect(sign === '×' ? Number(a) * Number(b) : Number(a) / Number(b), say).toBeCloseTo(Number(r), 9);
    // Written out in full, without spare zeros.
    for (const n of [a, b, r]) expect(String(Number(n)), say).toBe(n);
    expect(numbersIn(asked), say).toEqual([Number(a), Number(b)]);
    expect(boxes(done), say).toEqual([r]);
    if (kind === 'decShift') expect(['10', '100'], say).toContain(b);
    if (kind === 'decTimes') expect(values.with, say).toContain(b.includes('.') ? 'decimal' : 'whole');
    if (kind === 'decDivide') expect(r.split('.')[1].length <= Math.max(...values.places.map(Number)), say).toBe(true);
  }
  seen(kinds, 'decShift', 'decTimes', 'decDivide');
  expect(signs.size).toBe(4);
});

test('rounding: nothing round is nearer, and halfway goes up', () => {
  const kinds = new Set<string>();
  let halves = 0;
  for (const { kind, asked, done, key, s, values } of printed('M54')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const to = Number(plain(asked).match(/निकटतम (\d+)/)![1]);
    expect(values.to, say).toContain(String(to));
    const right = (n: number, r: number) => { expect(r % to === 0 && (Math.abs(n - r) < to / 2 || r - n === to / 2), say).toBe(true); if (r - n === to / 2) halves++; };
    const nums = kind === 'roundSum' ? numbersIn(plain(asked).split('निकटतम')[0]) : kind === 'roundTo' ? [numbersIn(asked)[0]] : [numbersIn(asked)[2]];
    for (const n of nums) expect(n >= values.num[0] && n <= values.num[1], say).toBe(true);
    const got = boxes(done).map(Number);
    nums.forEach((n, i) => right(n, got[i]));
    if (kind === 'roundSum') expect(got[2], say).toBe(plain(asked).includes('−') ? got[0] - got[1] : got[0] + got[1]);
    if (kind === 'roundLine') {
      // The dot is where the number should be, between the two printed at the ends.
      const [from, end] = numbersIn(asked);
      expect(end - from, say).toBe(to);
      const x = [...asked.matchAll(/<text x="([\d.]+)"/g)].map((m) => Number(m[1]));
      const dot = Number(asked.match(/circle cx="([\d.]+)"/)![1]);
      expect((dot - x[0]) / (x[1] - x[0]), say).toBeCloseTo((nums[0] - from) / to, 2);
    }
    expect(numbersIn(key)[0], say).toBe(got[0]);
  }
  seen(kinds, 'roundLine', 'roundTo', 'roundSum');
  expect(halves).toBeGreaterThan(5);
});

test('lakhs and crores: places, words and commas agree', () => {
  const kinds = new Set<string>();
  const sizes = new Set<number>();
  const WORTH: Record<string, number> = { करोड़: 1e7, 'दस लाख': 1e6, लाख: 1e5, 'दस हजार': 1e4, हजार: 1000, सैकड़ा: 100, दहाई: 10, इकाई: 1 };
  const commas = (n: number) => { const [last, rest] = [String(n).slice(-3), String(n).slice(0, -3)]; return `${rest.replace(/\B(?=(\d\d)+$)/g, ',')},${last}`; };
  for (const { kind, asked, done, key, s, item, values } of printed('M55')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const n = item.n as number;
    sizes.add(String(n).length);
    expect(n >= 100000 && n <= Number(values.max), say).toBe(true);
    if (kind !== 'worth5') expect(text(done), say).toContain(commas(n));
    if (kind === 'split5' || kind === 'build5') {
      const heads = [...done.matchAll(/<th>([^<]+)</g)].map((m) => WORTH[m[1]]);
      const digits = [...done.matchAll(/<td>(\d)</g)].map((m) => Number(m[1]));
      expect(heads.reduce((sum, w, i) => sum + w * digits[i], 0), say).toBe(n);
    }
    if (kind === 'sayBig') {
      const words = text(asked).split(' ');
      let sum = 0;
      for (let i = 0; i < words.length; i++) sum += Number(words[i]) * (WORTH[words[i + 1]] ? WORTH[words[++i]] : 1);
      expect(sum, say).toBe(n);
    }
  }
  seen(kinds, 'split5', 'build5', 'sayBig', 'worth5', 'commas');
  expect([...sizes].sort()).toEqual([6, 7, 8]);
});

test('negative numbers', () => {
  const kinds = new Set<string>();
  const signs = new Set<string>();
  const num = (x: string) => Number(x.replace(/[()]/g, '').replace('−', '-'));
  for (const { kind, asked, done, key, s, values } of printed('M58')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    const max = kind === 'negJump' ? 10 : Number(values.max);
    if (kind === 'negOrder') {
      const nums = key.split(', ').map(num);
      expect(nums, say).toEqual([...nums].sort((a, b) => a - b));
      expect(plain(asked).split(' ').map(num).sort((a, b) => a - b), say).toEqual(nums);
      expect(boxes(done).map(num), say).toEqual(nums);
      expect(nums.filter((n) => n < 0).length, say).toBeGreaterThan(1);
      continue;
    }
    if (kind === 'negBigger') { const [a, sign, b] = key.split(' '); expect(sign, say).toBe(num(a) < num(b) ? '<' : '>'); expect(Math.min(num(a), num(b)), say).toBeLessThan(0); continue; }
    const [, a, sign, b, r] = key.match(/^(−?\d+) ([+−]) (\(−\d+\)|\d+) = (−?\d+)$/)!;
    signs.add(`${kind}${sign}${b[0] === '(' ? 'neg' : ''}`);
    expect(sign === '+' ? num(a) + num(b) : num(a) - num(b), say).toBe(num(r));
    expect([a, b, r].every((x) => Math.abs(num(x)) <= max), say).toBe(true);
    expect([a, b, r].some((x) => num(x) < 0), say).toBe(true);
    expect(values.ops, say).toContain(sign === '+' ? '+' : '-');
    if (values.second === 'plus') expect(num(b), say).toBeGreaterThan(0);
    expect(boxes(done).map(num), say).toEqual([num(r)]);
    if (kind === 'negJump') {
      // The dot stands on the first number, and the hops end on the answer.
      const x = Object.fromEntries([...done.matchAll(/<text x="([\d.]+)" y="19">([^<]+)</g)].map((m) => [num(m[2]), Number(m[1])]));
      expect(Number(done.match(/circle cx="([\d.]+)"/)![1]), say).toBe(x[num(a)]);
      const hops = [...done.matchAll(/class="hop" d="M([\d.]+) 10Q[\d.]+ 1 ([\d.]+) 10"/g)];
      expect(hops.length, say).toBe(num(b));
      expect(Number(hops[hops.length - 1][2]), say).toBe(x[num(r)]);
    }
  }
  seen(kinds, 'negJump', 'negBigger', 'negOrder', 'negSum');
  expect([...signs].sort()).toEqual(['negJump+', 'negJump−', 'negSum+', 'negSum+neg', 'negSum−', 'negSum−neg']);
});

test('algebra: x fits its equation, and no other number does', () => {
  const kinds = new Set<string>();
  const forms = new Set<string>();
  /** Works out "3x − 5" or "x ÷ 4" for a value of x. */
  const side = (words: string, x: number) => {
    const bits = words.trim().split(' ');
    const one = (b: string) => (b.includes('x') ? (b === 'x' ? 1 : Number(b.replace('x', ''))) * x : Number(b));
    let r = one(bits[0]);
    for (let i = 1; i < bits.length; i += 2) r = bits[i] === '+' ? r + one(bits[i + 1]) : bits[i] === '−' ? r - one(bits[i + 1]) : r / one(bits[i + 1]);
    return r;
  };
  for (const { kind, asked, done, key, s, values } of printed('M63')) {
    kinds.add(kind);
    const say = `${called(s)} ${key}`;
    if (kind === 'valueX') {
      const [, r, words, x] = key.match(/^(\d+) (.*), x = (\d+)$/)!;
      expect(side(words, Number(x)), say).toBe(Number(r));
      expect(boxes(done), say).toEqual([r]);
      continue;
    }
    const [, x, left, right] = key.match(/^x = (\d+) (.*) = (.*)$/)!;
    const fits = Array.from({ length: 101 }, (_, n) => n).filter((n) => Math.abs(side(left, n) - side(right, n)) < 1e-9);
    expect(fits, say).toEqual([Number(x)]);
    expect(Number(x) >= values.num[0] && Number(x) <= values.num[1], say).toBe(true);
    expect(boxes(done), say).toEqual([x]);
    expect(text(asked).replace(/ /g, ''), say).toContain(`${left}=${right}`.replace(/ /g, ''));
    const form = right.includes('x') ? 'both' : /\dx/.test(left) && /[+−]/.test(left) ? 'two' : 'one';
    forms.add(form === 'one' ? left.replace(/\d+/g, '') : form);
    expect(values.forms, say).toContain(form);
  }
  seen(kinds, 'valueX', 'solveX');
  expect([...forms].sort()).toEqual(['both', 'two', 'x', 'x + ', 'x ÷ ', 'x − ']);
});
