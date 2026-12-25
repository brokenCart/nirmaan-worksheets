import { describe, expect, test } from 'vitest';
import { needsOf, normalise } from '../src/packs/hindi/akshara.ts';
import type { PairItem } from '../src/packs/hindi/pairs.ts';
import pairData from '../src/packs/hindi/pairs.json';
import { practiceText } from '../src/packs/hindi/practice-text.ts';
import { allTokens, called, everySheet, hindi, itemsOf, LEVELS, make } from './helpers.ts';

const entries = pairData as any[];
const of = (set: string) => entries.filter((e) => e.set === set);
const CODES = ['H23', 'H24', 'H25'];
const sheets = CODES.flatMap((c) => [...everySheet(c, 40)]).filter((s) => !s.stream.blocked);
const items = sheets.flatMap((s) => itemsOf(s).map((x) => ({ s, set: s.skill.params!.set as string, kind: x.kind, view: x.view, item: x.item as PairItem })));
/** The entry a word belongs to. */
const home = (set: string, word: string) => of(set).find((e) => e.a === word || e.b === word);
const partner = (set: string, word: string) => { const e = home(set, word); return e.a === word ? e.b : e.a; };

describe('word pair data', () => {
  test('tags match the spelling, and every tag can be ticked', () => {
    for (const e of entries) {
      expect(e.needs, practiceText(e)).toEqual(needsOf(practiceText(e)));
      for (const n of e.needs) expect(allTokens.map(normalise), practiceText(e)).toContain(n);
      expect(typeof e.reviewed).toBe('boolean');
      expect(e.en).toBeTruthy();
    }
  });
  test('no word is in two pairs of a set, so each has one partner', () => {
    for (const set of ['opposite', 'gender', 'many', 'noun']) {
      const words = of(set).flatMap((e) => (e.b && e.b !== e.a ? [e.a, e.b] : [e.a]));
      expect(new Set(words).size, set).toBe(words.length);
    }
  });
  test('words to keep apart are spelled as they are in the pairs, and are not the pair itself', () => {
    for (const e of entries) for (const w of e.notWith ?? []) { expect(home(e.set, w), `${e.a}: ${w}`).toBeTruthy(); expect([e.a, e.b]).not.toContain(w); }
  });
  test('levels, endings and genders are ones the settings know', () => {
    for (const e of entries) {
      if (e.set === 'many') expect(['e', 'en', 'yan', 'aen', 'same']).toContain(e.type);
      else expect(['easier', 'harder']).toContain(e.level);
      if (e.set === 'noun') expect(['m', 'f']).toContain(e.g);
    }
  });
  test('words for many end as their group says', () => {
    const end: Record<string, (a: string) => string> = { e: (a) => a.replace(/ा$/, 'े'), en: (a) => `${a}ें`, yan: (a) => a.replace(/(ी|िया)$/, 'ियाँ'), aen: (a) => `${a}एँ`, same: (a) => a };
    for (const e of of('many')) expect(e.b).toBe(end[e.type](e.a));
  });
});

describe('word pair questions', () => {
  test('every kind turns up', () => expect(new Set(items.map((x) => x.kind))).toEqual(new Set(hindi.skills.filter((s) => CODES.includes(s.code)).flatMap((s) => s.kinds.options))));

  test('choices hold the right word once, and nothing else that would do', () => {
    for (const { set, kind, item: i, view, s } of items) {
      if (!kind.endsWith('Pick')) continue;
      expect(new Set(i.choices).size, i.key).toBe(3);
      expect(i.choices.filter((c) => c === i.right).length).toBe(1);
      expect(i.right).toBe(set === 'many' ? home(set, i.word).b : partner(set, i.word));
      const mine = home(set, i.word);
      for (const c of i.choices.filter((x) => x !== i.right)) {
        if (set === 'many') { if (c !== i.word) expect(of('many').some((e) => e.b === c)).toBe(true); continue; }
        expect(c).not.toBe(i.word);
        expect(mine.notWith, `${i.word}: ${c}`).not.toContain(c);
        const theirs = home(set, c);
        expect(theirs.notWith.some((w: string) => w === mine.a || w === mine.b), `${i.word}: ${c}`).toBe(false);
      }
      expect(view.solved(i, s.fmt).match(/ringed">([^<]*)/g)).toEqual([`ringed">${i.right}`]);
    }
  });

  test('the gender of the choices does not give the partner away', () => {
    for (const { set, kind, item: i } of items) if (set === 'gender' && kind.endsWith('Pick')) {
      const side = (w: string) => home(set, w).a === w;
      expect(new Set(i.choices.map(side)).size).toBe(1);
    }
  });

  test('matching has one way to go, and no word is beside its partner', () => {
    let seen = 0;
    for (const { set, kind, item: i } of items) {
      if (!kind.endsWith('Match')) continue;
      seen++;
      expect([...i.to].sort()).toEqual([0, 1, 2, 3]);
      expect(new Set([...i.left, ...i.across]).size).toBe(8);
      i.left.forEach((w, k) => {
        expect(i.to[k]).not.toBe(k);
        expect(i.across[i.to[k]]).toBe(partner(set, w));
        for (const x of i.across) if (x !== partner(set, w)) expect(home(set, w).notWith, `${w}: ${x}`).not.toContain(x);
      });
    }
    expect(seen).toBeGreaterThan(100);
  });

  test('written answers, and मेरा or मेरी, follow the word list', () => {
    for (const { set, kind, item: i } of items) {
      if (kind.endsWith('Write')) expect(i.right).toBe(set === 'many' ? home(set, i.word).b : partner(set, i.word));
      if (kind === 'mera') expect(i.right).toBe(of('noun').find((e) => e.a === i.word).g === 'f' ? 'मेरी' : 'मेरा');
    }
  });

  test('both sides of a pair are asked', () => {
    for (const set of ['opposite', 'gender']) {
      const sides = items.filter((x) => x.set === set && /Pick|Write/.test(x.kind)).map((x) => home(set, x.item.word).a === x.item.word);
      const share = sides.filter(Boolean).length / sides.length;
      expect(share).toBeGreaterThan(0.3);
      expect(share).toBeLessThan(0.7);
    }
  });

  test('the words and endings chosen are the only ones used', () => {
    for (const { s, set, kind, item: i } of items) {
      const { words, endings } = s.spec.values as Record<string, string[]>;
      const list = kind === 'mera' ? 'noun' : set;
      for (const w of [...(i.word ? [i.word] : []), ...i.left]) { const e = home(list, w); expect(endings ?? words).toContain(e.type ?? e.level); }
    }
  });
});

describe('a new sheet', () => {
  const taught = hindi.taught!.ticks.find((t) => t.id === '4')!.start;
  test('is full with only the letters its set of ticks starts with, and repeats no pair', () => {
    for (const code of CODES) for (const level of LEVELS) for (let seed = 1; seed <= 25; seed++) {
      const s = make(code, { level, taught, seed });
      expect(s.spec.picks.length, `${code} ${level}`).toBeGreaterThanOrEqual(Math.min(make(code, { level, seed }).spec.picks.length, s.skill.count[level]) - 1);
      expect(new Set(itemsOf(s).map((x) => x.kind))).toEqual(new Set(s.spec.values.kinds as string[]));
      const used = itemsOf(s).flatMap(({ kind, item: i }) => (kind === 'mera' ? [] : [...(i.word ? [i.word] : []), ...i.left])).map((w) => home(s.skill.params!.set as string, w).a);
      expect(new Set(used).size, `${called(s)} ${used}`).toBe(used.length);
    }
  });
  test('says what to tick when words run short', () => {
    const s = make('H25', { taught, values: { endings: ['yan'] } });
    expect(s.stream.blocked?.tick).toContain('ँ');
    expect(make('H25', { taught: [...taught, ...s.stream.blocked!.tick!] }).stream.blocked).toBeUndefined();
  });
  test('explains when words that never change leave nothing to choose', () => {
    expect(make('H25', { values: { endings: ['same'], kinds: ['manyPick'] } }).stream.blocked?.text).toContain('घर');
  });
});
