import { expect, test } from 'vitest';
import problemList from '../src/packs/maths/problems.json';
import facts from '../src/packs/maths/statements.json';
import kindList from '../src/packs/maths/kinds.json';
import { skillCodes } from '../src/core/packs.ts';
import { called, everySheet, itemsOf, SCHOOL_ASKS, text } from './helpers.ts';

// Topics from class 6 to 8. Every check reads the printed page and works the maths out again, without the generators' own functions.

/** The page as one line of maths: ^(2) for a power, F(1|2) for a fraction, R(9) and C(8) for roots, and P for pi. */
function maths(html: string): string {
  const tags = html.replace(/<sup class="rootof">.*?<\/sup><span class="root">/g, '<span class="cube">').replace(/<svg class="pi"[\s\S]*?<\/svg>/g, 'P').replace(/<svg[\s\S]*?<\/svg>/g, '').split(/(<[^>]+>)/).filter(Boolean);
  const open: { what: string; out: string }[] = [{ what: '', out: '' }];
  for (const t of tags) {
    if (t.startsWith('</')) {
      const { what, out } = open.pop()!;
      const to = open[open.length - 1];
      to.out += what === 'fraction' ? `F(${out.slice(0, -1)})` : what === 'sup' ? `^(${out})` : what === 'root' ? `R(${out})` : what === 'cube' ? `C(${out})` : to.what === 'fraction' ? `${out}|` : out;
    } else if (/^<(br|hr)/.test(t)) open[open.length - 1].out += ' ';
    else if (t.startsWith('<')) open.push({ what: t.startsWith('<sup') ? 'sup' : (t.match(/class="(fraction|root|cube)"/)?.[1] ?? ''), out: '' });
    else open[open.length - 1].out += t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#38;/g, '&');
  }
  return open[0].out.trim();
}
/** The lines of a sum, solved. */
const linesOf = (html: string) => [...html.matchAll(/<div class="mathline[^"]*">([\s\S]*?)<\/div>/g)].map((m) => maths(m[1]));

/** Works out 3x^(2) − F(1|2) or 45 : 9 for these letters. */
function value(side: string, at: Record<string, number> = {}): number {
  const s = side.replace(/(\d),(?=\d)/g, '$1').replace(/[₹%°\s]|[\u0900-\u097f]+/g, '');
  let k = 0;
  const sum = (): number => { let r = product(); while ('+−'.includes(s[k] || '#')) r = s[k++] === '+' ? r + product() : r - product(); return r; };
  const product = (): number => {
    let r = power();
    for (;;) {
      if (s[k] === '×') { k++; r *= power(); } else if (s[k] === '÷' || s[k] === '/' || s[k] === ':') { k++; r /= tight(); } else if (k < s.length && /[\da-zA-Z(]/.test(s[k])) r *= power(); else return r;
    }
  };
  /** 5x after ÷ is divided by as a whole. */
  const tight = (): number => { let r = power(); while (k < s.length && /[a-z(]/.test(s[k])) r *= power(); return r; };
  const power = (): number => { if (s[k] === '−') { k++; return -power(); } let r = atom(); if (s[k] === '^') { k++; r **= atom(); } return r; };
  const atom = (): number => {
    const c = s[k];
    const inside = () => { k++; const r = sum(); if (s[k] !== ')' && s[k] !== '|') throw new Error(`${side} at ${k}`); k++; return r; };
    if (c === '(') return inside();
    if (c === 'F') { k++; const top = inside(); const parts = sum(); k++; return top / parts; }
    if (c === 'R') { k++; return Math.sqrt(inside()); }
    if (c === 'C') { k++; return Math.cbrt(inside()); }
    if (/[a-z]/.test(c ?? '')) { k++; if (!(c in at)) throw new Error(`${c} in ${side}`); return at[c]; }
    const [n] = s.slice(k).match(/^\d+(\.\d+)?/) ?? [];
    if (n === undefined) throw new Error(`"${side}" at ${k}`);
    k += n.length;
    // 2F(1|3) is two and a third.
    return s[k] === 'F' ? Number(n) + atom() : Number(n);
  };
  const r = sum();
  if (k < s.length) throw new Error(`"${side}" at ${k}`);
  return r;
}
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
/** Whether both sides, or all of them, come to the same for any letters. */
function same(line: string, at?: Record<string, number>): boolean {
  const sides = line.split('=');
  const tries = at ? [at] : [{ x: 3.7, y: -2.3, n: 5.1, p: 1.9 }, { x: -1.3, y: 4.9, n: 2.2, p: 6.1 }];
  return sides.length > 1 && tries.every((t) => sides.slice(1).every((s) => near(value(s, t), value(sides[0], t))));
}

const all = [...everySheet('M', 30)].filter((s) => (Number(s.skill.code.slice(1)) >= 64 || s.skill.code === 'M46') && !s.stream.blocked);
const seen = new Set<string>();
const byKind = new Map<string, { asked: string; done: string; key: string; say: string; values: Record<string, any>; item: any; keyHtml: string }[]>();
for (const s of all) for (const { item, view, kind } of itemsOf(s)) {
  const done = view.solved(item, s.fmt);
  const keyHtml = view.answer(item, s.fmt);
  const list = byKind.get(kind) ?? byKind.set(kind, []).get(kind)!;
  list.push({ asked: view.question(item, s.fmt), done, keyHtml, key: text(keyHtml), say: `${called(s)} ${kind}: ${linesOf(done).join(' ; ') || text(done)}`, values: s.spec.values as Record<string, any>, item });
}
const of = (...kinds: string[]) => kinds.flatMap((k) => { seen.add(k); const list = byKind.get(k) ?? []; expect(list.length, k).toBeGreaterThan(8); return list.map((x) => ({ ...x, kind: k })); });
const numbersIn = (t: string) => (t.replace(/(\d),(?=\d\d)/g, '$1').match(/(?<![\d)] ?)−?\d+(\.\d+)?|\d+(\.\d+)?/g) ?? []).map((n) => Number(n.replace('−', '-')));
const circled = (html: string) => [...html.matchAll(/class="pickme ringed">(.*?)<\/span>/g)].map((m) => text(m[1]));
const offered = (html: string) => [...html.matchAll(/class="pickme[^"]*">(.*?)<\/span>/g)].map((m) => text(m[1]));
const upTo = (n: number) => Array.from({ length: n }, (_, k) => k + 1);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const isPrime = (n: number) => n > 1 && upTo(n).filter((d) => n % d === 0).length === 2;

test('each side of every sum comes to the same', () => {
  for (const { done, asked, say, kind } of of('swapSides', 'spreadOut', 'quickWay', 'negTimes', 'negDivide', 'negChain', 'primeProduct', 'primePowers', 'squareOf', 'rootOf', 'cubeOf', 'cubeRootOf', 'rootFactors', 'rootLong', 'rootPoint', 'rootFrac',
    'powWrite', 'powValue', 'powLaws', 'powBelow', 'sciWrite', 'sciRead', 'simplestForm', 'mixedSum', 'mixedTimes', 'mixedDivide', 'fracDecimal', 'decFraction', 'ratSimple', 'ratSum', 'ratTimes', 'ratDivide', 'propFind',
    'likeTerms', 'exprSum', 'exprTimes', 'exprDivide', 'identExpand', 'identNumber', 'factorOut')) {
    for (const line of linesOf(done)) expect(same(line), say).toBe(true);
    expect(linesOf(done).length, say).toBe(kind === 'rootFactors' ? 3 : 1);
    expect(asked, say).not.toBe(done);
  }
});

test('answers are in the form that was asked for', () => {
  const lowest = (f: string) => { const [, a, b] = f.match(/F\(−?(\d+)\|(\d+)\)$/)!; return gcd(Number(a), Number(b)) === 1; };
  for (const { done, say } of of('simplestForm', 'mixedSum', 'mixedTimes', 'mixedDivide', 'decFraction', 'ratSimple', 'ratSum', 'ratTimes', 'ratDivide')) expect(lowest(linesOf(done)[0]), say).toBe(true);
  for (const { done, say } of of('mixedSum', 'mixedTimes', 'mixedDivide')) { const [, a, b] = linesOf(done)[0].match(/= \d+F\((\d+)\|(\d+)\)$/)!; expect(Number(a) < Number(b), say).toBe(true); }
  for (const { done, say } of of('primeProduct')) expect(numbersIn(linesOf(done)[0]).slice(1).every(isPrime), say).toBe(true);
  for (const { done, say } of of('primePowers')) expect([...linesOf(done)[0].split('=')[1].matchAll(/(\d+)\^/g)].every((m) => isPrime(Number(m[1]))), say).toBe(true);
  for (const { done, say } of of('sciWrite')) { const n = Number(linesOf(done)[0].match(/= ([\d.]+) × 10\^/)![1]); expect(n >= 1 && n < 10, say).toBe(true); }
  // Like terms are together, and nothing more can be taken out of a bracket.
  const terms = (p: string) => p.replace(/\^\((\d)\)/g, '$1').split(/ [+−] /).map((t) => t.replace(/^−?\d*(?=[a-z])/, '').replace(/^\d+$/, ''));
  for (const { done, say } of of('likeTerms', 'exprSum', 'exprTimes', 'exprDivide', 'identExpand')) { const t = terms(linesOf(done)[0].split(' = ')[1].replace(/^−/, '')); expect(new Set(t).size, say).toBe(t.length); }
  for (const { done, say } of of('factorOut')) {
    const right = linesOf(done)[0].split(' = ')[1];
    expect(right, say).toContain('(');
    for (const [, inside] of right.matchAll(/\((\d*[a-z][^()]*?(?:\^\(\d\))?[^()]*)\)/g)) expect(inside.split(/ [+−] /).map((t) => Number(t.match(/^\d+/)?.[0] ?? 1)).reduce(gcd), say).toBe(1);
  }
});

test('comparing: the right sign, and roots and fractions that lie between', () => {
  for (const { done, say } of of('powBigger', 'ratBigger')) { const [, a, sign, b] = linesOf(done)[0].match(/^(.*) ([<>=]) (.*)$/)!; expect(sign, say).toBe(value(a) < value(b) ? '<' : value(a) > value(b) ? '>' : '='); }
  for (const { done, say } of of('rootBetween', 'ratBetween')) { const [a, b, c] = linesOf(done)[0].split(' < ').map((t) => value(t)); expect(a < b && b < c, say).toBe(true); }
  for (const { done, say } of of('rootBetween')) { const [a, , c] = linesOf(done)[0].split(' < ').map((t) => value(t)); expect(c - a, say).toBe(1); }
});

test('numbers to circle are the right ones', () => {
  const whole = (n: number) => Math.abs(n - Math.round(n)) < 1e-9;
  const TEST: Record<string, (n: number) => boolean> = { evenPick: (n) => n % 2 === 0, oddPick: (n) => n % 2 === 1, squarePick: (n) => whole(Math.sqrt(n)), cubePick: (n) => whole(Math.cbrt(n)) };
  for (const { done, asked, say, kind } of of('evenPick', 'oddPick', 'squarePick', 'cubePick')) {
    const nums = offered(done).map(Number);
    expect(circled(done).map(Number), say).toEqual(nums.filter(TEST[kind]));
    expect([new Set(nums).size, circled(asked).length], say).toEqual([nums.length, 0]);
    expect(circled(done).length > 0 && circled(done).length < nums.length, say).toBe(true);
  }
  for (const { done, say } of of('divPick')) { const n = Number(linesOf(done)[0]); expect(circled(done).map(Number), say).toEqual(offered(done).map(Number).filter((d) => n % d === 0)); }
  for (const { done, say, asked } of of('divDigit')) {
    const [n, d] = linesOf(done)[0].split(' ÷ ').map(Number);
    const [before, , rest] = linesOf(asked.replace(/<span class="box[^>]*><\/span>/, '_ _'))[0].split(' ÷ ')[0].split('_').map((x) => x.trim());
    const fits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => Number(`${before}${x}${rest}`)).filter((x) => x % d === 0);
    expect(n, say).toBe(fits[0]);
  }
  for (const { done, say } of of('propCheck', 'pythagPick')) {
    const nums = numbersIn(linesOf(done)[0]);
    const yes = say.includes(' : ') && nums.length === 4 ? nums[0] * nums[3] === nums[1] * nums[2] : nums[0] ** 2 + nums[1] ** 2 === nums[2] ** 2;
    expect(circled(done), say).toEqual([yes ? 'हाँ' : 'नहीं']);
  }
  for (const { done, say } of of('negSign')) expect(circled(done), say).toEqual([value(linesOf(done)[0]) > 0 ? '+' : '−']);
  for (const { done, say } of of('fracSort')) { const f = linesOf(done)[0]; expect(circled(done), say).toEqual([/^\d+F/.test(f) ? 'मिश्रित भिन्न' : value(f) < 1 ? 'उचित भिन्न' : 'विषम भिन्न']); }
});

test('Roman numerals, lakhs and millions', () => {
  const WORTH: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const read = (t: string) => [...t].reduce((sum, c, k) => sum + (WORTH[c] < (WORTH[t[k + 1]] ?? 0) ? -1 : 1) * WORTH[c], 0);
  for (const { done, say } of of('romanRead', 'romanWrite')) {
    const [a, b] = linesOf(done)[0].split(' = ');
    const [roman, n] = /\d/.test(a) ? [b, a] : [a, b];
    expect(read(roman), say).toBe(Number(n));
    expect(roman, say).not.toMatch(/IIII|XXXX|CCCC|VV|LL|DD|VX|IL|IC|ID|IM|XD|XM/);
  }
  for (const { done, say } of of('westCommas')) { const [a, b] = linesOf(done)[0].split(' = '); expect(b, say).toBe(Number(a.replace(/,/g, '')).toLocaleString('en-US')); expect(a, say).toBe(Number(a.replace(/,/g, '')).toLocaleString('en-IN')); }
  const SIZE: Record<string, number> = { लाख: 1e5, करोड़: 1e7, मिलियन: 1e6, अरब: 1e9, बिलियन: 1e9 };
  for (const { done, say } of of('inMillions')) { const [a, b] = linesOf(done)[0].split(' = ').map((t) => { const [n, w] = t.trim().split(' '); return Number(n.replace(/,/g, '')) * SIZE[w]; }); expect(a, say).toBe(b); }
});

test('patterns and puzzles', () => {
  for (const { done, say } of of('nthFind')) { const nums = numbersIn(linesOf(done)[0]); const [a, b, c, d, n, r] = nums; expect([c - b, d - c], say).toEqual([b - a, b - a]); expect(r, say).toBe(a + (n - 1) * (b - a)); }
  for (const { done, say } of of('nthRule')) { const [row, rule] = linesOf(done)[0].split(' = '); numbersIn(row.split('...')[0]).forEach((want, k) => expect(value(rule, { n: k + 1 }), say).toBe(want)); }
  for (const { done, say } of of('stickShapes')) {
    // Count the sticks of the first, second and third drawing, and go on in the same way.
    const [, d] = done.match(/<path d="([^"]+)"/)!;
    const sticks = [0, 0, 0];
    const known = new Set<string>();
    for (const loop of d.split('Z').filter(Boolean)) {
      const at = loop.slice(1).split('L').map((p) => p.split(' ').map((n) => Math.round(Number(n) * 5)).join());
      const x = Number(at[0].split(',')[0]) / 5;
      at.forEach((p, k) => { const id = [p, at[(k + 1) % at.length]].sort().join(' '); if (!known.has(id)) { known.add(id); sticks[x < 21 ? 0 : x < 50 ? 1 : 2]++; } });
    }
    const [n, r] = numbersIn(linesOf(done)[0]);
    expect(sticks[2] - sticks[1], say).toBe(sticks[1] - sticks[0]);
    expect(r, say).toBe(sticks[0] + (n - 1) * (sticks[1] - sticks[0]));
  }
  for (const { done, asked, say } of of('magic')) {
    const cells = [...done.matchAll(/<td>(\d+)<\/td>/g)].map((m) => Number(m[1]));
    const total = numbersIn(text(done.replace(/<table[\s\S]*?<\/table>/, '')))[0];
    for (const l of [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]) expect(l.reduce((sum, c) => sum + cells[c], 0), say).toBe(total);
    expect([new Set(cells).size, [...asked.matchAll(/<td>\d+<\/td>/g)].length], say).toEqual([9, 4]);
  }
  for (const { done, say } of of('lostDigits')) {
    const [a, b, r] = done.match(/<div class="lostsum"[\s\S]*?<\/div>/)![0].split(/<i>/).slice(1).map((row) => Number(text(`<i>${row}`).replace(/[+−\s]/g, '')));
    expect(r, say).toBe(done.includes('<i>+</i>') ? a + b : a - b);
  }
  for (const { key, done, say } of of('factorTree')) {
    const nums = [...done.matchAll(/<text[^>]*>(\d+)<\/text>/g)].map((m) => Number(m[1]));
    // Each number is the two below it multiplied: 24, then 2 and 12, then 2 and 6.
    let top = nums[0];
    for (let k = 1; k < nums.length; k += 2) { expect(nums[k] * nums[k + 1], say).toBe(top); expect(isPrime(nums[k]), say).toBe(true); top = nums[k + 1]; }
    expect(isPrime(top), say).toBe(true);
    const [n, row] = key.split(' (')[0].split(' = ');
    expect(value(row), say).toBe(Number(n));
  }
});

test('percentages, proportion, prices and interest', () => {
  for (const { done, say } of of('pctFrom', 'pctDecimal')) { const [a, b] = linesOf(done)[0].split(' = ').map((t) => value(t) / (t.includes('%') ? 100 : 1)); expect(near(a, b), say).toBe(true); }
  for (const { done, say } of of('pctWhat')) { const [all, part, p] = numbersIn(linesOf(done)[0]); expect((part / all) * 100, say).toBeCloseTo(p, 9); }
  for (const { done, say } of of('pctWhole')) { const [all, p, part] = numbersIn(linesOf(done)[0]); expect((all * p) / 100, say).toBeCloseTo(part, 9); }
  for (const { done, say } of of('pctChange')) { const [was, now, p] = numbersIn(linesOf(done)[0]); expect((Math.abs(now - was) / was) * 100, say).toBeCloseTo(p, 9); expect(circled(done), say).toEqual([now > was ? 'बढ़ा' : 'घटा']); }
  for (const { done, asked, say } of of('varyTable')) {
    const [xs, ys] = [...done.matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td>(\d+)<\/td>/g)].map((m) => Number(m[1])));
    const [direct, inverse] = [xs.every((x, k) => near(ys[k] / x, ys[0] / xs[0])), xs.every((x, k) => x * ys[k] === xs[0] * ys[0])];
    expect([direct, inverse], say).toEqual([circled(done)[0] === 'प्रत्यक्ष', circled(done)[0] === 'प्रतिलोम']);
    expect((asked.match(/<td>\d+<\/td>/g) ?? []).length, say).toBe(6);
  }
  for (const { done, say } of of('varyKind')) { const f = facts.varying.find((x) => done.includes(x.text))!; expect(circled(done), say).toEqual([f.way === 'direct' ? 'प्रत्यक्ष' : 'प्रतिलोम']); }
  for (const { done, say } of of('discount')) { const [m, q, off, now] = numbersIn(linesOf(done).join(' ')); expect([(m * q) / 100, m - off], say).toEqual([off, now]); }
  for (const { done, say } of of('discountFind')) { const [m, now, off, q] = numbersIn(linesOf(done).join(' ')); expect([m - now, (off / m) * 100], say).toEqual([off, expect.closeTo(q, 9)]); }
  for (const { done, say } of of('tax')) { const [m, q, tax, sum] = numbersIn(linesOf(done).join(' ')); expect([(m * q) / 100, m + tax], say).toEqual([tax, sum]); }
  for (const { done, say } of of('interest')) { const [p, r, t, i, sum] = numbersIn(linesOf(done).join(' ')); expect([(p * r * t) / 100, p + i], say).toEqual([i, sum]); }
  for (const { done, say } of of('interestFind')) { const [p, r, t, i] = numbersIn(linesOf(done).join(' ')); expect((p * r * t) / 100, say).toBeCloseTo(i, 9); }
  const grown = (p: number, r: number, t: number) => p * (1 + r / 100) ** t;
  for (const { done, say } of of('compound')) { const [p, r, t, sum, i] = numbersIn(linesOf(done).join(' ')); expect(grown(p, r, t), say).toBeCloseTo(sum, 6); expect(sum - p, say).toBe(i); }
  for (const { done, say } of of('compoundYears')) { const [p, r, ...rest] = numbersIn(linesOf(done).join(' ')); rest.forEach((n, k) => expect(k % 2 ? n : 0, say).toBeCloseTo(k % 2 ? grown(p, r, rest[k - 1]) : 0, 6)); }
});

test('clocks, speed, units and maps', () => {
  const minutes = (t: string) => { const [h, m] = t.match(/\d+:\d+/)![0].split(':').map(Number); return h * 60 + m; };
  for (const { done, say } of of('to24', 'from24')) {
    const sides = linesOf(done)[0].split(' = ');
    const [day, clock] = /[\u0900-\u097f]/.test(sides[0]) ? sides : [sides[1], sides[0]];
    const t = minutes(clock);
    expect(minutes(day), say).toBe(((Math.floor(t / 60) + 11) % 12 + 1) * 60 + (t % 60));
    const part = day.split(' ')[0];
    const hours: Record<string, (h: number) => boolean> = { सुबह: (h) => h >= 4 && h < 12, दोपहर: (h) => h >= 12 && h < 16, शाम: (h) => h >= 16 && h < 20, रात: (h) => h >= 19 || h < 4 };
    expect(hours[part](Math.floor(t / 60)), say).toBe(true);
  }
  for (const { done, say } of of('trainTime')) { const [times, took] = linesOf(done)[0].split(' = '); const [a, b] = times.split(' से ').map(minutes); const [h, m] = numbersIn(took); expect((b - a + 1440) % 1440, say).toBe(h * 60 + m); expect(m, say).toBeLessThan(60); }
  for (const { done, say } of of('speedFind')) { const [d, t, v] = numbersIn(linesOf(done)[0]); expect(v * t, say).toBe(d); }
  for (const { done, say } of of('speedUnits')) { const [a, b] = linesOf(done)[0].split(' = ').map((t) => numbersIn(t)[0] * (t.includes('किमी') ? 1000 / 3600 : 1)); expect(a, say).toBeCloseTo(b, 6); }
  // In metres.
  const LONG: Record<string, number> = { मिमी: 0.001, सेमी: 0.01, मी: 1, किमी: 1000 };
  const SPACE = (unit: string) => (unit === 'हेक्टेयर' ? 10000 : unit === 'लीटर' ? 0.001 : unit === 'मिली' ? 1e-6 : unit.startsWith('वर्ग ') ? LONG[unit.slice(5)] ** 2 : LONG[unit.slice(3)] ** 3);
  for (const { done, say } of of('spaceDown', 'spaceUp')) { const [a, b] = linesOf(done)[0].split(' = ').map((t) => { const [, n, unit] = t.trim().match(/^([\d,.]+) (.*)$/)!; return Number(n.replace(/,/g, '')) * SPACE(unit); }); expect(near(a, b), say).toBe(true); }
  for (const { done, say } of of('mapReal', 'mapDrawn')) { const [one, by, a, b] = numbersIn(linesOf(done)[0]); expect(one, say).toBe(1); expect(say.includes('mapDrawn:') ? b * by : a * by, say).toBe(say.includes('mapDrawn:') ? a : b); }
  for (const { done, say } of of('mapRatio')) { const line = linesOf(done)[0]; const [, by, cm, r] = numbersIn(line); expect(cm * by, say).toBe(line.endsWith('सेमी') ? r : r * 100); }
});

// Drawings. Their lines, corners and letters are read back from the SVG.
type P = [number, number];
const svgOf = (html: string) => html.match(/<svg class="drawn[\s\S]*?<\/svg>/)![0];
const labels = (svg: string) => [...svg.matchAll(/<text x="([\d.−-]+)" y="([\d.−-]+)"[^>]*>(.*?)<\/text>/g)].map((m) => ({ at: [Number(m[1]), Number(m[2]) - 1.8] as P, says: text(m[3]) }));
const loopOf = (svg: string) => svg.match(/<path d="M([^"]+)Z"/)![1].split('L').map((p) => p.split(' ').map(Number) as P);
const away = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const degreesOf = (from: P, p: P) => ((Math.atan2(from[1] - p[1], p[0] - from[0]) * 180) / Math.PI + 360) % 360;
const between = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const closest = <T,>(list: T[], far: (t: T) => number) => list.reduce((a, b) => (far(b) < far(a) ? b : a));
/** "x = 40°, y = 140°" as numbers. */
const found = (done: string) => Object.fromEntries([...linesOf(done).join(' ').matchAll(/([xy]) = (−?[\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
const sizeOf = (says: string, done: string) => (/^[xy]$/.test(says) ? found(done)[says] : Number(says.replace('°', '')));

test('angles are drawn as big as they say, and what is asked for is right', () => {
  for (const { done, say } of of('triThird', 'triAngles', 'triEqual', 'quadAngle', 'paraAngle')) {
    const at = loopOf(svgOf(done));
    const angle = (k: number) => between(degreesOf(at[k], at[(k + 1) % at.length]), degreesOf(at[k], at[(k + at.length - 1) % at.length]));
    for (const { at: p, says } of labels(svgOf(done))) { const k = closest(at.map((_, i) => i), (i) => away(at[i], p)); expect(Math.abs(angle(k) - sizeOf(says, done)), `${say} ${says}`).toBeLessThan(0.6); }
  }
  for (const { done, say } of of('triOuter')) {
    const svg = svgOf(done);
    const [a, b, c] = loopOf(svg);
    const far = svg.match(/<path d="M[\d.]+ [\d.]+L([\d.]+) ([\d.]+)"\/>/)!.slice(1).map(Number) as P;
    const want = [between(degreesOf(a, b), degreesOf(a, c)), between(degreesOf(b, far), degreesOf(b, c)), between(degreesOf(c, a), degreesOf(c, b))];
    for (const { at: p, says } of labels(svg)) { const k = closest([0, 1, 2], (i) => away([a, b, c][i], p)); expect(Math.abs(want[k] - sizeOf(says, done)), `${say} ${says}`).toBeLessThan(0.6); }
  }
  for (const { done, say } of of('angleLine', 'angleCross', 'anglePoint')) {
    const svg = svgOf(done);
    const segs = svg.match(/<path d="([^"]+)"/)![1].split('M').filter(Boolean).map((s) => s.split('L').map((p) => p.split(' ').map(Number) as P));
    const middle = segs[0][0];
    const arms = segs.map(([, to]) => degreesOf(middle, to)).sort((a, b) => a - b);
    for (const { at, says } of labels(svg)) {
      const d = degreesOf(middle, at);
      const next = arms.find((a) => a > d) ?? arms[0] + 360;
      const before = [...arms].reverse().find((a) => a < d) ?? arms[arms.length - 1] - 360;
      const size = (((next - before) % 360) + 360) % 360;
      expect(Math.abs(size - sizeOf(says, done)), `${say} ${says}`).toBeLessThan(0.6);
    }
  }
  for (const { done, say } of of('angleParallel')) {
    const [, y1, y2, x1, ya, x2, yb] = svgOf(done).match(/<path d="M5 ([\d.]+)H69M5 ([\d.]+)H69M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/)!.map(Number);
    const cross = (y: number): P => [x1 + ((y - ya) * (x2 - x1)) / (yb - ya), y];
    const up = degreesOf([x1, ya], [x2, yb]);
    for (const { at, says } of labels(svgOf(done))) {
      const c = closest([cross(y1), cross(y2)], (p) => away(p, at));
      const d = degreesOf(c, at);
      const size = d < up ? up : d < 180 ? 180 - up : d < up + 180 ? up : 180 - up;
      expect(Math.abs(size - sizeOf(says, done)), `${say} ${says}`).toBeLessThan(0.6);
    }
  }
  for (const { done, say } of of('anglePair')) { const [a, b] = numbersIn(linesOf(done)[0]); expect(a + b, say).toBe(done.includes('संपूरक') ? 180 : 90); }
  for (const { done, say } of of('polySum')) { const [n, sum] = numbersIn(linesOf(done)[0]); expect((n - 2) * 180, say).toBe(sum); }
  for (const { done, say } of of('polyEach')) { const nums = numbersIn(linesOf(done)[0]); const [n, inner] = done.includes('बाहरी') ? [nums[1], 180 - nums[0]] : nums; expect((n - 2) * 180, say).toBe(n * inner); }
});

test('sides are as long as they say', () => {
  const sidesOf = (done: string) => { const at = loopOf(svgOf(done)); return labels(svgOf(done)).map(({ at: p, says }) => { const k = closest(at.map((_, i) => i), (i) => away([(at[i][0] + at[(i + 1) % at.length][0]) / 2, (at[i][1] + at[(i + 1) % at.length][1]) / 2], p)); return { k, drawn: away(at[k], at[(k + 1) % at.length]), long: sizeOf(says, done) }; }); };
  for (const { done, say, kind } of of('triSides', 'pythagFind')) {
    const sides = sidesOf(done);
    expect(new Set(sides.map((s) => s.k)).size, say).toBe(3);
    for (const s of sides) expect(s.drawn / s.long / (sides[0].drawn / sides[0].long), say).toBeCloseTo(1, 2);
    const row = sides.map((s) => s.long).sort((a, b) => a - b);
    if (kind === 'pythagFind') expect(row[0] ** 2 + row[1] ** 2, say).toBe(row[2] ** 2);
    else expect(circled(done), say).toEqual([['', 'समबाहु', 'समद्विबाहु', 'विषमबाहु'][new Set(row).size]]);
  }
  for (const { done, say } of of('triAngles')) { const big = Math.max(...labels(svgOf(done)).map((l) => sizeOf(l.says, done))); expect(circled(done), say).toEqual([big < 90 ? 'न्यूनकोण' : big > 90 ? 'अधिककोण' : 'समकोण']); }
  for (const { done, say } of of('radiusTwice')) { const [a, b] = numbersIn(linesOf(done)[0]); expect(linesOf(done)[0].startsWith('त्रिज्या') ? [2 * a, b] : [a, 2 * b], say).toEqual(linesOf(done)[0].startsWith('त्रिज्या') ? [b, b] : [a, a]); }
});

test('names of quadrilaterals fit how they are drawn', () => {
  for (const { done, say } of of('quadName')) {
    const at = loopOf(svgOf(done));
    const long = at.map((p, k) => away(p, at[(k + 1) % 4]));
    const way = at.map((p, k) => degreesOf(p, at[(k + 1) % 4]));
    const [even, square] = [Math.max(...long) - Math.min(...long) < 0.1, Math.abs(between(way[0], way[1]) - 90) < 0.5];
    const sideways = [0, 1].map((k) => { const d = between(way[k], way[k + 2]); return d > 179.5; });
    const name = sideways[0] && sideways[1] ? (even ? (square ? 'वर्ग' : 'समचतुर्भुज') : square ? 'आयत' : 'समांतर चतुर्भुज') : sideways[0] || sideways[1] ? 'समलंब' : 'पतंग';
    expect(circled(done), say).toEqual([name]);
    expect(offered(done).length, say).toBe(3);
  }
});

test('symmetry: lines and turns', () => {
  const flip = (at: P[], deg: number) => { const a = (2 * deg * Math.PI) / 180; return at.map(([x, y]): P => [x * Math.cos(a) - y * Math.sin(a), -x * Math.sin(a) - y * Math.cos(a)]); };
  const turn = (at: P[], deg: number) => { const a = (deg * Math.PI) / 180; return at.map(([x, y]): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]); };
  const fits = (a: P[], b: P[]) => a.every((p) => b.some((q) => away(p, q) < 0.15));
  // Any line of symmetry goes through the middle, and through a corner or the middle of a side.
  const lines = (at: P[]) => { const all = at.flatMap((p, k) => [p, [(p[0] + at[(k + 1) % at.length][0]) / 2, (p[1] + at[(k + 1) % at.length][1]) / 2] as P]).map((p) => degreesOf([0, 0], p) % 180); return all.filter((d, k) => all.findIndex((e) => Math.min(Math.abs(e - d), 180 - Math.abs(e - d)) < 0.5) === k && fits(flip(at, d), at)); };
  for (const { done, say } of of('mirrorCount')) expect(numbersIn(linesOf(done)[0]), say).toEqual([lines(loopOf(svgOf(done))).length]);
  for (const { done, say } of of('turnOrder')) { const at = loopOf(svgOf(done)); expect(numbersIn(linesOf(done)[0]), say).toEqual([upTo(360).filter((d) => fits(turn(at, d), at)).length]); }
  for (const { done, say } of of('mirrorPick')) {
    const [, x, y] = svgOf(done).match(/<path class="dotted" d="M([\d.-]+) ([\d.-]+)L/)!.map(Number);
    const at = loopOf(svgOf(done));
    expect(circled(done), say).toEqual([fits(flip(at, degreesOf([0, 0], [x, y])), at) ? 'हाँ' : 'नहीं']);
  }
  for (const { done, asked, say } of of('mirrorDraw')) {
    const halves = [...done.matchAll(/<path class="heavy" d="M([^"]+)"/g)].map((m) => m[1].split('L').map((p) => p.split(' ').map(Number)));
    expect(halves.length, say).toBe(2);
    expect(halves[1], say).toEqual(halves[0].map(([x, y]) => [72 - x, y]));
    expect((asked.match(/class="heavy"/g) ?? []).length, say).toBe(1);
    // It starts and ends on the dotted line.
    expect([halves[0][0][0], halves[0][halves[0].length - 1][0]], say).toEqual([36, 36]);
  }
});

test('solids have as many edges and corners as are drawn', () => {
  for (const { done, say } of of('solidParts')) {
    const [f, e, v] = numbersIn(linesOf(done).join(' '));
    // A face drawn in one go is as many edges as it has corners.
    const edges = [...svgOf(done).matchAll(/<path[^>]* d="M([^"]+)"/g)].flatMap((m) => { const at = m[1].replace('Z', '').split('L'); return m[1].endsWith('Z') ? at.map((p, k) => [p, at[(k + 1) % at.length]]) : [at]; });
    expect([edges.length, new Set(edges.flat()).size, f + v - e], say).toEqual([e, v, 2]);
  }
  expect(new Set(of('netName').map((x) => circled(x.done)[0])).size).toBe(6);
  for (const { done, say } of of('netName', 'lineName', 'circlePart', 'congruentRule')) { expect(circled(done).length, say).toBe(1); expect(offered(done).length, say).toBeGreaterThan(2); }
});

test('area and volume, worked out from the lengths', () => {
  const pi = (values: Record<string, any>) => (values.pi === '3.14' ? 3.14 : 22 / 7);
  const answer = (done: string) => { const n = linesOf(done); return numbersIn(n[n.length - 1])[0]; };
  for (const { done, say } of of('areaSlanted')) {
    const at = loopOf(svgOf(done));
    const area = Math.abs(at.reduce((sum, [x, y], k) => { const [a, b] = at[(k + 1) % 4]; return sum + x * b - a * y; }, 0)) / 2;
    // The size of the drawing comes from one length on it.
    const base = done.includes('विकर्ण') ? numbersIn(text(done.replace(/<svg[\s\S]*?<\/svg>/, '')))[0] / (Math.max(...at.map((p) => p[0])) - Math.min(...at.map((p) => p[0]))) : numbersIn(closest(labels(svgOf(done)), (l) => away(l.at, [(at[0][0] + at[1][0]) / 2, at[0][1] + 5])).says)[0] / away(at[0], at[1]);
    expect(area * base * base, say).toBeCloseTo(answer(done), -1);
    expect(Math.abs((area * base * base) / answer(done) - 1), say).toBeLessThan(0.01);
  }
  for (const { done, say, kind, values } of of('rimCircle', 'areaCircle')) {
    const wide = svgOf(done).includes('M3 21H41');
    const r = numbersIn(labels(svgOf(done))[0].says)[0] / (wide ? 2 : 1);
    expect(kind === 'rimCircle' ? 2 * pi(values) * r : pi(values) * r * r, say).toBeCloseTo(answer(done), 6);
  }
  const lengths = (done: string) => labels(svgOf(done)).map((l) => Number(l.says));
  for (const { done, say } of of('volumeBox')) expect(lengths(done).reduce((a, b) => a * b), say).toBe(answer(done));
  for (const { done, say, values } of of('volumeCan')) { const [r, h] = lengths(done); expect(pi(values) * r * r * h, say).toBeCloseTo(answer(done), 6); }
  for (const { done, say, item } of of('surfaceBox')) { const [l, b, h] = item.draw.size; expect(lengths(done).sort(), say).toEqual([l, b, h].sort()); expect(2 * h * (l + b) + (done.includes('पूरा') ? 2 * l * b : 0), say).toBe(answer(done)); }
  for (const { done, say, values } of of('surfaceCan')) { const [r, h] = lengths(done); expect(2 * pi(values) * r * h + (done.includes('पूरा') ? 2 * pi(values) * r * r : 0), say).toBeCloseTo(answer(done), 6); }
  for (const { done, say, item } of of('cubesCount')) expect(item.draw.size.reduce((a: number, b: number) => a * b), say).toBe(answer(done));
});

test('tally marks, median, mode, range and points on a graph', () => {
  const strokes = (html: string) => (svgOf(html).match(/M/g) ?? []).length;
  for (const { done, say } of of('tallyRead', 'tallyDraw')) expect(numbersIn(linesOf(done)[0]), say).toEqual([strokes(done)]);
  for (const { done, say } of of('tallyTable')) {
    const [things, counts] = [...done.matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => numbersIn(text(r[1])));
    const row = text(done.replace(/<table[\s\S]*?<\/table>/, '')).split(', ').map(Number);
    expect(things.map((t) => row.filter((n) => n === t).length), say).toEqual(counts);
    expect(counts.reduce((a, b) => a + b), say).toBe(row.length);
  }
  const row = (done: string) => { const [a, b] = linesOf(done)[0].split(' = '); return { nums: a.split(', ').map(Number).sort((x, y) => x - y), r: Number(b) }; };
  for (const { done, say } of of('midOf')) { const { nums, r } = row(done); expect((nums[Math.floor((nums.length - 1) / 2)] + nums[Math.ceil((nums.length - 1) / 2)]) / 2, say).toBe(r); }
  for (const { done, say } of of('spreadOf')) { const { nums, r } = row(done); expect(nums[nums.length - 1] - nums[0], say).toBe(r); }
  for (const { done, say } of of('modeOf')) { const { nums, r } = row(done); const times = (n: number) => nums.filter((x) => x === n).length; expect(nums.every((n) => n === r || times(n) < times(r)), say).toBe(true); }

  /** Where a dot is, counted in squares from where the axes cross. */
  const dots = (html: string) => {
    const svg = svgOf(html);
    const [, x0, y0] = svg.match(/<path d="M[\d.]+ ([\d.]+)L[\d.]+ [\d.]+M([\d.]+)/)!.map(Number).map((n, k, all) => (k === 1 ? all[2] : k === 2 ? all[1] : n));
    const grid = svg.match(/class="squares" d="M([\d.]+) [\d.]+L[^M]+M[^M]+M([\d.]+)/)!;
    const step = Number(grid[2]) - Number(grid[1]);
    return [...svg.matchAll(/<circle class="inked" cx="([\d.]+)" cy="([\d.]+)"/g)].map((m): P => [Math.round(((Number(m[1]) - x0) / step) * 100) / 100 + 0, Math.round(((y0 - Number(m[2])) / step) * 100) / 100 + 0]);
  };
  const near0 = (list: number[][]) => list.map((p) => p.map((n) => Math.round(n * 10) / 10 + 0));
  for (const { done, say } of of('pointRead')) expect(near0(dots(done)), say).toEqual(linesOf(done).map((l) => l.match(/\((.*)\)/)![1].split(', ').map((n) => Number(n.replace('−', '-')))));
  for (const { done, asked, say } of of('pointPlot')) { expect(near0(dots(done)), say).toEqual([...text(done.replace(/<svg[\s\S]*?<\/svg>/, '')).matchAll(/\((.*?)\)/g)].map((m) => m[1].split(', ').map((n) => Number(n.replace('−', '-'))))); expect(asked, say).not.toContain('<circle'); }
  for (const { done, say } of of('lineTable')) {
    const rule = maths(done.match(/<p class="saying">(.*?)<\/p>/)![1]).split(' = ')[1];
    const pairs = linesOf(done).map((l) => l.split(',').map((t) => value(t.split(' = ')[1]) + 0));
    for (const [x, y] of pairs) expect(value(rule, { x }), say).toBeCloseTo(y, 9);
    expect(near0(dots(done)), say).toEqual(pairs);
    expect(pairs.length, say).toBeGreaterThan(2);
  }
});

test('charts say what the questions are answered from', () => {
  const looks = new Set<string>();
  let checked = 0;
  for (const s of all) {
    if (!['M105', 'M106'].includes(s.skill.code)) continue;
    const intro = s.stream.intro!.html(s.fmt);
    const svg = svgOf(intro);
    const look = s.spec.values.look as string;
    looks.add(look);
    const texts = labels(svg);
    const values = texts.filter((t) => /^\d+$/.test(t.says) && t.at[0] < 16).map((t) => ({ y: t.at[1], n: Number(t.says) }));
    // How high a mark is, read from the numbers up the side.
    const read = (y: number) => { const [a, b] = [values[0], values[values.length - 1]]; return Math.round((a.n + ((y - a.y - 0.2) * (b.n - a.n)) / (b.y - a.y)) * 100) / 100; };
    const names = texts.filter((t) => t.at[1] > 70).sort((a, b) => a.at[0] - b.at[0]).map((t) => t.says);
    const bars = [...svg.matchAll(/<rect( class="hatched")? x="([\d.]+)" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/g)].map((m) => ({ dark: Boolean(m[1]), n: read(Number(m[3])) }));
    for (const { item, view } of itemsOf(s)) {
      const [ask, key] = [text(view.question(item, s.fmt)), text(view.answer(item, s.fmt))];
      const say = `${called(s)} ${ask} | ${key}`;
      const words = ask;
      const n = numbersIn(key)[0];
      checked++;
      if (look === 'pie') {
        const slices = texts.filter((t) => !t.says.includes('%')).map((t) => ({ name: t.says, pct: numbersIn(closest(texts.filter((x) => x.says.includes('%')), (x) => away(x.at, t.at)).says)[0] }));
        const total = numbersIn(text(intro.match(/<p class="under-chart">.*<\/p>/)![0]))[0];
        expect(slices.reduce((a, b) => a + b.pct, 0), say).toBe(100);
        const mine = slices.filter((x) => words.includes(x.name)).map((x) => x.pct);
        const sorted = [...slices].sort((a, b) => a.pct - b.pct);
        if (words.includes('केंद्र')) expect(key, say).toBe(`${(mine[0] * 360) / 100}°`);
        else if (words.includes('सबसे')) expect(key, say).toBe(sorted[words.includes('कम') ? 0 : 3].name);
        else if (words.startsWith('कितने')) expect(n, say).toBe((mine[0] * total) / 100);
        else expect(sorted.some((a) => sorted.some((b) => ((a.pct - b.pct) * total) / 100 === n)), say).toBe(true);
      } else if (look === 'pair') {
        const things = names.map((name, k) => ({ name, boys: bars[2 * k].n, girls: bars[2 * k + 1].n }));
        expect(bars.map((b) => b.dark), say).toEqual(things.flatMap(() => [false, true]));
        const mine = things.find((t) => words.includes(t.name));
        if (words.includes('कुल कितने लड़के')) expect(n, say).toBe(things.reduce((a, t) => a + t.boys, 0));
        else if (words.includes('कुल कितनी लड़कियाँ')) expect(n, say).toBe(things.reduce((a, t) => a + t.girls, 0));
        else if (words.includes('सबसे ज्यादा')) expect(key, say).toBe(things.reduce((a, b) => (b.boys > a.boys ? b : a)).name);
        else if (words.includes('किसे')) expect(key, say).toBe(mine!.boys > mine!.girls ? 'लड़कों को' : 'लड़कियों को');
        else expect(n, say).toBe(words.includes('कुल') ? mine!.boys + mine!.girls : words.includes('लड़कियों') ? mine!.girls : mine!.boys);
      } else if (look === 'line') {
        const at = [...svg.matchAll(/<circle class="inked" cx="([\d.]+)" cy="([\d.]+)"/g)].map((m, k) => ({ name: names[k], n: read(Number(m[2])) }));
        const mine = at.filter((x) => words.includes(x.name)).sort((a, b) => words.indexOf(a.name) - words.indexOf(b.name));
        const sorted = [...at].sort((a, b) => a.n - b.n);
        if (words.includes('सबसे')) expect(key, say).toBe(sorted[words.includes('कम') ? 0 : sorted.length - 1].name);
        else if (mine.length === 2) expect(words.includes('बढ़त') ? mine[1].n - mine[0].n : mine[0].n - mine[1].n, say).toBe(n);
        else expect(mine[0].n, say).toBe(n);
      } else {
        const edges = names.map(Number);
        const [a, b] = numbersIn(words);
        const from = edges.indexOf(a);
        const sum = (list: { n: number }[]) => list.reduce((t, x) => t + x.n, 0);
        if (words.includes('सब मिलाकर')) expect(n, say).toBe(sum(bars));
        else if (words.includes('सबसे')) { const k = bars.findIndex((x) => x.n === Math.max(...bars.map((y) => y.n))); expect(key, say).toBe(`${edges[k]}–${edges[k + 1]}`); }
        else if (words.includes('उससे')) expect(n, say).toBe(sum(bars.slice(from)));
        else if (words.includes('से कम')) expect(n, say).toBe(sum(bars.slice(0, from)));
        else { expect(edges[from + 1], say).toBe(b); expect(n, say).toBe(bars[from].n); }
      }
    }
  }
  seen.add('graph');
  expect(checked).toBeGreaterThan(300);
  expect([...looks].sort()).toEqual(['groups', 'line', 'pair', 'pie']);
});

test('chance, and whether statements are true', () => {
  for (const { done, say } of of('chanceOf')) {
    const words = text(done.match(/<p class="saying">.*<\/p>/)![0]);
    const f = linesOf(done)[0].match(/F\((\d+)\|(\d+)\)/)!.slice(1).map(Number);
    if (words.startsWith('थैले')) {
      const balls = Object.fromEntries([...words.matchAll(/(\d+) (लाल|नीली|हरी|पीली)/g)].map((m) => [m[2], Number(m[1])]));
      expect(f, say).toEqual([balls[words.match(/उसके (\S+) होने/)![1]], Object.values(balls).reduce((a, b) => a + b)]);
    } else if (words.includes('सिक्क')) {
      const two = words.includes('दो सिक्के');
      const want = !two ? [1, 2] : words.includes('ठीक एक') ? [2, 4] : words.includes('कम से कम एक') ? [3, 4] : [1, 4];
      expect(f, say).toEqual(want);
    } else {
      const most = words.includes('पासा') ? 6 : numbersIn(words)[1];
      const k = numbersIn(words).pop()!;
      const fits = (n: number) => (words.includes('सम संख्या') ? n % 2 === 0 : words.includes('विषम') ? n % 2 === 1 : words.includes('अभाज्य') ? isPrime(n) : words.includes('बँटने') ? n % 3 === 0 : words.includes('से बड़ी') ? n > k : n < k);
      expect(f, say).toEqual([upTo(most).filter(fits).length, most]);
    }
  }
  for (const { done, say } of of('chanceWord')) expect(circled(done), say).toEqual([facts.events.find((e) => done.includes(e.text))!.is]);
  for (const { done, say } of of('shapeFact')) expect(circled(done), say).toEqual([facts.shapes.find((e) => maths(done).includes(e.text) || text(done).includes(e.text))!.right ? 'सही' : 'गलत']);
});

test('the arrow on a number line points at the number', () => {
  for (const { done, say } of of('ratLine')) {
    const svg = svgOf(done);
    const marks = labels(svg);
    const x = (n: string) => marks.find((l) => l.says === n)!.at[0];
    expect((x('A') - x('0')) / (x('1') - x('0')), say).toBeCloseTo(value(linesOf(done)[0].split(' = ')[1]), 2);
  }
});

test('expressions and equations', () => {
  for (const { done, say } of of('exprValue')) { const [given, line] = linesOf(done); const at = Object.fromEntries(given.split(', ').map((t) => t.split(' = ')).map(([l, n]) => [l, value(n)])); expect(same(line, at), say).toBe(true); }
  for (const { done, say } of of('solveMore')) { const [line, x] = linesOf(done); const root = value(x.split(' = ')[1]); expect(same(line, { x: root }), say).toBe(true); expect(same(line, { x: root + 1 }), say).toBe(false); }
  for (const { done, say } of of('coefPick')) {
    const [p, ask] = linesOf(done);
    const letters = ask.split(' का')[0];
    const terms = p.replace(/^−/, '0 − ').replace(/ − /g, ' + −').split(' + ');
    const mine = terms.filter((t) => t.replace(/^−?\d*/, '') === letters);
    expect(mine.length, say).toBe(1);
    expect(value(mine[0].replace(letters, '').replace(/^(−?)$/, '$11')), say).toBe(value(ask.split(' = ')[1]));
  }
  // The words, done one step at a time to a number.
  for (const { done, say } of of('exprWrite')) {
    const words = maths(done.match(/<p class="saying">(.*?)<\/p>/)![1]);
    const r = value(linesOf(done)[0], { x: 60, y: 60, n: 60, p: 60 });
    const nums = numbersIn(words);
    const times = /गुने|पहले|बाद|दाम/.test(words);
    const want = /गुने में से/.test(words) ? 60 * nums[0] - nums[1] : /गुने में/.test(words) ? 60 * nums[0] + nums[1] : /आधे/.test(words) ? 30 + nums[0]
      : /फिर/.test(words) ? (60 + (words.includes('जोड़ो') ? 1 : -1) * nums[0]) * nums[1] : /परिमाप/.test(words) ? 240 : /बराबर/.test(words) ? 60 / nums[0] : /साल बाद/.test(words) ? 60 + nums[0] : /साल पहले/.test(words) ? 60 - nums[0]
        : /गुना|दाम/.test(words) ? 60 * nums[0] : /जोड़ो/.test(words) ? 60 + nums[0] : /^\d+ में से/.test(words) ? nums[0] - 60 : 60 - nums[0];
    expect(r, `${say} ${words} ${times}`).toBeCloseTo(want, 6);
  }
});

test('word problems are worked out rightly, from the numbers in them', () => {
  const told = new Set<string>();
  for (const { asked, done, key, item, say } of of('problem')) {
    const p = problemList.find((x) => item.key.startsWith(`${x.id}:`))!;
    told.add(p.id);
    const story = text(asked.match(/<p class="story">[\s\S]*?<\/p>/)![0]);
    const why = `${say} | ${key}`;
    expect(story, why).not.toMatch(/[{}|]/);
    const given = numbersIn(story);
    const answer = numbersIn(item.answer)[0];
    expect(key.startsWith(item.answer), why).toBe(true);
    expect(text(done), why).toContain(item.answer);
    const steps = (item.work as string[]).flatMap((w) => w.split(',  '));
    // What every child knows: two pairs of sides, 100 cm in 1 m, and so on.
    const known = [2, 100, 1000, 22, 7, 50, ...given, ...given.map((n) => n * 100)];
    let last = NaN;
    if (p.ask === 'equation') {
      // Putting the answer back into the equation makes both sides the same, and the last line says what it is.
      expect(same(steps[0], { x: answer }), why).toBe(true);
      expect(same(steps[0], { x: answer + 1 }), why).toBe(false);
      last = numbersIn(steps[steps.length - 1])[0];
    } else for (const step of steps) {
      if (/^(HCF|LCM)/.test(step)) { const r = numbersIn(step).pop()!; expect(p.ask === 'hcf' ? upTo(200).filter((d) => given.every((n) => n % d === 0)).pop() : upTo(5000).find((m) => given.every((n) => m % n === 0)), why).toBe(r); last = r; continue; }
      expect(same(step), why).toBe(true);
      const [left, right] = step.split(' = ');
      if (!['hcf', 'pythagoras'].includes(p.ask)) for (const n of numbersIn(left)) expect(known, `${why} ${step}`).toContain(n);
      known.push(numbersIn(right)[0]);
      last = p.ask === 'pythagoras' ? Math.sqrt(value(right)) : value(right);
    }
    expect(last, why).toBeCloseTo(answer, 6);
  }
  expect([...told].sort()).toEqual(problemList.filter((x) => SCHOOL_ASKS.includes(x.ask)).map((x) => x.id).sort());
  // The equations that go with the stories.
  for (const { asked, item, say } of of('problem')) {
    const id = item.key.split(':')[0];
    const [n, x] = [numbersIn(text(asked.match(/<p class="story">[\s\S]*?<\/p>/)![0])), numbersIn(item.answer)[0]];
    if (id === 'think-number') expect(n[0] * x + n[1], say).toBe(n[2]);
    if (id === 'think-less') expect(n[0] * x - n[1], say).toBe(n[2]);
    if (id === 'father-age') expect(x + n[0] * x, say).toBe(n[1]);
    if (id === 'three-next') expect(x + x + 1 + x + 2, say).toBe(n[0]);
    if (id === 'rect-sides') expect(2 * (x + x + n[0]), say).toBe(n[1]);
    if (id === 'two-share') expect(x + x + n[1], say).toBe(n[0]);
    if (id === 'coins-mix') expect(10 * x + 5 * (n[2] - x), say).toBe(n[3]);
  }
});

test('things to draw with a compass can be drawn, and the key says how to check them', () => {
  for (const { done: html, key, say } of of('construct')) {
    const done = html.replace(/\u00a0/g, ' ');
    const n = numbersIn(text(done));
    const cos = (d: number) => Math.cos((d * Math.PI) / 180);
    const k = numbersIn(key);
    if (done.includes('वृत्त')) expect(k[0], say).toBe(2 * n[0]);
    else if (done.includes('लंब समद्विभाजक')) expect(k[0], say).toBe(n[0] / 2);
    else if (done.includes('परकार से दो')) expect(k[0], say).toBe(n[0] / 2);
    else if (done.includes('CA =')) { const [ab, bc, ca] = n; expect(ab < bc + ca && bc < ab + ca && ca < ab + bc, say).toBe(true); expect(ab * ab + ca * ca - 2 * ab * ca * cos(k[0]) - bc * bc, say).toBeCloseTo(0, -1); }
    else if (done.includes('कोण A')) { const [side, a, b] = n; expect(k[0], say).toBe(180 - a - b); expect((side * Math.sin((b * Math.PI) / 180)) / Math.sin((k[0] * Math.PI) / 180), say).toBeCloseTo(k[1], 0); }
    else expect(Math.sqrt(n[0] ** 2 + n[1] ** 2 - 2 * n[0] * n[1] * cos(n[2])), say).toBeCloseTo(k[0], 0);
  }
});

test('every question type of these topics is checked above', () => {
  const kinds = new Set(all.flatMap((s) => s.skill.kinds.options));
  // Checked in factors.test.ts.
  for (const k of ['hcf', 'lcm']) kinds.delete(k);
  expect([...kinds].filter((k) => !seen.has(k))).toEqual([]);
  expect([...kinds].every((k) => k in kindList)).toBe(true);
  expect(skillCodes.filter((c) => /^M\d+$/.test(c)).length).toBe(121);
});
