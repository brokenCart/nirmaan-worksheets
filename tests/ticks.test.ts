import { describe, expect, test } from 'vitest';
import { needsOf, splitAksharas } from '../src/packs/hindi/akshara.ts';
import { called, everySheet, hindi, itemsOf, make } from './helpers.ts';

const letters = hindi.taught!.sections[0].sets.flatMap((s) => s.tokens.map((t) => t.id));
const matras = hindi.taught!.sections[1].sets[0].tokens.map((t) => t.id);
const cache = new Map<string, string[]>();
const needs = (text: string) => cache.get(text) ?? (cache.set(text, needsOf(text)), cache.get(text)!);

describe('ticked letters', () => {
  test('what a child sees is what gets checked', () => {
    // Strips the page to its Devanagari and checks it, in case an exercise forgets to list something in "reads".
    const taught = [...letters, ...matras];
    for (const s of everySheet('H', 10, { taught })) for (const { item, view } of itemsOf(s)) {
      // सही and गलत are for circling, like the instructions, and are explained by the volunteer.
      const seen = `${view.question(item, s.fmt)} ${view.solved(item, s.fmt)} ${s.stream.intro?.html(s.fmt) ?? ''}`.replace(/<[^>]+>/g, ' ');
      for (const n of needs(seen)) expect(taught.includes(n), `${called(s)} shows ${n}`).toBe(true);
    }
  });

  test('following the ladder in order always gives a sheet', () => {
    // Letters first, then each matra in turn, ticking only what has been taught so far.
    const have = [...letters];
    for (const code of ['H01', 'H02', 'H03', 'H04', 'H05']) for (const level of ['easier', 'harder'] as const) expect(make(code, { level, taught: have }).stream.blocked, code).toBeUndefined();
    matras.forEach((m, k) => {
      have.push(m);
      for (const level of ['easier', 'harder'] as const) {
        const s = make(`H${String(k + 6).padStart(2, '0')}`, { level, taught: have });
        expect(s.spec.picks.length, `${s.skill.name.en} ${level}`).toBeGreaterThanOrEqual(5);
        // Enough spare words that "New questions" is worth pressing.
        expect(s.stream.items.length, `${s.skill.name.en} ${level}`).toBeGreaterThanOrEqual(8);
      }
    });
  });

  test('the starter letters are enough for every letter sheet', () => {
    for (const code of ['H01', 'H02', 'H03']) for (const level of ['easier', 'harder'] as const) {
      const { tick } = make(code, { level, taught: [] }).stream.blocked!;
      expect(tick, code).toEqual(['क', 'म', 'ल', 'न', 'र']);
      expect(make(code, { level, taught: tick! }).stream.blocked, `${code} ${level}`).toBeUndefined();
    }
  });

  test('a matra sheet uses its matra in every word', () => {
    matras.forEach((m, k) => {
      for (const s of everySheet(`H${String(k + 6).padStart(2, '0')}`, 10)) for (const { item } of itemsOf(s)) expect(needs(item.word)).toContain(m);
    });
  });

  test('the ँ and ृ sheets use their sign in every word, with plenty to choose from', () => {
    for (const [code, sign] of [['H16', 'ँ'], ['H17', 'ृ']]) {
      expect(make(code, { taught: [...letters, ...matras] }).stream.blocked!.tick).toEqual([sign]);
      for (const level of ['easier', 'harder'] as const) expect(make(code, { level }).stream.items.length, `${code} ${level}`).toBeGreaterThanOrEqual(8);
      for (const s of everySheet(code, 20)) for (const { item } of itemsOf(s)) expect(needs(item.word), called(s)).toContain(sign);
    }
  });

  test('words without matras have none', () => {
    for (const s of [...everySheet('H04', 20), ...everySheet('H05', 20)]) for (const { item: i } of itemsOf(s)) {
      expect(splitAksharas(i.word).length).toBe(s.skill.code === 'H04' ? 2 : 3);
      expect(i.word).not.toMatch(/[\u093e-\u094d\u0900-\u0903]/);
    }
  });
});

