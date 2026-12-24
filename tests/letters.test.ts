import { describe, expect, test } from 'vitest';
import { firstPicks, generateSheet, shareOut, withChosen, withCount, without, withPages, withSwap, type Sheet } from '../src/core/generate.ts';
import { makeRng } from '../src/core/rng.ts';
import type { LetterItem } from '../src/packs/hindi/generators.ts';
import { anyValues, called, itemsOf, LEVELS, make, spec } from './helpers.ts';

const CODES = ['H01', 'H02', 'H03'];
const FEW = [['क', 'म', 'ल'], ['क', 'म', 'ल', 'न', 'र'], ['क', 'ख', 'ग', 'घ', 'च', 'छ', 'ज', 'झ', 'ट']];

const on = (s: Sheet) => s.spec.picks.map((p) => s.stream.items[p] as LetterItem);
const lettersOn = (s: Sheet) => on(s).map((i) => i.letter);
const again = (s: Sheet, picks: number[]) => generateSheet({ ...s.spec, picks });
function check(s: Sheet, what = '') {
  const row = lettersOn(s);
  expect(row.filter((l, i) => l === row[i - 1]), `${called(s)} ${what} ${row.join(' ')}`).toEqual([]);
  expect(new Set(s.spec.picks).size).toBe(row.length);
}

describe('letter sheets with few letters ticked', () => {
  test('new sheets have every question they ask for, given the room', () => {
    for (const code of CODES) for (const taught of FEW) for (const level of LEVELS) for (let seed = 1; seed < 30; seed++) {
      const s = make(code, { level, taught, seed, pages: 2 });
      expect(s.spec.picks.length, called(s)).toBe(s.skill.count[level]);
      check(s);
    }
  });

  test('the count can go up to 60, and every row is a new arrangement', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = make('H01', { taught: FEW[0], seed });
      const more = again(s, withCount(s, 60));
      expect(more.spec.picks.length).toBe(60);
      expect(more.spec.picks.slice(0, s.spec.picks.length)).toEqual(s.spec.picks);
      expect(new Set(itemsOf(more).map(({ item }) => `${item.letter} ${item.row.join('')}`)).size).toBe(60);
      check(more);
    }
  });

  test('every letter comes up before any comes up again', () => {
    for (const code of CODES) for (let seed = 1; seed < 20; seed++) {
      const row = lettersOn(make(code, { taught: FEW[1], seed, count: 14, pages: 3 }));
      expect(new Set(row.slice(0, 4)).size).toBe(4);
      for (const l of FEW[1]) expect(row.filter((x) => x === l).length, `${code} ${row.join(' ')}`).toBeGreaterThanOrEqual(2);
    }
  });

  test('asking for a longer line does not change its start', () => {
    for (const code of CODES) for (const taught of FEW) {
      const [short, long] = [make(code, { taught, picks: [0] }), make(code, { taught, picks: [59] })];
      expect(long.stream.items.length).toBeGreaterThanOrEqual(short.stream.items.length);
      expect(long.stream.items.slice(0, short.stream.items.length)).toEqual(short.stream.items);
    }
  });

  test('no letter is ever in two questions in a row, whatever is swapped, removed, added or chosen', () => {
    const rng = makeRng('letter changes');
    for (const code of CODES) for (const taught of FEW) for (let seed = 1; seed < 15; seed++) {
      let s = make(code, { taught, seed, level: 'harder', values: anyValues(code, seed) });
      for (let step = 0; step < 40; step++) {
        const { length } = s.spec.picks;
        const slot = rng.int(0, length - 1);
        const what = rng.one(['swap', 'swap', 'remove', 'remove', 'count', 'pages', 'choose', 'unchoose']);
        const some = [rng.int(0, taught.length - 1), rng.int(0, taught.length - 1)];
        const next = what === 'swap' ? withSwap(s, slot)
          : what === 'remove' ? (length > 1 ? without(s, slot) : null)
          : what === 'count' ? withCount(s, rng.int(1, 20))
          : what === 'pages' ? withPages(s, rng.int(1, 2))
          : withChosen(s, s.spec.picks, what === 'choose' ? some.slice(0, 1) : some, what === 'choose');
        if (!next?.length) continue;
        const after = again(s, next);
        check(after, what);
        if (what === 'swap') {
          const html = (x: Sheet) => itemsOf(x)[slot].view.question(on(x)[slot], x.fmt);
          expect(html(after), called(s)).not.toBe(html(s));
        }
        if (what === 'remove' && taught.length > 3) expect(next.length, called(s)).toBe(length - 1);
        s = after;
      }
    }
  });

  test('removing the question between two about the same letter leaves one fewer', () => {
    const s = make('H02', { taught: FEW[0], count: 12, pages: 2 });
    const at = (l: string, n = 0) => s.stream.items.map((i, k) => ({ i, k })).filter(({ i }) => (i as LetterItem).letter === l)[n].k;
    const aba = again(s, [at('क'), at('म'), at('क', 1)]);
    const after = again(aba, without(aba, 1));
    expect(lettersOn(after)).toEqual(['क', 'ल']);
  });

  test('choosing by hand takes every question about a letter off, and puts one on', () => {
    const s = make('H01', { taught: FEW[1], count: 12, pages: 3 });
    const { letter } = on(s)[0];
    const off = again(s, withChosen(s, s.spec.picks, [s.spec.picks[0]], false));
    expect(lettersOn(off)).not.toContain(letter);
    const back = again(off, withChosen(off, off.spec.picks, [s.spec.picks[0]], true));
    expect(lettersOn(back).filter((l) => l === letter).length).toBe(1);
    // Already there, so nothing more is added.
    expect(withChosen(s, s.spec.picks, [s.spec.picks[0]], true)).toEqual(s.spec.picks);
  });

  test('on a sheet with other topics, each letter topic still fills up and keeps letters apart', () => {
    for (let seed = 1; seed < 15; seed++) {
      const specs = [...CODES, 'M04'].map((code) => ({ ...spec(code, { taught: code === 'M04' ? [] : FEW[0], seed }), picks: [] as number[] }));
      const picks = shareOut(specs.map((x) => ({ spec: x, keep: 0, limit: 6 })), 3);
      specs.slice(0, 3).forEach((x, i) => {
        expect(picks[i].length, `${x.skill} seed ${seed}`).toBeGreaterThan(3);
        check(generateSheet({ ...x, picks: picks[i] }));
      });
    }
  });

  test('with plenty of letters, none comes up twice', () => {
    for (const code of CODES) for (const level of LEVELS) for (let seed = 1; seed < 10; seed++) {
      const s = make(code, { level, seed });
      expect(new Set(lettersOn(s)).size).toBe(s.spec.picks.length);
      expect(firstPicks(s.spec, 5)).toEqual([0, 1, 2, 3, 4]);
    }
  });
});
