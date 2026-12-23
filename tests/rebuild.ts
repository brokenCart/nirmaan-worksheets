import { expect } from 'vitest';
import { decodeSpec } from '../src/core/code.ts';
import { generateSheet, withSwap } from '../src/core/generate.ts';
import { makeRng } from '../src/core/rng.ts';
import { keyPages, sheetPages } from '../src/sheet/render.ts';
import { allTokens, everySheet } from './helpers.ts';

/**
 * Makes every sheet of a subject with random ticks, settings and swaps, and rebuilds each from its code.
 * Used from several test files because test files run side by side, and this is the slowest check.
 */
export function rebuildAll(prefix: 'H' | 'M', rounds: number[]) {
  let made = 0;
  let long = 0;
  for (const round of rounds) {
    const rng = makeRng('codes', prefix, round);
    const taught = prefix === 'H' ? allTokens.filter(() => rng.next() < 0.8) : [];
    for (let s of everySheet(prefix, 1, { taught, seed: rng.int(0, 2 ** 20 - 1), devanagariDigits: rng.next() < 0.5, example: rng.next() < 0.7, pages: rng.int(1, 3), ...(rng.next() < 0.5 && { count: 60 }) })) {
      if (s.stream.blocked) continue;
      made++;
      // Swap a question or two by hand first.
      for (let i = 0; i < 2; i++) {
        const picks = withSwap(s, rng.int(0, s.spec.picks.length - 1));
        if (picks) s = generateSheet({ ...s.spec, picks });
      }
      const back = decodeSpec(s.code)!;
      expect(back).toEqual(s.spec);
      const again = generateSheet(back);
      expect(sheetPages(again)).toEqual(sheetPages(s));
      expect(keyPages(again)).toEqual(keyPages(s));
      if (s.pages.length > 1) long++;
    }
  }
  expect(long).toBeGreaterThan(rounds.length * 5);
  // Guards against every sheet being skipped as blocked.
  expect(made).toBeGreaterThan(rounds.length * 20);
}
