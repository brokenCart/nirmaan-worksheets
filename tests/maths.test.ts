import { describe, expect, test } from 'vitest';
import { carries } from '../src/packs/maths/facts.ts';
import { fill, shopAsks, templates, things, type StoryItem } from '../src/packs/maths/stories.ts';
import { change, fillValues } from '../src/core/packs.ts';
import parts from '../src/packs/maths/word-parts.json';
import { called, everySheet, itemsOf, make, text } from './helpers.ts';

/** Works a sum out from the printed text only, without the generator's own functions. */
function value(side: string): number {
  const bits = side.trim().split(' ');
  let r = Number(bits[0]);
  for (let i = 1; i < bits.length; i += 2) {
    const n = Number(bits[i + 1]);
    r = bits[i] === '+' ? r + n : bits[i] === '−' ? r - n : bits[i] === '×' ? r * n : Math.floor(r / n);
  }
  return r;
}
const SUM = /\d+(?: [+−×÷] \d+)+ = \d+(?: \+ \d+)?(?:, बाकी \d+)?/g;
function isRight(written: string): boolean {
  const line = written.replace(/(\d),(?=\d)/g, '$1');
  const sums = line.match(SUM) ?? [];
  return sums.length > 0 && sums.every((s) => {
    const [main, left] = s.split(', बाकी ');
    const [a, b] = main.split(' = ');
    if (left !== undefined) { const [x, y] = a.split(' ÷ ').map(Number); return Number(b) * y + Number(left) === x && Number(left) < y; }
    if (a.includes('÷')) { const [x, y] = a.split(' ÷ ').map(Number); return Number(b) * y === x; }
    return value(a) === value(b);
  });
}
const settingsOf = called;
const NOT_SUMS = ['count', 'countPick', 'draw', 'more', 'trace', 'gaps', 'around', 'order', 'biggest', 'compare', 'compareSums', 'grid', 'sticks', 'split', 'build', 'blocks', 'split3', 'build3', 'expand', 'check', 'firstSign', 'inOrder', 'orderCheck', 'addBrackets',
  // Checked in everyday.test.ts.
  'split5', 'build5', 'expand5', 'worth5', 'commas', 'moneyCount', 'moneyPick', 'moneyMake', 'clockRead', 'clockDraw', 'howLong', 'fracName', 'fracShade', 'fracOf',
  // Checked in patterns.test.ts.
  'equalBars', 'equalNums', 'biggerBars', 'biggerNums', 'shapeNext', 'shapePick', 'shapeGap', 'numNext', 'numGap', 'numRule',
  // Checked in measures.test.ts.
  'rulerRead', 'rulerDraw', 'unitPick', 'unitDown', 'unitUp', 'unitMixed', 'unitSplit', 'unitBigger',
  // Checked in fractions.test.ts.
  'addBars', 'addNums', 'unlikeSteps', 'unlikeNums', 'decName', 'decWrite', 'decSplit', 'decBigger', 'decColumn', 'decSum', 'pctName', 'pctFrac', 'pctOf',
  // Checked in factors.test.ts and shapes.test.ts.
  'multiplesOf', 'factorsOf', 'multiplePick', 'primePick', 'hcf', 'lcm', 'nameShape', 'countSides', 'angleName', 'angleRead', 'angleDraw', 'rimSquares', 'rimSides', 'areaSquares', 'areaSides', 'graph',
  // Checked in numbers.test.ts and problems.test.ts.
  'mixedBars', 'toMixed', 'fromMixed', 'timesFrac', 'divideFrac', 'flipFrac', 'decShift', 'decTimes', 'decDivide', 'roundLine', 'roundTo', 'roundSum', 'sayBig', 'negBigger', 'negOrder', 'negJump', 'negSum',
  'ratioName', 'ratioSimple', 'ratioEqual', 'ratioShare', 'rateTable', 'meanOf', 'meanGap', 'problem', 'trade', 'calendar', 'dateLater', 'spans', 'valueX', 'solveX'];
const sheets = [...everySheet('M', 40)].filter((s) => !s.stream.blocked);

describe('maths answers', () => {
  test('every printed answer is arithmetically right', () => {
    const wrong: string[] = [];
    let checked = 0;
    for (const s of sheets) for (const { item, view, kind } of itemsOf(s)) {
      // Topics from M64 on are checked in school.test.ts.
      if (NOT_SUMS.includes(kind) || Number(s.skill.code.slice(1)) >= 64) continue;
      const line = text(view.answer(item, s.fmt));
      checked++;
      if (!isRight(line)) wrong.push(`${settingsOf(s)}: ${line}`);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(checked).toBeGreaterThan(8000);
  });

  test('right-or-wrong questions are marked correctly, and wrong ones really are wrong', () => {
    let [right, wrong] = [0, 0];
    for (const s of sheets) for (const { item, view, kind } of itemsOf(s)) {
      if (kind !== 'check') continue;
      const ok = isRight(text(view.question(item, s.fmt)));
      expect(text(view.answer(item, s.fmt)).startsWith(ok ? 'सही' : 'गलत'), settingsOf(s)).toBe(true);
      if (ok) right++; else wrong++;
    }
    expect(Math.min(right, wrong)).toBeGreaterThan((right + wrong) * 0.35);
  });

  test('comparisons use the right sign, and few are equal', () => {
    let [equal, all] = [0, 0];
    for (const s of sheets) for (const { item, view, kind } of itemsOf(s)) {
      if (!kind.startsWith('compare')) continue;
      const [, a, sign, b] = text(view.answer(item, s.fmt)).match(/^(.*) ([<>=]) (.*)$/)!;
      const [x, y] = [value(a), value(b)];
      expect(sign).toBe(x < y ? '<' : x > y ? '>' : '=');
      all++; if (x === y) equal++;
    }
    expect(equal / all).toBeLessThan(0.25);
  });

  test('tables to fill have the right numbers', () => {
    for (const s of sheets) for (const { item, view, kind } of itemsOf(s)) {
      if (kind !== 'grid') continue;
      const rows = [...view.solved(item, s.fmt).matchAll(/<tr>(.*?)<\/tr>/g)].map((r) => text(r[1]).split(' '));
      for (const row of rows.slice(1)) row.slice(1).forEach((n, i) => {
        expect(Number(n)).toBe(rows[0][0] === '×' ? Number(row[0]) * Number(rows[0][i + 1]) : Number(row[0]) + Number(rows[0][i + 1]));
      });
    }
  });

  test('pictures show exactly as many things as the answer says', () => {
    const drawn = (html: string) => (html.match(/<svg/g) ?? []).length;
    for (const s of sheets) for (const { item, view, kind } of itemsOf(s)) {
      const html = view.question(item, s.fmt);
      if (kind === 'count' || kind === 'countPick') expect(drawn(html)).toBe(Number(view.answer(item, s.fmt)));
      if (kind === 'draw') expect(drawn(view.solved(item, s.fmt))).toBe(item.n);
      if (kind === 'more') expect(drawn(html)).toBe(item.n + item.other);
      if (kind === 'array') expect((html.match(/<circle/g) ?? []).length).toBe(item.fact.r);
      if (kind === 'blocks') { const n = (c: string) => html.split(`class="${c}"`).length - 1; expect(100 * n('flat') + 10 * n('rod') + n('cube')).toBe(item.row[0]); }
      if (kind === 'sticks') expect(10 * (html.match(/class="bundle"/g) ?? []).length + (html.match(/class="stick"/g) ?? []).length).toBe(item.row[0]);
    }
  });

  test('number patterns go up or down evenly and start with two numbers given', () => {
    for (const s of sheets) for (const { item, kind } of itemsOf(s)) {
      if (kind !== 'gaps') continue;
      const jump = item.row[1] - item.row[0];
      expect(Math.abs(jump)).toBe(Number(s.spec.values.step));
      item.row.forEach((n: number, k: number) => k && expect(n - item.row[k - 1]).toBe(jump));
      expect(Math.min(...item.gaps)).toBeGreaterThan(1);
    }
  });

  test('questions never give the answer away', () => {
    for (const s of sheets) for (const { item, view, kind } of itemsOf(s)) {
      // The key says what to measure on the child's own drawing, so there is nothing to fill in.
      if (kind === 'construct') continue;
      expect(view.question(item, s.fmt), settingsOf(s)).not.toBe(view.solved(item, s.fmt));
    }
  });
});

describe('settings are obeyed', () => {
  const inside = (n: number, [lo, hi]: any) => n >= lo && n <= hi;
  test('adding and subtracting: ranges and carrying', () => {
    for (const s of sheets) for (const { item: { fact } } of itemsOf(s)) {
      if (!fact || !'+-'.includes(fact.op)) continue;
      const { num, two, sum, take, carry, terms } = s.spec.values as any;
      if (fact.op === '+') { const [first, ...others] = fact.nums; const fits = ([a, ...b]: number[]) => inside(a, num) && b.every((n) => inside(n, two)); expect((fits([first, ...others]) || (String(num) === String(two) && fits(fact.nums))) && inside(fact.r, sum), settingsOf(s)).toBe(true); expect(fact.nums.length).toBe(Number(terms ?? 2)); }
      else expect(inside(fact.nums[0], num) && inside(fact.nums[1], take) && fact.r >= 0, settingsOf(s)).toBe(true);
      if (carry && carry !== 'any') expect(carries(fact.nums, fact.op), settingsOf(s)).toBe(carry === 'yes');
    }
  });
  test('multiplying and dividing: only the tables chosen', () => {
    for (const s of sheets) for (const { item: { fact } } of itemsOf(s)) {
      if (!fact || !'*/'.includes(fact.op) || s.skill.params?.long) continue;
      const { tables, by, rem } = s.spec.values as any;
      const on = tables.map(Number);
      if (fact.op === '*') expect(on.some((t: number, _: number) => (fact.nums[0] === t && inside(fact.nums[1], by)) || (fact.nums[1] === t && inside(fact.nums[0], by))), settingsOf(s)).toBe(true);
      else { expect(on.includes(fact.nums[1]) && inside(fact.r, by), settingsOf(s)).toBe(true); if (rem === 'no') expect(fact.rem ?? 0).toBe(0); if (rem === 'yes') expect(fact.rem).toBeGreaterThan(0); }
    }
  });
  test('long multiplication: both numbers from their ranges, and the two rows add up to the answer', () => {
    let rows = 0;
    for (const s of sheets) if (s.skill.code === 'M20') for (const { item, view, kind } of itemsOf(s)) {
      const { num, two } = s.spec.values as any;
      const [a, b] = item.fact.nums;
      expect(inside(a, num) && inside(b, two), settingsOf(s)).toBe(true);
      if (kind !== 'column' || b < 10) continue;
      const [, halves, answer] = view.solved(item, s.fmt).split(/<div class="under[^"]*">/).map((x: string) => x.replace(/<i>\+<\/i>/, '|').replace(/<[^>]+>|\s/g, ''));
      const [ones, tens] = halves.split('|').map(Number);
      expect([ones, tens, ones + tens]).toEqual([a * (b % 10), a * (b - (b % 10)), Number(answer)]);
      rows++;
    }
    expect(rows).toBeGreaterThan(20);
  });
  test('long division: both numbers from their ranges, and every step of the working is right', () => {
    let [worked, over, exact, zeros] = [0, 0, 0, 0];
    for (const s of [...sheets, ...everySheet('M21', 40)]) if (s.skill.code === 'M21') for (const { item, view, kind } of itemsOf(s)) {
      const { num, by, rem } = s.spec.values as any;
      const [a, b] = item.fact.nums;
      expect(inside(a, num) && inside(b, by) && b >= 2, settingsOf(s)).toBe(true);
      expect(item.fact.rem, settingsOf(s)).toBe(rem === 'no' ? undefined : a % b);
      if (rem === 'yes') expect(a % b).toBeGreaterThan(0);
      if (kind !== 'longDiv') continue;
      // Read back from the page as columns of digits, and checked against the sum itself.
      const solved = view.solved(item, { n: String });
      const rows = [...solved.matchAll(/<div class="digits[^"]*">(.*?)<\/div>/g)].map(([, html]) => ({
        take: html.includes('taken'), cells: [...html.matchAll(/<span[^>]*>(?:<i>−<\/i>)?(\d?)<\/span>/g)].map((m) => m[1]),
      }));
      const [top, dividend, ...steps] = rows;
      const w = String(a).length;
      expect(Number(dividend.cells.join(''))).toBe(a);
      expect(top.cells.length).toBe(w);
      expect(Number(top.cells.join(''))).toBe(Math.floor(a / b));
      const at = (cells: string[]) => Number(cells.join('')) * 10 ** (w - cells.length);
      let left = a;
      const taken = steps.filter((r) => r.take);
      taken.forEach((r) => { const q = Number(top.cells[r.cells.length - 1]); expect(q).toBeGreaterThan(0); expect(Number(r.cells.join(''))).toBe(q * b); left -= at(r.cells); });
      expect(left).toBe(a % b);
      expect(taken.length).toBe(top.cells.filter((c) => Number(c)).length);
      // Each row that is left is what remains so far, down to the digit reached.
      let sofar = a;
      steps.forEach((r) => { if (r.take) sofar -= at(r.cells); else expect(Number(r.cells.join(''))).toBe(Math.floor(sofar / 10 ** (w - r.cells.length))); });
      expect(steps.length).toBe(taken.length * 2);
      worked++;
      if (a % b) over++; else exact++;
      if (/0/.test(String(item.fact.r))) zeros++;
    }
    expect(Math.min(worked / 5, over, exact, zeros)).toBeGreaterThan(50);
  });
  test('ordinary long divisions have answers of two digits or more', () => {
    for (const s of everySheet('M21', 30, {}, false)) for (const { item } of itemsOf(s)) expect(item.fact.r, called(s)).toBeGreaterThan(9);
  });
  test('impossible long divisions are explained, and one kind is never left without sums', () => {
    expect(make('M21', { values: { num: [10, 20], by: [90, 99] } }).stream.blocked?.text).toContain('Change the numbers');
    for (const kinds of [['check'], ['result'], ['longDiv']]) for (const rem of ['no', 'mix', 'yes']) expect(make('M21', { level: 'harder', values: { kinds, rem } }).spec.picks.length).toBeGreaterThan(5);
  });
  test('hundreds, tens and ones: numbers from the range, zeros included, and the parts add up', () => {
    let zeros = 0;
    for (const s of sheets) if (s.skill.code === 'M12') for (const { item, view, kind } of itemsOf(s)) {
      const [n] = item.row;
      expect(inside(n, s.spec.values.num), settingsOf(s)).toBe(true);
      const [lo, hi] = s.spec.values.num as [number, number];
      if (hi > lo + 1) expect(n % 100, settingsOf(s)).toBeGreaterThan(0);
      if (String(n).includes('0')) zeros++;
      const line = text(view.solved(item, { n: String }));
      const digits = [...String(n)].map(Number);
      if (kind === 'expand') { const [whole, sum] = line.split(' = '); expect(sum.split(' + ').map(Number)).toEqual([digits[0] * 100, digits[1] * 10, digits[2]]); expect(value(sum)).toBe(Number(whole)); }
      else expect(line.match(/\d+/g)!.map(Number), line).toEqual(kind === 'split3' ? [n, ...digits] : [...digits, n]);
      expect(text(view.answer(item, { n: String }))).toBe(kind === 'expand' ? line : `${digits[0]} hundreds, ${digits[1]} tens, ${digits[2]} ones: ${n}`);
    }
    expect(zeros).toBeGreaterThan(20);
  });
  test('word problems reach the size of number asked for', () => {
    for (const code of ['M15', 'M24']) for (const max of [1000, 5000, 10000, 50000, 99999]) for (let seed = 1; seed <= 6; seed++) {
      const s = make(code, { seed, level: 'easier', values: { max: String(max), ...(code === 'M15' && { twist: ['plain', 'compare', 'missing'] }) }, count: 8, pages: 4 });
      const top = itemsOf(s).map((x) => Math.max(...x.item.steps.flatMap((q: any) => [q.x, q.r])));
      expect(Math.max(...top), settingsOf(s)).toBeGreaterThan(max * 0.3);
      expect(Math.max(...top)).toBeLessThanOrEqual(max);
    }
  });
  test('× and ÷ in stories stay in the tables, or go past them, as chosen', () => {
    for (const wide of ['no', 'yes']) for (const code of ['M15', 'M24', 'M22']) for (let seed = 1; seed <= 10; seed++) {
      const s = make(code, { seed, values: { wide, max: '10000', ops: ['*', '/'] }, count: 8, pages: 4 });
      for (const { item } of itemsOf(s)) {
        const t = templates.find((x) => x.id === item.key.split(':')[0])!;
        if (item.steps.some((q: any) => '*/'.includes(q.op))) expect(Boolean(t.wide), `${settingsOf(s)} ${t.id}`).toBe(wide === 'yes');
      }
    }
  });
  test('stories: limit, tables, operations and topics', () => {
    for (const s of sheets) for (const { item, kind } of itemsOf(s)) {
      if (!['story', 'spare', 'sign', 'signSolve'].includes(kind)) continue;
      const { max, ops, topics } = s.spec.values as any;
      const i = item as StoryItem;
      for (const n of i.text.match(/\d+/g) ?? []) if (max) expect(Number(n), settingsOf(s)).toBeLessThanOrEqual(Number(max));
      if (ops) expect(ops).toContain(i.op);
      expect(topics).toContain(templates.find((t) => t.id === i.key.split(':')[0])!.topic);
    }
  });
  test('answers follow the numbers, and any size of sum can be asked for', () => {
    const start = fillValues('M13', 'easier');
    let v = change('M13', 'easier', start, 'num', [9999, 9999]);
    expect(v.sum).toEqual([10009, 10098]);
    v = change('M13', 'easier', v, 'two', [10, 10]);
    expect(v.sum).toEqual([10009, 10009]);
    const one = make('M13', { values: v });
    expect(itemsOf(one).map((x) => x.item.fact.nums)).toEqual([[9999, 10]]);
    v = change('M13', 'easier', change('M13', 'easier', start, 'num', [10, 99999]), 'two', [10, 99999]);
    expect(v.sum).toEqual([20, 199998]);
    const lengths = new Set(itemsOf(make('M13', { values: v, count: 40, pages: 9 })).flatMap((x) => x.item.fact.nums.map((n: number) => String(n).length)));
    expect([...lengths].sort()).toEqual([2, 3, 4, 5]);
    // Narrowed by hand, it holds until the numbers change, and never leaves what is possible.
    v = change('M13', 'easier', v, 'sum', [5000, 5010]);
    expect(v.sum).toEqual([5000, 5010]);
    expect(make('M13', { values: v }).spec.picks.length).toBeGreaterThan(5);
    v = change('M13', 'easier', v, 'terms', '3');
    expect(v.sum).toEqual([30, 299997]);
  });
  test('turning on more kinds puts more kinds on the sheet', () => {
    const s = make('M04', { values: { kinds: ['result', 'missing', 'bond', 'check'] }, count: 12 });
    expect(new Set(itemsOf(s).map((x) => x.kind)).size).toBe(4);
  });
  test('impossible settings are explained, not printed', () => {
    const s = make('M04', { values: { num: [1, 2], sum: [15, 20] } });
    expect(s.stream.blocked?.text).toContain('Change the numbers');
  });
});

test('questions never repeat on a sheet', () => {
  for (const s of sheets) {
    const keys = itemsOf(s).map((x) => x.item.key);
    expect(new Set(keys).size, `${settingsOf(s)}: ${keys}`).toBe(keys.length);
  }
});

test('ordinary sheets avoid sums that need no thought', () => {
  for (const s of everySheet('M', 20, {}, false)) if (s.skill.code > 'M11') for (const { item: { fact } } of itemsOf(s)) if (fact) expect(Math.min(...fact.nums), called(s)).toBeGreaterThan(1);
});

describe('word problems', () => {
  test('every template agrees with every noun and name', () => {
    const { names, givers } = parts;
    for (const t of templates) for (const who of names) for (const id of t.things ?? ['kela']) {
      const thing = things[id];
      const thing2 = Object.entries(things).find(([k]) => k !== id)![1];
      const line = fill(t.text, { who, who2: names[(names.indexOf(who) + 1) % names.length], giver: givers[0], thing, thing2 }, { a: 12, b: 3, c: 2, d: 4 });
      expect(line).not.toMatch(/[{}|]|undefined/);
      if (t.text.includes('{thing}') && t.unit === '{thing}') expect(line).toContain(thing.g === 'f' ? 'कितनी' : 'कितने');
      if (/\{who\?(पढ़ता|बचाता)/.test(t.text)) expect(/ती है/.test(line)).toBe(who.g === 'f');
    }
  });
  test('words that take a fixed gender are only used with nouns of that gender', () => {
    for (const t of templates) if (/अच्छे|अच्छी/.test(t.text)) for (const id of t.things!) expect(things[id].g).toBe('m');
  });
  test('templates only name nouns that exist, and price those they sell', () => {
    for (const t of templates) for (const id of t.things ?? []) {
      expect(Object.keys(things)).toContain(id);
      if (Object.values(t.nums).some((n) => String(n).startsWith('price')) || t.price) expect(things[id].price, `${t.id} ${id}`).toBeTruthy();
    }
  });
  test('people pay with the smallest note that covers it', () => {
    let seen = 0;
    for (const s of [...sheets, ...everySheet('M24', 60, {}, false)]) for (const { item } of itemsOf(s)) {
      const m = (item.text as string | undefined)?.match(/(\d+) रुपये दिए। कितने रुपये वापस/);
      if (!m) continue;
      seen++;
      const last = item.steps[item.steps.length - 1];
      expect([10, 20, 50, 100, 200, 500, 1000].find((n) => n > last.y)).toBe(Number(m[1]));
    }
    expect(seen).toBeGreaterThan(30);
  });
  test('ordinary sheets do not reuse a story', () => {
    for (const s of everySheet('MB0', 30, {}, false)) {
      const used = itemsOf(s).filter((x) => x.item.text).map((x) => x.item.key.split(':')[0]);
      expect(new Set(used).size, `${called(s)} ${used}`).toBe(used.length);
    }
  });
  test('names in one story are different people', () => {
    for (const s of sheets) for (const { item } of itemsOf(s)) {
      const m = item.text?.match(/^(\S+) के पास .*? हैं। (\S+) के पास/);
      if (m) expect(m[1]).not.toBe(m[2]);
    }
  });
});

describe('word problems with an extra number', () => {
  const idOf = (key: string) => key.split(':')[0];
  const isExtra = (key: string) => templates.find((t) => t.id === idOf(key))?.twist === 'extra';
  test('each story has one number that the working does not use, and no other number in words', () => {
    const extra = templates.filter((t) => t.twist === 'extra');
    for (const op of ['+', '-', '*', '/']) expect(extra.filter((t) => t.op === op).length, op).toBeGreaterThanOrEqual(7);
    for (const t of extra) {
      const shown = [...t.text.matchAll(/\{([a-d])\}/g)].map((m) => m[1]);
      expect(shown.sort(), t.id).toEqual(['a', 'b', 'd']);
      expect(shown.filter((id) => !t.steps.join().includes(id)), t.id).toEqual(['d']);
      expect(t.text, t.id).not.toMatch(/(^| )(दो|दोनों|तीन|चार|पाँच|छह|सात|आठ|नौ|दस|आधा|आधे) /);
    }
  });
  test('the number crossed out is in the story once and nowhere in the working', () => {
    let seen = 0;
    for (const s of sheets) if (s.skill.code === 'M23') for (const { item, view, kind } of itemsOf(s)) {
      const i = item as StoryItem;
      expect(isExtra(i.key), i.key).toBe(true);
      expect((i.text.match(/\d+/g) ?? []).filter((n) => Number(n) === i.spare).length, i.text).toBe(1);
      expect(i.steps.flatMap((q) => [q.x, q.y, q.r]), i.text).not.toContain(i.spare);
      const struck = [...view.solved(i, s.fmt).matchAll(/<s>(.*?)<\/s>/g)].map((m) => Number(m[1].replace(/,/g, '')));
      expect(struck).toEqual(kind === 'spare' ? [i.spare] : []);
      expect(view.question(i, s.fmt)).not.toContain('<s>');
      expect(view.answer(i, s.fmt)).toContain(`Not needed: ${s.fmt.n(i.spare!)}.`);
      if (kind === 'spare') seen++;
    }
    expect(seen).toBeGreaterThan(50);
  });
  test('they stay in their own skill', () => {
    for (const s of sheets) if (s.skill.code !== 'M23') for (const { item } of itemsOf(s)) if (item.text) expect(isExtra(item.key), `${called(s)} ${item.key}`).toBe(false);
  });
  test('ordinary sheets do not reuse a story', () => {
    for (const s of everySheet('M23', 60, {}, false)) {
      const used = itemsOf(s).map((x) => idOf(x.item.key));
      expect(new Set(used).size, `${called(s)} ${used}`).toBe(used.length);
      expect(s.spec.picks.length, called(s)).toBe(4);
    }
  });
});

test('price list questions can be answered from the list on the page', () => {
  for (const s of sheets) {
    if (s.skill.code !== 'M25') continue;
    const list = [...s.stream.intro!.html(s.fmt).matchAll(/<span>(.*?)<\/span><b>(\d+) /g)].map(([, name, price]) => [name, Number(price)] as const);
    expect(new Set(list.map(([, p]) => p)).size).toBe(6);
    for (const { item } of itemsOf(s)) {
      const ask = shopAsks.find((a) => a.id === item.key.split(':')[0])!;
      const x = list.find(([name]) => things[item.key.split(':')[1]].sg === name)!;
      expect(item.steps.some((step: any) => step.x === x[1] || step.y === x[1]), `${ask.id} ${item.text}`).toBe(true);
    }
  }
});

describe('order of operations', () => {
  /** JavaScript has the same rules for the order of working, so it checks what is printed. */
  const worth = (line: string): number => {
    const sum = line.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    expect(sum).toMatch(/^[\d+\-*/() ]+$/);
    return Function(`return ${sum}`)();
  };
  /** Without the spaces that taking out the tags leaves next to brackets. */
  const printed = (html: string) => text(html).replace(/\( /g, '(').replace(/ \)/g, ')');
  const all = [...everySheet('M26', 60)].filter((s) => !s.stream.blocked);
  const each = (kind?: string) => all.flatMap((s) => itemsOf(s).filter((x) => !kind || x.kind === kind).map((x) => ({ ...x, s })));

  test('every step has the same value, and one sign fewer than the last', () => {
    let seen = 0;
    for (const { item, view, s } of each('inOrder')) {
      const steps = view.answer(item, s.fmt).split(' = ');
      expect(new Set(steps.map(worth)).size, `${called(s)}: ${steps}`).toBe(1);
      steps.forEach((step, i) => expect(step.match(/[+−×÷]/g)?.length ?? 0).toBe(steps.length - 1 - i));
      // The lines to write on, or the box, end with the same answer.
      expect(printed(view.solved(item, s.fmt)).split('= ').pop()).toBe(steps[steps.length - 1]);
      seen++;
    }
    expect(seen).toBeGreaterThan(500);
  });

  test('right-or-wrong questions are marked correctly, in fair shares', () => {
    let [right, wrong] = [0, 0];
    for (const { item, view, s } of each('orderCheck')) {
      const [sum, claim] = printed(view.question(item, s.fmt)).replace(/ सही गलत$/, '').split(' = ');
      const ok = worth(sum) === Number(claim);
      expect(view.answer(item, s.fmt).startsWith(ok ? 'सही' : 'गलत'), called(s)).toBe(true);
      if (ok) right++; else wrong++;
    }
    expect(Math.min(right, wrong)).toBeGreaterThan((right + wrong) * 0.35);
  });

  test('only one place for the brackets gives the answer, and the question does not show it', () => {
    let seen = 0;
    for (const { item, view, s } of each('addBrackets')) {
      const [sum, r] = printed(view.question(item, s.fmt)).split(' = ');
      expect(sum).not.toMatch(/[()]/);
      const bits = sum.split(' ');
      const found: string[] = [];
      for (let from = 0; from < bits.length; from += 2) for (let to = from + 2; to < bits.length; to += 2) {
        if (to - from === bits.length - 1) continue;
        const tried = bits.map((b, i) => `${i === from ? '(' : ''}${b}${i === to ? ')' : ''}`).join(' ');
        if (Math.abs(worth(tried) - Number(r)) < 1e-9) found.push(tried);
      }
      expect(found, called(s)).toEqual([view.answer(item, s.fmt).split(' = ')[0]]);
      expect(worth(sum), called(s)).not.toBe(Number(r));
      seen++;
    }
    expect(seen).toBeGreaterThan(200);
  });

  test('the sign to do first is right, and is not always the first or the last one', () => {
    let [early, late] = [0, 0];
    for (const { item, view, s } of each('firstSign')) {
      const { nums, ops, wrap } = item.sum;
      const inside = ops.map((_: string, i: number) => i).filter((i: number) => !wrap || (i >= wrap[0] && i < wrap[1]));
      const first = inside.find((i: number) => '*/'.includes(ops[i])) ?? inside[0];
      expect(item.first, called(s)).toBe(first);
      expect(text(view.answer(item, s.fmt))).toContain(`${nums[first]} `);
      expect(view.solved(item, s.fmt).split('ringed').length).toBe(2);
      if (first) late++; else early++;
    }
    expect(Math.min(early, late)).toBeGreaterThan((early + late) * 0.25);
  });

  test('numbers stay whole, above 0 and inside the settings', () => {
    for (const { item, kind, s } of each()) {
      const { ops, max, tables, brackets, terms } = s.spec.values as any;
      const why = `${called(s)}: ${item.key}`;
      expect(terms, why).toContain(String(item.sum.nums.length));
      for (const op of item.sum.ops) expect(ops, why).toContain(op);
      for (const n of [item.sum, ...item.steps].flatMap((x) => x.nums)) expect(Number.isInteger(n) && n > 0 && n <= Number(max), why).toBe(true);
      if (kind !== 'addBrackets' && brackets !== 'mix') expect(Boolean(item.sum.wrap), why).toBe(brackets === 'yes');
      item.sum.ops.forEach((op: string, i: number) => { if (op === '/' && !item.sum.wrap) expect(tables, why).toContain(String(item.sum.nums[i + 1])); });
    }
  });

  test('ordinary sheets are full, use every sign, and have sums with and without brackets', () => {
    const used = new Set<string>();
    let [without, wrapped] = [0, 0];
    for (const s of everySheet('M26', 40, {}, false)) {
      expect(s.spec.picks.length, called(s)).toBe(s.spec.level === 'easier' ? 10 : 6);
      for (const { item, kind } of itemsOf(s)) { item.sum.ops.forEach((op: string) => used.add(op)); if (kind === 'inOrder') { if (item.sum.wrap) wrapped++; else without++; } }
    }
    expect([...used].sort()).toEqual(['*', '+', '-', '/']);
    expect(Math.min(without, wrapped)).toBeGreaterThan((without + wrapped) * 0.3);
  });

  test('settings where the order cannot matter are explained', () => {
    expect(make('M26', { values: { ops: ['+'], brackets: 'no' } }).stream.blocked?.text).toContain('Tick more signs');
  });
});
