import { describe, expect, test } from 'vitest';
import { withCount, withSwap } from '../src/core/generate.ts';
import { carries } from '../src/packs/maths/facts.ts';
import { keyPages } from '../src/sheet/render.ts';
import { called, everySheet, hindi, itemsOf, make, text } from './helpers.ts';

test('an absurd number of questions is answered at once', () => {
  const s = make('M24', { level: 'harder' });
  const from = performance.now();
  expect(withCount(s, 999999).length).toBeLessThanOrEqual(60);
  expect(performance.now() - from).toBeLessThan(3000);
});

describe('Hindi', () => {
  const every = hindi.taught!.sections[0].sets.flatMap((s) => s.tokens.map((t) => t.id));
  test('a blocked sheet always offers something to tick, and ticking it helps', () => {
    for (const code of ['H18', 'H26', 'H24', 'H25', 'H05']) {
      let taught = code === 'H05' ? every.slice(0, 5) : every;
      let s = make(code, { taught });
      for (let taps = 0; s.stream.blocked && taps < 5; taps++) {
        expect(s.stream.blocked.tick?.length, code).toBeGreaterThan(0);
        taught = [...taught, ...s.stream.blocked.tick!];
        s = make(code, { taught });
      }
      expect(s.stream.blocked, code).toBeUndefined();
    }
  });
  test('with three letters, no answer is given away by the example', () => {
    for (const code of ['H01', 'H03']) for (let seed = 1; seed < 9; seed++) {
      const s = make(code, { taught: ['क', 'ख', 'ग'], seed });
      expect(s.stream.examples).toEqual([]);
      expect(s.stream.notice!.text).toContain('Only 3 ');
    }
  });
  test('wrong choices never name the same drawing', () => {
    for (const [code, word, never] of [['H13', 'ढोल', ['ढोलक']], ['H06', 'पत्ता', ['पत्ती', 'पत्र']]] as const) for (let seed = 1; seed < 40; seed++) {
      for (const { item } of itemsOf(make(code, { seed, count: 60, pages: 4, values: { kinds: ['picWord'] } }))) if (item.word === word) for (const n of never) expect(item.choices).not.toContain(n);
    }
  });
  test('letters to put in order do not also spell another everyday word', () => {
    for (let seed = 1; seed < 30; seed++) for (const { item } of itemsOf(make('H04', { seed, count: 60, pages: 4, values: { kinds: ['arrange'] } }))) expect(['कप', 'मग', 'जग', 'मन', 'रन', 'हक', 'रस']).not.toContain(item.word);
  });
});

describe('maths', () => {
  test('"sometimes" left over gives both sorts to every kind of question', () => {
    for (const kinds of [['result', 'longDiv'], ['longDiv']]) for (let seed = 1; seed < 9; seed++) {
      const s = make('M21', { level: 'harder', seed, count: 20, pages: 6, values: { kinds, rem: 'mix' } });
      for (const kind of kinds) expect(new Set(itemsOf(s).filter((x) => x.kind === kind).map((x) => x.item.fact.rem > 0)).size, called(s)).toBe(2);
    }
  });
  test('tables obey the carrying setting', () => {
    for (const carry of ['no', 'yes']) for (let seed = 1; seed < 20; seed++) for (const { item } of itemsOf(make('M13', { seed, values: { kinds: ['grid'], carry } }))) {
      for (const x of item.down) for (const y of item.across) expect(carries([x, y], '+')).toBe(carry === 'yes');
    }
  });
  test('three long numbers can be added without carrying', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = make('M13', { seed, values: { kinds: ['column'], num: [10000, 99999], two: [10000, 99999], sum: [30000, 299997], terms: '3', carry: 'no' } });
      expect(s.stream.items.length).toBeGreaterThan(8);
      for (const { item } of itemsOf(s)) expect(carries(item.fact.nums, '+')).toBe(false);
    }
  });
  test('question types that cannot be used are named', () => {
    expect(make('M07', { level: 'harder', values: { kinds: ['pics', 'result'], num: [8, 12], two: [8, 12] } }).stream.notice!.text).toContain('With pictures');
    expect(make('M15', { level: 'harder', values: { ops: ['+', '*', '/'], max: '20', wide: 'yes' } }).stream.notice!.text).toContain('×');
  });
  test('the step is printed when counting in 5s', () => {
    const s = make('M02', { values: { kinds: ['around'], step: '5', num: [0, 50] } });
    const { item, view } = itemsOf(s)[0];
    expect(view.question(item, s.fmt)).toContain('+5');
  });
  test('the key says when nothing is left over', () => {
    const s = make('M21', { level: 'harder', count: 20, pages: 6, values: { rem: 'mix' } });
    expect(text(keyPages(s).join(' '))).toMatch(/बाकी 0/);
  });
  test('swapping never brings back the question just removed', () => {
    const s = make('M17');
    const picks = withSwap(s, 0)!;
    expect(picks[0]).not.toBe(s.spec.picks[0]);
  });
});

describe('no question is asked twice', () => {
  /** What a question asks, whatever order or layout it is printed in. */
  const asks = (i: any): string => {
    const sorted = (list: number[]) => [...list].sort((a, b) => a - b).join();
    if (i.fact) return `${i.fact.op}${'+*'.includes(i.fact.op) ? sorted(i.fact.nums) : i.fact.nums}`;
    if (i.sides) return i.sides.map(sorted).sort().join('?');
    if (i.kind === 'order' || i.kind === 'biggest') return sorted(i.row);
    if (i.steps) return i.kind === 'shop' ? i.key : i.key.split(':')[0];
    return `${i.kind} ${i.key}`;
  };
  test.each(['H', 'M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9'])('%s', (prefix) => {
    for (const s of everySheet(prefix, 12, { count: 60, pages: 4 })) {
      const all = itemsOf(s).map((x) => asks(x.item));
      expect(all.filter((x, i) => all.indexOf(x) !== i), called(s)).toEqual([]);
    }
  }, 60000);
  test('new sheets have as many questions as they ask for, or nearly', () => {
    const few: string[] = [];
    for (const s of everySheet('', 6, {}, false)) if (s.spec.picks.length < s.skill.count[s.spec.level] * 0.6) few.push(`${s.skill.code} ${s.spec.level} ${s.spec.picks.length}/${s.skill.count[s.spec.level]}`);
    // Tall questions can fill the page first.
    expect(few).toEqual([]);
  });
});
