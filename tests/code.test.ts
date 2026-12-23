import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { decodeSpec, encodeSpec } from '../src/core/code.ts';
import { generateSheet, withOneMore, withSwap } from '../src/core/generate.ts';
import { change, fillValues, findSkill, skillCodes } from '../src/core/packs.ts';
import type { SheetSpec, Value } from '../src/core/types.ts';
import words from '../src/packs/hindi/words.json';
import { sheetPages } from '../src/sheet/render.ts';
import oldCodes from './old-codes.json';
import { everySheet, itemsOf, LEVELS, make, spec } from './helpers.ts';

describe('sheet codes', () => {
  test('an untouched maths sheet has a short code', () => {
    for (const code of skillCodes.filter((c) => c.startsWith('M'))) expect(make(code, { seed: 777777 }).code.replace(/-/g, '').length, code).toBeLessThanOrEqual(13);
  });

  test('typing variations are accepted', () => {
    const code = encodeSpec(spec('MB01', { seed: 123456 }));
    for (const typed of [code.toLowerCase(), code.replace(/-/g, ' '), code.replace(/-/g, ''), ` ${code} `, code.replace(/0/g, 'O').replace(/1/g, 'l')]) {
      expect(encodeSpec(decodeSpec(typed)!)).toBe(code);
    }
  });

  test('any single wrong character is refused', () => {
    const code = encodeSpec(spec('HC04', { seed: 98765, taught: ['क', 'म', 'ल'] }));
    [...code].forEach((c, i) => {
      if (c === '-') return;
      const wrong = code.slice(0, i) + (c === '7' ? '8' : '7') + code.slice(i + 1);
      const spec2 = decodeSpec(wrong);
      expect(spec2 && encodeSpec(spec2) === wrong ? 'accepted' : 'refused', wrong).toBe('refused');
    });
    for (const junk of ['', 'hello', 'MC01', 'MC01-', 'ZZ99-1234-5678', 'MC04-P010-44JH']) expect(decodeSpec(junk)).toBeNull();
  });

  test('codes from every earlier version still give the same questions', () => {
    for (const [version, codes] of Object.entries(oldCodes)) for (const [code, questions] of Object.entries(codes)) {
      const s = generateSheet(decodeSpec(code)!);
      expect(s.spec.contentVersion).toBe(Number(version));
      const now = s.spec.picks.map((p) => s.stream.items[p] as any);
      now.forEach((item, i) => expect([item.key, item.text], code).toContain(questions[i]));
      expect(now.length).toBe(questions.length);
      expect(s.code).toBe(code);
    }
  });

  test('sheets from earlier versions never use words added since', () => {
    const since = new Map(words.map((w) => [w.hi, w.since ?? 1]));
    for (const contentVersion of [4, 5]) for (const code of ['HC04', 'HC06', 'HC15', 'HB04']) for (let seed = 1; seed <= 10; seed++) {
      const s = make(code, { contentVersion, seed, values: { kinds: ['arrange', 'aloud'] }, count: 30, pages: 3 });
      for (const { item } of itemsOf(s)) expect(since.get(item.word), `${s.code} ${item.word}`).toBeLessThanOrEqual(contentVersion);
    }
  });

  test('changing any one setting comes back exactly from the code', () => {
    // Second number once came back as a copy of First number when only the first had been changed.
    for (const code of skillCodes) for (const level of LEVELS) for (const s of findSkill(code).settings) {
      const start = fillValues(code, level);
      const others: Value[] = s.type === 'range'
        ? [[s.min, s.max], [s.min + 1, s.max], [s.min, s.max - 1]]
        : s.options.map((o) => (s.type === 'one' ? o.id : [o.id]));
      for (const value of others) {
        const values = change(code, level, start, s.id, value);
        const made: SheetSpec = { ...spec(code, { level, picks: [0] }), values };
        expect(decodeSpec(encodeSpec(made)), `${code} ${level} ${s.id} ${value}`).toEqual(made);
      }
    }
  });

  test('taking a question off a long sheet keeps its code short', () => {
    const s = make('MC04', { seed: 777777, pages: 9, count: 30 });
    const without = generateSheet({ ...s.spec, picks: s.spec.picks.filter((_, i) => i !== 4) });
    expect(without.code.length).toBeLessThan(s.code.length + 8);
    expect(decodeSpec(without.code)).toEqual(without.spec);
  });

  test('codes already printed still give the same sheet', () => {
    // If this fails, old printed codes have stopped working. Undo the change, or raise contentVersion and gate it.
    const keys = (code: string) => itemsOf(make(code, { seed: 2024 })).map((x) => x.item.key);
    expect({ words: keys('HC05'), sums: keys('MC04'), story: keys('MB03'), shop: keys('MB11') }).toMatchSnapshot();
  });
});

describe('changing one question', () => {
  test('a swap changes that question only, and keeps its kind', () => {
    for (const s of everySheet('', 2, {}, false)) {
      const picks = withSwap(s, 0);
      if (!picks) continue;
      const after = generateSheet({ ...s.spec, picks });
      expect(after.stream.items[picks[0]].key).not.toBe(s.stream.items[s.spec.picks[0]].key);
      expect(after.stream.items[picks[0]].kind).toBe(s.stream.items[s.spec.picks[0]].kind);
      s.spec.picks.slice(1).forEach((p, i) => expect(after.stream.items[picks[i + 1]]).toEqual(s.stream.items[p]));
    }
  });
  test('adding a question leaves the others alone', () => {
    for (const s of everySheet('', 2, {}, false)) {
      const picks = withOneMore(s);
      if (!picks) continue;
      const after = generateSheet({ ...s.spec, picks });
      s.spec.picks.forEach((p, i) => expect(after.stream.items[picks[i]]).toEqual(s.stream.items[p]));
      expect(new Set(picks).size).toBe(picks.length);
    }
  });
  test('new questions really are new', () => {
    for (const code of skillCodes) {
      const [a, b] = [1, 2].map((seed) => sheetPages(make(code, { seed })).join('').replace(/<footer[\s\S]*/, ''));
      expect(a, code).not.toBe(b);
    }
  });
});

test('the app and the printed sheet share no class names', () => {
  // The app's styles once hid the writing lines under word problems, because both used "lines".
  const classes = (file: string) => new Set((readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|url\([^)]*\)/g, '').match(/\.[a-z][\w-]*/gi) ?? []));
  const sheet = classes('src/sheet/sheet.css');
  expect([...classes('src/app/app.css')].filter((c) => sheet.has(c))).toEqual(['.page']);
});
