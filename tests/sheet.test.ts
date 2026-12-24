import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { generateSheet, withOneMore, withSwap } from '../src/core/generate.ts';
import { skillCodes } from '../src/core/packs.ts';
import { keyPages, sheetPages } from '../src/sheet/render.ts';
import { called, everySheet, make } from './helpers.ts';

describe('a sheet stays the same until it is changed', () => {
  test('it is made again exactly after every tap, and when the app is opened again', () => {
    for (const s of everySheet('', 2)) {
      const again = generateSheet(JSON.parse(JSON.stringify(s.spec)));
      expect(sheetPages(again), called(s)).toEqual(sheetPages(s));
      expect(keyPages(again), called(s)).toEqual(keyPages(s));
    }
  });
  test('a sheet and its answer key have the same label, and other sheets have others', () => {
    const labels = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = make('M04', { seed });
      labels.add(s.label);
      for (const page of [...sheetPages(s), ...keyPages(s)]) expect(page).toContain(`<b class="match">${s.label}</b>`);
    }
    expect(labels.size).toBe(200);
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
