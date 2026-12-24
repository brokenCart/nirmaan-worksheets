import { describe, expect, test } from 'vitest';
import type { Sheet } from '../src/core/generate.ts';
import { makeRng } from '../src/core/rng.ts';
import { needsOf } from '../src/packs/hindi/akshara.ts';
import { allTokens, called, everySheet, itemsOf } from './helpers.ts';

const cache = new Map<string, string[]>();
const needs = (text: string) => cache.get(text) ?? (cache.set(text, needsOf(text)), cache.get(text)!);

describe('ticked letters', () => {
  const onlyTicked = (s: Sheet) => {
    const ok = new Set(s.spec.taught);
    for (const { item } of itemsOf(s)) for (const text of item.reads) for (const n of needs(text)) if (!ok.has(n)) throw new Error(`${called(s)}: ${text} needs ${n}`);
  };

  test('with random ticks, sheets use only ticked letters or explain why not', () => {
    const rng = makeRng('ticks');
    let made = 0;
    for (let round = 0; round < 60; round++) {
      const share = rng.next();
      const taught = allTokens.filter(() => rng.next() < share);
      for (const s of everySheet('H', 1, { taught, seed: round })) {
        if (s.stream.blocked) { expect(s.groups).toEqual([]); expect(s.stream.blocked.text).toBeTruthy(); continue; }
        made++;
        onlyTicked(s);
      }
    }
    expect(made).toBeGreaterThan(1000);
  });
});
