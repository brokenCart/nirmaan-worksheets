import { describe, expect, test } from 'vitest';
import { ticksOf } from '../src/app/state.ts';
import { needsOf, normalise, splitAksharas } from '../src/packs/hindi/akshara.ts';
import { bigName } from '../src/packs/hindi/generators.ts';
import letterData from '../src/packs/hindi/letters.json';
import longPassages from '../src/packs/hindi/long-passages.json';
import numbers from '../src/packs/hindi/numbers.json';
import passages from '../src/packs/hindi/passages.json';
import { practiceText } from '../src/packs/hindi/practice-text.ts';
import sentences from '../src/packs/hindi/sentences.json';
import pictures from '../src/packs/hindi/word-pictures.json';
import words from '../src/packs/hindi/words.json';
import { drawings } from '../src/sheet/drawings.ts';
import { allTokens, called, everySheet, hindi, itemsOf, make } from './helpers.ts';

const entries = [...words, ...numbers, ...sentences, ...passages, ...longPassages] as any[];

describe('splitting', () => {
  test.each([
    ['कमल', ['क', 'म', 'ल']], ['किताब', ['कि', 'ता', 'ब']], ['क्षमा', ['क्ष', 'मा']], ['बच्चा', ['ब', 'च्चा']],
    ['चाँद', ['चाँ', 'द']], ['लड़की', ['ल', 'ड़', 'की']], ['पंद्रह', ['पं', 'द्र', 'ह']], ['स्त्री', ['स्त्री']], ['आँख', ['आँ', 'ख']], ['कुआँ', ['कु', 'आँ']],
  ])('%s', (word, parts) => expect(splitAksharas(word)).toEqual(parts.map(normalise)));

  test('needs', () => {
    expect(needsOf('गर्मी')).toEqual(expect.arrayContaining(['ग', 'र', 'म', 'र्', 'ी']));
    expect(needsOf('ट्रक')).toContain('्र');
    expect(needsOf('पेड़')).toEqual(expect.arrayContaining([normalise('ड़')]));
    expect(needsOf('पेड़')).not.toContain('ड');
  });

  test('no word loses or gains anything when split', () => {
    for (const w of [...words, ...numbers]) expect(splitAksharas(w.hi).join(''), w.hi).toBe(normalise(w.hi));
  });
});

describe('content', () => {
  test('every tag list matches the spelling, and every tag can be ticked', () => {
    for (const e of entries) {
      expect(e.needs, practiceText(e)).toEqual(needsOf(practiceText(e)));
      for (const n of e.needs) expect(allTokens.map(normalise), practiceText(e)).toContain(n);
    }
  });
  test('tokens are stored normalised', () => allTokens.forEach((t) => expect(t).toBe(normalise(t))));
  test('every entry says whether it is reviewed', () => {
    for (const e of [...entries, ...letterData.pictures, ...hindi.skills, ...Object.values(hindi.kinds)]) expect(typeof (e as any).reviewed).toBe('boolean');
  });
  test('words are not listed twice', () => expect(new Set(words.map((w) => w.hi)).size).toBe(words.length));
  test('every picture belongs to a word on the list and has been drawn', () => {
    for (const [word, pic] of Object.entries(pictures)) { expect(words.map((w) => w.hi)).toContain(word); expect(drawings[pic], word).toBeTruthy(); }
  });
  test('number names run from 1 to 100 without repeats', () => {
    expect(numbers.map((n) => n.n)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(new Set(numbers.map((n) => n.hi)).size).toBe(100);
  });
  test('each sentence has one gap and three different choices', () => {
    for (const s of sentences) { expect(s.text.split('___').length).toBe(2); expect(new Set([s.answer, ...s.wrong]).size).toBe(3); }
  });
  test('each story has five or more questions, and statements of both kinds', () => {
    for (const p of [...passages, ...longPassages]) { expect(p.questions.length).toBeGreaterThanOrEqual(5); expect(new Set(p.facts.map((f) => f.right)).size).toBe(2); }
  });
});

describe('longer passages', () => {
  test('each has four different answers to choose from, only one of them right', () => {
    for (const p of longPassages) for (const c of p.choices) { expect(new Set([c.right, ...c.wrong]).size, c.q).toBe(4); expect(c.wrong).not.toContain(c.right); }
  });
  test('words to make sentences with come from the passage', () => {
    for (const p of longPassages) for (const w of p.words) { expect(p.text).toContain(w.word); expect(w.example).toContain(w.word); }
  });
  test('titles are never used twice, or a chosen story could be the wrong one', () => {
    const titles = [...passages, ...longPassages].map((p) => p.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
  test('a new sheet has a page of reading and a page of questions, with every kind that was asked for', () => {
    for (const p of longPassages) for (const level of ['easier', 'harder'] as const) {
      const s = make('H28', { level, values: { story: p.title } });
      expect(s.pages.length, p.title).toBeLessThanOrEqual(2);
      expect(s.pages[0].blocks[0].intro).toBeTruthy();
      expect(new Set(itemsOf(s).map((x) => x.kind))).toEqual(new Set(s.spec.values.kinds as string[]));
      for (const { item: i, kind, view } of itemsOf(s)) if (kind === 'mcq') expect(view.solved(i, s.fmt).match(/ringed">([^<]*)/g)).toEqual([`ringed">${i.a}`]);
    }
  });
  test('when letters are missing, one tap makes a sheet possible', () => {
    const s = make('H28', { taught: ticksOf(hindi, '4').start });
    const tick = (s.stream.blocked ?? s.stream.notice)!.tick!;
    expect(tick.length).toBeGreaterThan(0);
    expect(make('H28', { taught: [...ticksOf(hindi, '4').start, ...tick] }).stream.blocked).toBeUndefined();
  });
});

test('number names into the thousands', () => {
  expect([100, 305, 3564, 12000, 99999].map(bigName)).toEqual(['एक सौ', 'तीन सौ पाँच', 'तीन हजार पाँच सौ चौंसठ', 'बारह हजार', 'निन्यानवे हजार नौ सौ निन्यानवे']);
  for (const s of everySheet('H21', 30)) for (const { item: i } of itemsOf(s)) {
    const [lo, hi] = s.spec.values.num as [number, number];
    expect(i.n >= lo && i.n <= hi).toBe(true);
    expect(i.name).toBe(bigName(i.n));
  }
});

const sheets = [...everySheet('H', 25)].filter((s) => !s.stream.blocked);

test('questions never repeat on a sheet', () => {
  for (const s of sheets) {
    const keys = itemsOf(s).map((x) => `${x.kind} ${x.item.key}`);
    expect(new Set(keys).size, called(s)).toBe(keys.length);
  }
});

test('letter choices have one right answer and no picture that could be named another way', () => {
  for (const s of everySheet('H03', 40)) for (const { item: i } of itemsOf(s)) {
    expect(i.row.filter((c: string) => c === i.letter).length).toBe(1);
    const p = letterData.pictures.find((x) => x.pic === i.pic) as { notWith?: string[] };
    for (const c of p.notWith ?? []) expect(i.row).not.toContain(c);
  }
});

describe('word questions', () => {
  const of = (kind: string) => sheets.flatMap((s) => itemsOf(s).filter((x) => x.kind === kind).map((x) => ({ s, ...x })));
  test('mixed-up words are really mixed up and can be put right', () => {
    for (const { item: i } of of('arrange')) { expect(i.parts.join('')).not.toBe(i.word); expect([...i.parts].sort()).toEqual([...splitAksharas(i.word)].sort()); }
  });
  test('picture choices hold the right word once', () => {
    for (const { item: i } of of('picWord')) { expect(new Set(i.choices).size).toBe(3); expect(i.choices).toContain(i.word); expect((pictures as any)[i.word]).toBe(i.pic); }
  });
  test('the same word appears exactly twice in its row', () => {
    for (const { item: i } of of('same')) expect(i.choices.filter((c: string) => c === i.word).length).toBe(2);
  });
  test('matra hunts mark every word with the matra, and leave at least one without', () => {
    const rows = of('hunt');
    expect(rows.length).toBeGreaterThan(200);
    for (const { s, item: i } of rows) {
      const has = i.choices.filter((c: string) => needsOf(c).includes(s.skill.params!.matra as string));
      expect([...i.right].sort()).toEqual([...has].sort());
      expect(has.length).toBeGreaterThan(0);
      expect(has.length).toBeLessThan(4);
    }
  });
  test('word length setting is obeyed', () => {
    for (const s of sheets) {
      const len = s.spec.values.len as string[] | undefined;
      if (len) for (const { item: i, kind } of itemsOf(s)) if (kind !== 'hunt') expect(len).toContain(String(Math.min(4, splitAksharas(i.word).length)));
    }
  });
});

test('jumbled sentences use every word of the sentence', () => {
  for (const s of everySheet('H26', 40)) for (const { item: i, kind } of itemsOf(s)) {
    if (kind === 'jumble') expect([...i.words].sort()).toEqual(i.full.replace(/[।,]/g, '').split(' ').sort());
  }
});

test('a story can be chosen by name', () => {
  for (const p of passages) expect(make('H27', { values: { story: p.title } }).stream.intro!.html({ n: String })).toContain(p.title);
});
