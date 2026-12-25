import { afterEach, describe, expect, test } from 'vitest';
import { loadState, remember, setTaught, skillsFor, taughtFor } from '../src/app/state.ts';
import { findSkill, packs } from '../src/core/packs.ts';
import { hindi } from './helpers.ts';

describe('headings', () => {
  test('every skill is under one, every one has skills, and they are listed in order', () => {
    for (const pack of packs) {
      expect(new Set(pack.areas.map((a) => a.id)).size, pack.id).toBe(pack.areas.length);
      expect(pack.areas.filter((a) => !skillsFor(pack, a.id).length), pack.id).toEqual([]);
      expect(pack.areas.flatMap((a) => skillsFor(pack, a.id)), pack.id).toEqual(pack.skills);
    }
  });
  test('skills name a set of ticks that exists, and only where letters are ticked', () => {
    for (const pack of packs) expect([...new Set(pack.skills.map((k) => k.ticks))], pack.id).toEqual(pack.taught ? pack.taught.ticks.map((t) => t.id) : [undefined]);
  });
});

describe('what a phone remembers', () => {
  const stored = (value: unknown) => { (globalThis as any).localStorage = { getItem: () => JSON.stringify(value), setItem() {} }; return loadState(); };
  afterEach(() => { delete (globalThis as any).localStorage; });

  test('ticks kept for Groups B and C move to the sets used now, even if the sheet last open is gone', () => {
    const s = stored({ skill: 'HC07', seed: 5, picks: [3, 1], version: 7, taught: { 'hindi:C': ['क', 'म'], 'hindi:B': ['ग'] }, last: { 'hindi:C': 'HC07' } });
    for (const code of ['H01', 'H05', 'H17']) expect(taughtFor(s, hindi, findSkill(code).skill.ticks)).toEqual(['क', 'म']);
    for (const code of ['H18', 'H28']) expect(taughtFor(s, hindi, findSkill(code).skill.ticks)).toEqual(['ग']);
    expect(Object.keys(s.taught).sort()).toEqual(['hindi:1', 'hindi:4']);
    expect([s.skill, s.picks, s.last]).toEqual(['M01', undefined, {}]);
    // Loading what was saved changes nothing more.
    expect(stored(s)).toEqual(s);
  });
  test('what was kept for each level is dropped, and what was kept for each subject stays', () => {
    expect(stored({ last: { 'hindi:1': 'H27', 'hindi:5': 'H27', hindi: 'H27', maths: 'H27' } }).last).toEqual({ hindi: 'H27' });
  });
  test('collapsed headings stay collapsed, unless the heading is gone', () => {
    expect(stored({}).folded).toEqual([]);
    expect(stored({ folded: 'maths:shapes' }).folded).toEqual([]);
    const s = stored({ folded: ['maths:shapes', 'maths:gone', 7, 'hindi:letters'] });
    expect(s.folded.sort()).toEqual(['hindi:letters', 'maths:shapes']);
  });
  test('ticks are shared by the topics that go together, and by no others', () => {
    const s = stored({});
    const before = taughtFor(s, hindi, '4');
    setTaught(s, hindi, '1', ['क']);
    expect(taughtFor(s, hindi, findSkill('H08').skill.ticks)).toEqual(['क']);
    expect(taughtFor(s, hindi, '4')).toEqual(before);
    remember(s, 'H27');
    expect(s.last).toEqual({ hindi: 'H27' });
  });
});
