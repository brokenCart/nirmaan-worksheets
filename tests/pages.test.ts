import { describe, expect, test } from 'vitest';
import { firstPicks, generateSheet, mostPages, withCount, withPages, type Sheet } from '../src/core/generate.ts';
import { skillCodes } from '../src/core/packs.ts';
import { keyPages, sheetPages } from '../src/sheet/render.ts';
import { itemsOf, make } from './helpers.ts';

const printed = (s: Sheet) => s.pages.flatMap((p) => p.blocks.flatMap((b) => b.groups).flatMap((g) => g.parts.flatMap((x) => x.slots)));

describe('sheets with several pages', () => {
  test('every question is printed once, in order, on as many pages as asked for at most', () => {
    for (const code of skillCodes) for (const level of ['easier', 'harder'] as const) for (const pages of [1, 2, 4]) {
      const s = make(code, { level, count: 60, pages });
      expect(s.pages.length, code).toBeLessThanOrEqual(pages);
      expect(printed(s), code).toEqual(s.groups.flatMap((g) => g.parts.flatMap((p) => p.slots)));
      expect(printed(s).length).toBe(s.spec.picks.length);
      for (const p of s.pages) for (const b of p.blocks) expect(b.groups.length, code).toBeGreaterThan(0);
      const html = sheetPages(s);
      expect(html.length).toBe(s.pages.length);
      const numbers = [...html.join('').matchAll(/class="qn">(\d+)/g)].map((m) => Number(m[1]));
      expect(numbers).toEqual(numbers.map((_, i) => i + 1));
      expect([...keyPages(s).join('').matchAll(/<li>/g)].length).toBe(numbers.length);
    }
  });

  test('each solved example is printed once, on the page where its questions start', () => {
    for (const code of skillCodes) {
      const s = make(code, { level: 'harder', count: 60, pages: 4 });
      const seen = new Set<string>();
      let examples = 0;
      for (const page of s.pages) for (const b of page.blocks) for (const g of b.groups) for (const p of g.parts) {
        const first = !seen.has(p.kind);
        seen.add(p.kind);
        if (p.example) examples++;
        expect(Boolean(p.example), `${code} ${p.kind}`).toBe(first && s.stream.examples.some((e) => e.kind === p.kind));
      }
      expect(itemsOf(s).length).toBe(s.spec.picks.length + examples);
    }
  });

  test('a price list is on every page, a story only on the first', () => {
    const shop = make('M25', { count: 60, pages: 3 });
    expect(shop.pages.map((p) => Boolean(p.blocks[0].intro))).toEqual([true, true, true]);
    const story = make('H27', { count: 60, pages: 3 });
    expect(story.pages.length).toBeGreaterThan(1);
    expect(story.pages.map((p) => Boolean(p.blocks[0].intro)).slice(0, 2)).toEqual([true, false]);
  });

  test('changing the number of pages or questions keeps the ones already there', () => {
    for (const code of skillCodes) {
      const s = make(code, { level: 'harder' });
      const most = mostPages(s);
      const two = generateSheet({ ...s.spec, picks: withPages(s, 2) });
      expect(two.pages.length, code).toBe(Math.min(2, most));
      expect(two.spec.picks.slice(0, s.spec.picks.length)).toEqual(s.spec.picks);
      // Full: one more would need another page.
      if (most > 2) expect(generateSheet({ ...two.spec, picks: withCount(two, two.spec.picks.length + 1) }).pages.length, code).toBe(3);
      expect(generateSheet({ ...two.spec, picks: withPages(two, 1) }).pages.length).toBe(1);
      // About as full either way, though which tall question is passed over can differ.
      expect(Math.abs(firstPicks(s.spec, 60, 2).length - two.spec.picks.length)).toBeLessThanOrEqual(2);
    }
  });
});
