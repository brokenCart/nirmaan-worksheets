import { describe, expect, test } from 'vitest';
import { setupFor, specFor, unpin, type State } from '../src/app/state.ts';
import { decodeSpec } from '../src/core/code.ts';
import { generateSheet, withCount, withSwap } from '../src/core/generate.ts';
import { carries } from '../src/packs/maths/facts.ts';
import { keyPages } from '../src/sheet/render.ts';
import { everySheet, hindi, itemsOf, make, text } from './helpers.ts';
import oldCodes from './old-codes.json';

const state = (extra: Partial<State> = {}): State =>
  ({ skill: 'MC01', setups: {}, seed: 1, devanagariDigits: false, example: true, withKey: true, last: {}, taught: {}, kept: {}, ...extra });

describe('sheets opened from old codes', () => {
  test('changing one thing leaves the questions alone', () => {
    for (const code of Object.values(oldCodes as Record<string, Record<string, unknown>>).flatMap((v) => Object.keys(v).slice(0, 40))) {
      const pinned = decodeSpec(code)!;
      const before = generateSheet(pinned);
      const s = state({ pinned });
      unpin(s);
      s.devanagariDigits = !s.devanagariDigits;
      expect(itemsOf(generateSheet(specFor(s))).map((x) => x.item.key), code).toEqual(itemsOf(before).map((x) => x.item.key));
      expect(Object.values(s.last)).toEqual([pinned.skill]);
      expect(setupFor(s).count).toBe(pinned.picks.length);
    }
  });
});

test('an absurd number of questions is answered at once', () => {
  const s = make('MB03', { level: 'harder' });
  const from = performance.now();
  expect(withCount(s, 999999).length).toBeLessThanOrEqual(60);
  expect(performance.now() - from).toBeLessThan(3000);
});

describe('Hindi', () => {
  const every = hindi.taught!.sections[0].sets.flatMap((s) => s.tokens.map((t) => t.id));
  test('a blocked sheet always offers something to tick, and ticking it helps', () => {
    for (const code of ['HB01', 'HB05', 'HB10', 'HB11', 'HC05']) {
      let taught = code === 'HC05' ? every.slice(0, 5) : every;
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
    for (const code of ['HC01', 'HC03']) for (let seed = 1; seed < 9; seed++) {
      const s = make(code, { taught: ['क', 'ख', 'ग'], seed });
      expect(itemsOf(s).length).toBe(3);
      expect(s.stream.notice!.text).toContain('Only 3 ');
    }
  });
  test('wrong choices never name the same drawing', () => {
    for (const [code, word, never] of [['HC13', 'ढोल', ['ढोलक']], ['HC06', 'पत्ता', ['पत्ती', 'पत्र']]] as const) for (let seed = 1; seed < 40; seed++) {
      for (const { item } of itemsOf(make(code, { seed, count: 60, pages: 4, values: { kinds: ['picWord'] } }))) if (item.word === word) for (const n of never) expect(item.choices).not.toContain(n);
    }
  });
  test('letters to put in order do not also spell another everyday word', () => {
    for (let seed = 1; seed < 30; seed++) for (const { item } of itemsOf(make('HC04', { seed, count: 60, pages: 4, values: { kinds: ['arrange'] } }))) expect(['कप', 'मग', 'जग', 'मन', 'रन', 'हक', 'रस']).not.toContain(item.word);
  });
});

describe('maths', () => {
  test('"sometimes" left over gives both sorts to every kind of question', () => {
    for (const kinds of [['result', 'longDiv'], ['longDiv']]) for (let seed = 1; seed < 9; seed++) {
      const s = make('MB13', { level: 'harder', seed, count: 20, pages: 6, values: { kinds, rem: 'mix' } });
      for (const kind of kinds) expect(new Set(itemsOf(s).filter((x) => x.kind === kind).map((x) => x.item.fact.rem > 0)).size, s.code).toBe(2);
    }
  });
  test('tables obey the carrying setting', () => {
    for (const carry of ['no', 'yes']) for (let seed = 1; seed < 20; seed++) for (const { item } of itemsOf(make('MB08', { seed, values: { kinds: ['grid'], carry } }))) {
      for (const x of item.down) for (const y of item.across) expect(carries([x, y], '+')).toBe(carry === 'yes');
    }
  });
  test('three long numbers can be added without carrying', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = make('MB08', { seed, values: { kinds: ['column'], num: [10000, 99999], two: [10000, 99999], sum: [30000, 299997], terms: '3', carry: 'no' } });
      expect(s.stream.items.length).toBeGreaterThan(8);
      for (const { item } of itemsOf(s)) expect(carries(item.fact.nums, '+')).toBe(false);
    }
  });
  test('question types that cannot be used are named', () => {
    expect(make('MC07', { level: 'harder', values: { kinds: ['pics', 'result'], num: [8, 12], two: [8, 12] } }).stream.notice!.text).toContain('With pictures');
    expect(make('MB01', { level: 'harder', values: { ops: ['+', '*', '/'], max: '20', wide: 'yes' } }).stream.notice!.text).toContain('×');
  });
  test('the step is printed when counting in 5s', () => {
    const s = make('MC02', { values: { kinds: ['around'], step: '5', num: [0, 50] } });
    const { item, view } = itemsOf(s)[0];
    expect(view.question(item, s.fmt)).toContain('+5');
  });
  test('the key says when nothing is left over', () => {
    const s = make('MB13', { level: 'harder', count: 20, pages: 6, values: { rem: 'mix' } });
    expect(text(keyPages(s).join(' '))).toMatch(/बाकी 0/);
  });
  test('swapping never brings back the question just removed', () => {
    const s = make('MB04');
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
  test.each(['H', 'MC', 'MB'])('%s', (prefix) => {
    for (const s of everySheet(prefix, 12, { count: 60, pages: 4 })) {
      const all = itemsOf(s).map((x) => asks(x.item));
      expect(all.filter((x, i) => all.indexOf(x) !== i), s.code).toEqual([]);
    }
  }, 60000);
  test('new sheets still have as many questions as they ask for', () => {
    const few: string[] = [];
    for (const s of everySheet('', 6, {}, false)) if (s.spec.picks.length < Math.min(s.skill.count[s.spec.level], make(s.skill.code, { level: s.spec.level, seed: s.spec.seed, contentVersion: 6 }).spec.picks.length)) few.push(`${s.skill.code} ${s.spec.level} ${s.spec.picks.length}/${s.skill.count[s.spec.level]}`);
    // Long division stories now have a second line to write on, so a page holds four of them.
    expect(few.filter((x) => x !== 'MB07 harder 4/5')).toEqual([]);
  });
});
