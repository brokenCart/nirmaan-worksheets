import { afterEach, describe, expect, test } from 'vitest';
import { loadState, remember, setTaught, skillsFor, taughtFor } from '../src/app/state.ts';
import { packs } from '../src/core/packs.ts';
import { hindi } from './helpers.ts';

describe('levels', () => {
  test('every skill has a level, every level has skills, and they are listed in order', () => {
    for (const pack of packs) {
      const rungs = pack.skills.map((k) => k.rung);
      expect([...new Set(rungs)], pack.id).toEqual(pack.levels.map((_, i) => i + 1));
      expect(rungs, pack.id).toEqual([...rungs].sort((a, b) => a - b));
      expect(pack.levels.flatMap((_, i) => skillsFor(pack, i + 1)), pack.id).toEqual(pack.skills);
    }
  });
  test('each level has one set of ticks', () => {
    for (const pack of packs) if (pack.taught) expect(pack.taught.ticks.flatMap((t) => t.rungs), pack.id).toEqual(pack.levels.map((_, i) => i + 1));
  });
});

describe('what a phone remembers', () => {
  const stored = (value: unknown) => { (globalThis as any).localStorage = { getItem: () => JSON.stringify(value), setItem() {} }; return loadState(); };
  afterEach(() => { delete (globalThis as any).localStorage; });

  test('ticks kept for Groups B and C move to their levels, even if the sheet last open is gone', () => {
    const s = stored({ skill: 'HC07', seed: 5, picks: [3, 1], version: 7, taught: { 'hindi:C': ['क', 'म'], 'hindi:B': ['ग'] }, last: { 'hindi:C': 'HC07' } });
    for (const rung of [1, 2, 3]) expect(taughtFor(s, hindi, rung)).toEqual(['क', 'म']);
    for (const rung of [4, 5]) expect(taughtFor(s, hindi, rung)).toEqual(['ग']);
    expect(Object.keys(s.taught).sort()).toEqual(['hindi:1', 'hindi:4']);
    expect([s.skill, s.picks, s.last]).toEqual(['M01', undefined, {}]);
    // Loading what was saved changes nothing more.
    expect(stored(s)).toEqual(s);
  });
  test('a skill that has moved to another level is not opened from its old one', () => {
    expect(stored({ last: { 'hindi:1': 'H27', 'hindi:5': 'H27', hindi: 'H27', maths: 'H27' } }).last).toEqual({ 'hindi:5': 'H27', hindi: 'H27' });
  });
  test('ticks are shared by the levels that go together, and by no others', () => {
    const s = stored({});
    const before = taughtFor(s, hindi, 5);
    setTaught(s, hindi, 1, ['क']);
    expect(taughtFor(s, hindi, 3)).toEqual(['क']);
    expect(taughtFor(s, hindi, 5)).toEqual(before);
    remember(s, 'H27');
    expect(s.last).toEqual({ hindi: 'H27', 'hindi:5': 'H27' });
  });
});
